import { getCloudflareContext } from '@opennextjs/cloudflare';

/** Trò chiện on the server (migration 0032): the group, the private messages to the admin, and the tags the admin gives them. */

export type Tag = 'idea' | 'bug' | 'thanks';
export type Status = 'new' | 'review' | 'doing' | 'done';
export const TAGS: Tag[] = ['idea', 'bug', 'thanks'];
export const STATUSES: Status[] = ['new', 'review', 'doing', 'done'];
export const MAX_LEN = 1000;

/** The message a reply answers, cut short. */
export interface Quote { id: string; userId: string; body: string }
export interface Msg { id: string; channel: 'group' | 'dm'; threadId: string | null; userId: string; body: string; at: number; tag: Tag | null; status: Status; replyTo?: string | null; reply?: Quote | null }
/** What the page needs to draw someone: name, Pro, the cloud colour, whether a picture exists. Never the email. */
export interface Author { name: string; pro: boolean; cloud: string | null; pic: boolean; admin: boolean }

const db = async () => (await getCloudflareContext({ async: true })).env.DB;
const COLS = 'id, channel, threadId, userId, body, at, tag, status, replyTo';

/** Fills in `reply` (who and what each reply answers) for the messages that have one. */
export async function withQuotes(list: Msg[]): Promise<Msg[]> {
  const ids = [...new Set(list.map((m) => m.replyTo).filter((x): x is string => !!x))];
  if (!ids.length) return list;
  const { results } = await (await db()).prepare(`select id, userId, body from chat_message where deletedAt is null and id in (${ids.map(() => '?').join(',')})`).bind(...ids).all<Quote>();
  const by = new Map(results.map((q) => [q.id, { ...q, body: q.body.length > 140 ? q.body.slice(0, 140) + '…' : q.body }]));
  return list.map((m) => (m.replyTo ? { ...m, reply: by.get(m.replyTo) ?? null } : m));
}

/** Everyone who needs drawing for these messages: the senders and the people they answer. */
export const peopleOf = (list: Msg[]) => list.flatMap((m) => [m.userId, ...(m.reply ? [m.reply.userId] : [])]);

/** Name, Pro and avatar of each user id (the admin shows as "Admin"). */
export async function authorsOf(ids: string[]): Promise<Record<string, Author>> {
  const uniq = [...new Set(ids)];
  if (!uniq.length) return {};
  const { env } = await getCloudflareContext({ async: true });
  const admins = (env.ADMIN_EMAILS || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
  const { results } = await env.DB.prepare(
    `select u.id, u.name, u.email, u.image, l.avatar, l.cloud, p.until as proUntil, p.userId as proId
     from "user" u left join profile_look l on l.userId = u.id left join pro p on p.userId = u.id
     where u.id in (${uniq.map(() => '?').join(',')})`,
  ).bind(...uniq).all<{ id: string; name: string; email: string; image: string | null; avatar: string | null; cloud: string | null; proUntil: number | null; proId: string | null }>();
  const out: Record<string, Author> = {};
  for (const r of results) {
    const admin = admins.includes((r.email || '').toLowerCase());
    out[r.id] = {
      name: admin ? 'Admin' : r.name,
      pro: admin || (!!r.proId && (r.proUntil == null || r.proUntil > Date.now())),
      cloud: r.cloud,
      pic: !!r.avatar || (!r.cloud && !!r.image),
      admin,
    };
  }
  return out;
}

/** The latest messages of the group, oldest first; with `after`, only the ones newer than that time. */
export async function listGroup(after = 0, limit = 60) {
  const d = await db();
  const { results } = after
    ? await d.prepare(`select ${COLS} from chat_message where channel = 'group' and deletedAt is null and at > ? order by at asc limit 100`).bind(after).all<Msg>()
    : await d.prepare(`select ${COLS} from (select ${COLS} from chat_message where channel = 'group' and deletedAt is null order by at desc limit ?) order by at asc`).bind(limit).all<Msg>();
  return withQuotes(results);
}

/** One student's private thread with the admin. */
export async function listThread(threadId: string, after = 0, limit = 80) {
  const d = await db();
  const { results } = after
    ? await d.prepare(`select ${COLS} from chat_message where channel = 'dm' and threadId = ? and deletedAt is null and at > ? order by at asc limit 100`).bind(threadId, after).all<Msg>()
    : await d.prepare(`select ${COLS} from (select ${COLS} from chat_message where channel = 'dm' and threadId = ? and deletedAt is null order by at desc limit ?) order by at asc`).bind(threadId, limit).all<Msg>();
  return withQuotes(results);
}

/** The admin's inbox: the latest private messages of all students (and the admin's replies), newest first. */
export async function listInbox(limit = 300) {
  const d = await db();
  const { results } = await d.prepare(`select ${COLS} from chat_message where channel = 'dm' and deletedAt is null order by at desc limit ?`).bind(limit).all<Msg>();
  return results;
}

/** Cards for the admin board: messages tagged idea or bug. */
export async function listBoard() {
  const d = await db();
  const { results } = await d.prepare(`select ${COLS} from chat_message where tag in ('idea','bug') and deletedAt is null order by at desc limit 300`).all<Msg>();
  return results;
}

/** Saves a message; null when the sender wrote another one less than a second ago. */
export async function addMessage(m: { channel: 'group' | 'dm'; threadId: string | null; userId: string; body: string; replyTo?: string | null }): Promise<Msg | null> {
  const d = await db();
  const now = Date.now();
  const last = await d.prepare('select max(at) as at from chat_message where userId = ?').bind(m.userId).first<{ at: number | null }>();
  if (last?.at && now - last.at < 1000) return null;
  // A reply must answer a message in the same place (the same group, or the same private thread).
  let replyTo: string | null = null;
  if (m.replyTo) {
    const q = await d.prepare('select 1 as ok from chat_message where id = ? and channel = ? and coalesce(threadId, \'\') = ? and deletedAt is null').bind(m.replyTo, m.channel, m.threadId ?? '').first();
    if (q) replyTo = m.replyTo;
  }
  const msg: Msg = { id: crypto.randomUUID(), channel: m.channel, threadId: m.threadId, userId: m.userId, body: m.body, at: now, tag: null, status: 'new', replyTo };
  await d.prepare('insert into chat_message (id, channel, threadId, userId, body, at, tag, status, replyTo) values (?, ?, ?, ?, ?, ?, null, ?, ?)').bind(msg.id, msg.channel, msg.threadId, msg.userId, msg.body, msg.at, msg.status, replyTo).run();
  return (await withQuotes([msg]))[0];
}

export async function getMessage(id: string) {
  return (await db()).prepare(`select ${COLS} from chat_message where id = ? and deletedAt is null`).bind(id).first<Msg>();
}

export async function setTag(id: string, tag: Tag | null) {
  await (await db()).prepare('update chat_message set tag = ?, status = ? where id = ?').bind(tag, 'new', id).run();
}

export async function setStatus(id: string, status: Status) {
  await (await db()).prepare('update chat_message set status = ? where id = ?').bind(status, id).run();
}

export async function removeMessage(id: string) {
  await (await db()).prepare('update chat_message set deletedAt = ? where id = ?').bind(Date.now(), id).run();
}
