import { getCloudflareContext } from '@opennextjs/cloudflare';

/** Usernames (migration 0034): the @name everyone is tagged by. Lowercase letters, digits, "." and "_", 3–20 characters. */

export const HANDLE_RE = /^[a-z0-9](?:[a-z0-9._]{1,18})[a-z0-9]$/;
const RESERVED = new Set(['admin', 'administrator', 'quantri', 'hocnoihocviet', 'support', 'system', 'root', 'moderator', 'mod', 'everyone', 'all', 'here', 'null', 'undefined']);

export const validHandle = (s: string) => HANDLE_RE.test(s) && !s.includes('..') && !s.includes('__') && !RESERVED.has(s);

const db = async () => (await getCloudflareContext({ async: true })).env.DB;

/** "Nguyễn Thảo Vy" → "nguyenthaovy". */
const slug = (name: string) => {
  const s = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14);
  return s.length >= 3 ? s : 'hocvien';
};
const digits = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 10_000).padStart(4, '0');

/** The username of each user id, making one (from the name plus four digits) for those who have none yet. */
export async function ensureHandles(ids: string[]): Promise<Record<string, string>> {
  const uniq = [...new Set(ids)];
  if (!uniq.length) return {};
  const d = await db();
  const marks = uniq.map(() => '?').join(',');
  const have = (await d.prepare(`select userId, username from user_handle where userId in (${marks})`).bind(...uniq).all<{ userId: string; username: string }>()).results;
  const out: Record<string, string> = Object.fromEntries(have.map((r) => [r.userId, r.username]));
  const missing = uniq.filter((id) => !out[id]);
  if (!missing.length) return out;
  const names = (await d.prepare(`select id, name from "user" where id in (${missing.map(() => '?').join(',')})`).bind(...missing).all<{ id: string; name: string }>()).results;
  for (const u of names) {
    for (let i = 0; i < 8; i++) {
      const name = slug(u.name || '') + digits();
      const r = await d.prepare('insert or ignore into user_handle (userId, username, changedAt) values (?, ?, ?)').bind(u.id, name, Date.now()).run();
      if (r.meta.changes) { out[u.id] = name; break; }
      // Taken by someone else, or this user got one a moment ago in another request.
      const mine = await d.prepare('select username from user_handle where userId = ?').bind(u.id).first<{ username: string }>();
      if (mine) { out[u.id] = mine.username; break; }
    }
  }
  return out;
}

/** Changes a username: 'ok', 'invalid' (not allowed) or 'taken'. */
export async function setHandle(userId: string, raw: string): Promise<'ok' | 'invalid' | 'taken'> {
  const name = raw.trim().replace(/^@/, '').toLowerCase();
  if (!validHandle(name)) return 'invalid';
  const d = await db();
  const other = await d.prepare('select userId from user_handle where username = ?').bind(name).first<{ userId: string }>();
  if (other && other.userId !== userId) return 'taken';
  try {
    await d.prepare('insert into user_handle (userId, username, changedAt) values (?, ?, ?) on conflict (userId) do update set username = excluded.username, changedAt = excluded.changedAt').bind(userId, name, Date.now()).run();
  } catch { return 'taken'; }
  return 'ok';
}
