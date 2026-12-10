/** Pro on the server: one row per Pro account (migration 0019). */

export async function proOf(DB: D1Database, userId: string) {
  const r = await DB.prepare('select since, until, source from pro where userId = ?').bind(userId).first<{ since: number; until: number | null; source: string }>().catch(() => null);
  return r && (r.until == null || r.until > Date.now()) ? r : null;
}

/** Gives Pro with no end (the one-click sample). Keeps an existing row. */
export async function grantSample(DB: D1Database, userId: string) {
  await DB.prepare("insert into pro (userId, since, until, source) values (?, ?, null, 'sample') on conflict (userId) do update set until = null").bind(userId, Date.now()).run();
}

/** Takes Pro away (admin testing: back to the free plan). */
export async function revokePro(DB: D1Database, userId: string) {
  await DB.prepare('delete from pro where userId = ?').bind(userId).run();
}

/** Mobile or desktop, from a user agent (tablets count as phones). */
export const deviceClass = (ua?: string | null) => (/Mobi|Android|iPhone|iPad|iPod/i.test(ua || '') ? 'phone' : 'computer');

/**
 * A Pro account stays signed in on at most one phone and one computer: the newest session of each kind is kept and the
 * others are signed out. `keep` is the session that must stay (the one just made, or the one in use).
 */
export async function pruneSessions(DB: D1Database, userId: string, keep?: string) {
  const { results } = await DB.prepare('select id, userAgent, updatedAt from session where userId = ? order by updatedAt desc').bind(userId).all<{ id: string; userAgent: string | null; updatedAt: string | number }>();
  const kept = new Map<string, string>();
  const mine = results.find((s) => s.id === keep);
  if (mine) kept.set(deviceClass(mine.userAgent), mine.id);
  const drop: string[] = [];
  for (const s of results) {
    const c = deviceClass(s.userAgent);
    if (!kept.has(c)) kept.set(c, s.id);
    else if (kept.get(c) !== s.id) drop.push(s.id);
  }
  if (drop.length) await DB.prepare(`delete from session where id in (${drop.map(() => '?').join(',')})`).bind(...drop).run();
  return drop.length;
}
