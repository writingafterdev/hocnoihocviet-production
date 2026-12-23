import { getCloudflareContext } from '@opennextjs/cloudflare';
import { ensureHandles } from './handle';

/** Trò chiện on the server (migration 0032): the group, the private messages to the admin, the tags the admin gives them, and the admins' own room ('staff': only admins ever see it). */

export type Tag = 'idea' | 'bug' | 'thanks';
export type Status = 'new' | 'review' | 'doing' | 'done';
export const TAGS: Tag[] = ['idea', 'bug', 'thanks'];
export const STATUSES: Status[] = ['new', 'review', 'doing', 'done'];
export const MAX_LEN = 1000;
export const MAX_IMAGES = 4;

/** The message a reply answers, cut short. */
export interface Quote { id: string; userId: string; body: string }
export interface Msg { id: string; channel: 'group' | 'dm' | 'staff'; threadId: string | null; userId: string; body: string; at: number; tag: Tag | null; status: Status; replyTo?: string | null; reply?: Quote | null; images?: string[] | null }
/** What the page needs to draw someone: name, Pro, the cloud colour, whether a picture exists. Never the email. */
export interface Author { name: string; username: string; pro: boolean; buyer: boolean; cloud: string | null; pic: boolean; admin: boolean }

const db = async () => (await getCloudflareContext({ async: true })).env.DB;
const COLS = 'id, channel, threadId, userId, body, at, tag, status, replyTo, images';
/** `images` is stored as a JSON array of picture ids; the page gets a real array (or nothing). */
const unpack = <T extends { images?: unknown }>(m: T): T => {
  let list: string[] | null = null;
  if (typeof m.images === 'string') { try { const x = JSON.parse(m.images); if (Array.isArray(x) && x.length) list = x.filter((i) => typeof i === 'string'); } catch { /* no pictures */ } }
  return { ...m, images: list };
};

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

/** Name, Pro and avatar of each user id (the admin shows under their own name, with the Admin label beside it). */
export async function authorsOf(ids: string[]): Promise<Record<string, Author>> {
  const uniq = [...new Set(ids)];
  if (!uniq.length) return {};
  // D1 takes at most 100 values in one query.
  if (uniq.length > 80) return { ...(await authorsOf(uniq.slice(0, 80))), ...(await authorsOf(uniq.slice(80))) };
  const { env } = await getCloudflareContext({ async: true });
  const handles = await ensureHandles(uniq);
  const admins = (env.ADMIN_EMAILS || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
  const { results } = await env.DB.prepare(
    `select u.id, u.name, u.email, u.image, l.avatar, l.cloud, p.until as proUntil, p.userId as proId, (select 1 from buyer b where b.email = lower(u.email)) as isBuyer
     from "user" u left join profile_look l on l.userId = u.id left join pro p on p.userId = u.id
     where u.id in (${uniq.map(() => '?').join(',')})`,
  ).bind(...uniq).all<{ id: string; name: string; email: string; image: string | null; avatar: string | null; cloud: string | null; proUntil: number | null; proId: string | null; isBuyer: number | null }>();
  const out: Record<string, Author> = {};
  for (const r of results) {
    const admin = admins.includes((r.email || '').toLowerCase());
    out[r.id] = {
      name: r.name,
      username: handles[r.id] || '',
      pro: admin || (!!r.proId && (r.proUntil == null || r.proUntil > Date.now())),
      buyer: !!r.isBuyer,
      cloud: r.cloud,
      pic: !!r.avatar || (!r.cloud && !!r.image),
      admin,
    };
  }
  return out;
}

/** Authors for these messages: the senders and the people they answer. */
export const authorsFor = (list: Msg[], extra: string[] = []) => authorsOf([...extra, ...peopleOf(list)]);

/** The latest messages of the group, oldest first; with `after`, only the ones newer than that time. */
export async function listGroup(after = 0, limit = 60) {
  const d = await db();
  const { results } = after
    ? await d.prepare(`select ${COLS} from chat_message where channel = 'group' and deletedAt is null and at > ? order by at asc limit 100`).bind(after).all<Msg>()
    : await d.prepare(`select ${COLS} from (select ${COLS} from chat_message where channel = 'group' and deletedAt is null order by at desc limit ?) order by at asc`).bind(limit).all<Msg>();
  return withQuotes(results.map(unpack));
}

/** The admins' room, oldest first (admin only: the routes check before calling this). */
export async function listStaff(after = 0, limit = 60) {
  const d = await db();
  const { results } = after
    ? await d.prepare(`select ${COLS} from chat_message where channel = 'staff' and deletedAt is null and at > ? order by at asc limit 100`).bind(after).all<Msg>()
    : await d.prepare(`select ${COLS} from (select ${COLS} from chat_message where channel = 'staff' and deletedAt is null order by at desc limit ?) order by at asc`).bind(limit).all<Msg>();
  return withQuotes(results.map(unpack));
}

/** One student's private thread with the admin. */
export async function listThread(threadId: string, after = 0, limit = 80) {
  const d = await db();
  const { results } = after
    ? await d.prepare(`select ${COLS} from chat_message where channel = 'dm' and threadId = ? and deletedAt is null and at > ? order by at asc limit 100`).bind(threadId, after).all<Msg>()
    : await d.prepare(`select ${COLS} from (select ${COLS} from chat_message where channel = 'dm' and threadId = ? and deletedAt is null order by at desc limit ?) order by at asc`).bind(threadId, limit).all<Msg>();
  return withQuotes(results.map(unpack));
}

/** The admin's list of private chats: the last message of each student's thread, newest first. */
export async function listThreads(limit = 300) {
  const d = await db();
  const cols = COLS.split(', ').map((c) => 'm.' + c).join(', ');
  const { results } = await d.prepare(
    `select ${cols} from chat_message m
     join (select threadId, max(at) as top from chat_message where channel = 'dm' and deletedAt is null group by threadId) t on t.threadId = m.threadId and t.top = m.at
     where m.channel = 'dm' and m.deletedAt is null order by m.at desc limit ?`,
  ).bind(limit).all<Msg>();
  return results.map(unpack);
}

export const userExists = async (id: string) => !!(await (await db()).prepare('select 1 as ok from "user" where id = ?').bind(id).first());

/** Cards for the admin board: messages tagged idea or bug. */
export async function listBoard() {
  const d = await db();
  const { results } = await d.prepare(`select ${COLS} from chat_message where tag in ('idea','bug') and deletedAt is null order by at desc limit 300`).all<Msg>();
  return results.map(unpack);
}

/** Saves a message; null when the sender wrote another one less than a second ago. */
export async function addMessage(m: { channel: 'group' | 'dm' | 'staff'; threadId: string | null; userId: string; body: string; replyTo?: string | null; images?: string[] }): Promise<Msg | null> {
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
  // Only pictures this person uploaded and has not sent yet.
  let images: string[] | null = null;
  if (m.images?.length) {
    const want = [...new Set(m.images)].slice(0, MAX_IMAGES);
    const { results } = await d.prepare(`select id from chat_image where userId = ? and id in (${want.map(() => '?').join(',')})`).bind(m.userId, ...want).all<{ id: string }>();
    const mine = new Set(results.map((r) => r.id));
    const ok = want.filter((id) => mine.has(id));
    images = ok.length ? ok : null;
  }
  const msg: Msg = { id: crypto.randomUUID(), channel: m.channel, threadId: m.threadId, userId: m.userId, body: m.body, at: now, tag: null, status: 'new', replyTo, images };
  await d.prepare('insert into chat_message (id, channel, threadId, userId, body, at, tag, status, replyTo, images) values (?, ?, ?, ?, ?, ?, null, ?, ?, ?)').bind(msg.id, msg.channel, msg.threadId, msg.userId, msg.body, msg.at, msg.status, replyTo, images ? JSON.stringify(images) : null).run();
  return (await withQuotes([msg]))[0];
}

export async function getMessage(id: string) {
  const m = await (await db()).prepare(`select ${COLS} from chat_message where id = ? and deletedAt is null`).bind(id).first<Msg>();
  return m ? unpack(m) : null;
}

export async function setTag(id: string, tag: Tag | null) {
  await (await db()).prepare('update chat_message set tag = ?, status = ? where id = ?').bind(tag, 'new', id).run();
}

export async function setStatus(id: string, status: Status) {
  await (await db()).prepare('update chat_message set status = ? where id = ?').bind(status, id).run();
}

/** Hides a message and deletes its pictures for good (so a removed picture can't be opened by its address). */
export async function removeMessage(id: string) {
  const d = await db();
  const m = await d.prepare('select images from chat_message where id = ?').bind(id).first<{ images: string | null }>();
  await d.prepare('update chat_message set deletedAt = ? where id = ?').bind(Date.now(), id).run();
  const ids = unpack<{ images?: unknown }>({ images: m?.images }).images as unknown as string[] | null;
  if (ids?.length) await d.prepare(`delete from chat_image where id in (${ids.map(() => '?').join(',')})`).bind(...ids).run();
}
