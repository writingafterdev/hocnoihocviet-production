import { getCloudflareContext } from '@opennextjs/cloudflare';

async function db() {
  return (await getCloudflareContext({ async: true })).env.DB;
}

/** Tables holding one student's rows, by the column that names them. `data`-style JSON columns are returned as parsed JSON when they parse. */
const OWN: { table: string; col: string; order?: string }[] = [
  { table: 'attempt', col: 'userId', order: 'updatedAt' },
  { table: 'task1_attempt', col: 'userId', order: 'updatedAt' },
  { table: 'vocab_custom', col: 'userId', order: 'createdAt' },
  { table: 'vocab_progress', col: 'userId' },
  { table: 'drill_attempt', col: 'userId', order: 'createdAt' },
  { table: 'submission', col: 'userId', order: 'at' },
  { table: 'ai_usage', col: 'userId', order: 'day' },
  { table: 'goal', col: 'userId' },
  { table: 'onboarding', col: 'userId' },
  { table: 'guide_seen', col: 'userId', order: 'at' },
  { table: 'review_cache', col: 'userId', order: 'createdAt' },
  { table: 'profile_look', col: 'userId' },
  { table: 'device_seen', col: 'userId', order: 'firstSeen' },
  { table: 'recap_saved', col: 'userId', order: 'at' },
  { table: 'pro', col: 'userId', order: 'since' },
  { table: 'chat_message', col: 'userId', order: 'at' },
  { table: 'user_handle', col: 'userId', order: 'changedAt' },
];

const parse = (v: unknown) => { if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch { return v; } };

/** Everything the app keeps about a student, as one JSON object (the "tải dữ liệu" file). Tokens and secrets are left out. */
export async function exportUser(user: { id: string; name: string; email: string; image?: string | null }) {
  const d = await db();
  const out: Record<string, unknown> = {
    exportedAt: new Date().toISOString(),
    account: { id: user.id, name: user.name, email: user.email, image: user.image ?? null },
  };
  for (const t of OWN) {
    try {
      const { results } = await d.prepare(`select * from "${t.table}" where "${t.col}" = ?${t.order ? ` order by "${t.order}"` : ''}`).bind(user.id).all<Record<string, unknown>>();
      out[t.table] = results.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, k === 'data' || k === 'detail' || k === 'steps' || k === 'errs' || k === 'paraErrs' || k === 'review' ? parse(v) : v])));
    } catch { out[t.table] = []; }
  }
  try { out.consent = await d.prepare('select version, acceptedAt from consent where userId = ?').bind(user.id).first(); } catch { out.consent = null; }
  return out;
}

/** Deletes the student and everything tied to them. Done table by table (not only by cascade) so nothing is left if foreign keys are off. */
export async function deleteUser(userId: string) {
  const d = await db();
  const tables = ['attempt', 'task1_attempt', 'vocab_custom', 'vocab_progress', 'drill_attempt', 'submission', 'ai_usage', 'ai_ticket', 'ai_error', 'consent', 'goal', 'review_cache', 'profile_look', 'device_seen', 'pro', 'chat_message', 'chat_image', 'user_handle', 'guide_seen', 'session', 'account'];
  const stmts = [];
  for (const t of tables) {
    stmts.push(d.prepare(`delete from "${t}" where "userId" = ?`).bind(userId));
  }
  stmts.push(d.prepare('delete from "verification" where "identifier" in (select email from "user" where id = ?)').bind(userId));
  stmts.push(d.prepare('delete from "user" where id = ?').bind(userId));
  // A missing table (an older database) must not block the rest: run one by one if the batch fails.
  try { await d.batch(stmts); } catch {
    for (const s of stmts) { try { await s.run(); } catch { /* table not there */ } }
  }
}

export async function recordConsent(userId: string, version: string) {
  const d = await db();
  await d.prepare('insert into consent (userId, version, acceptedAt) values (?, ?, ?) on conflict (userId) do update set version = excluded.version, acceptedAt = excluded.acceptedAt').bind(userId, version, Date.now()).run();
}

/** The band the student aims for, or null when they have not said yet. */
export async function getGoal(userId: string): Promise<number | null> {
  const d = await db();
  try {
    const r = await d.prepare('select band from goal where userId = ?').bind(userId).first<{ band: number }>();
    return r ? r.band : null;
  } catch { return null; }
}

export async function setGoal(userId: string, band: number) {
  const d = await db();
  await d.prepare('insert into goal (userId, band, setAt) values (?, ?, ?) on conflict (userId) do update set band = excluded.band, setAt = excluded.setAt').bind(userId, band, Date.now()).run();
}

export interface Look { avatar: string | null; cover: string | null; cloud: string | null; badge: string | null }

export async function getLook(userId: string): Promise<Look> {
  const d = await db();
  try {
    const r = await d.prepare('select avatar, cover, cloud, badge from profile_look where userId = ?').bind(userId).first<Look>();
    return { avatar: r?.avatar ?? null, cover: r?.cover ?? null, cloud: r?.cloud ?? null, badge: r?.badge ?? null };
  } catch { return { avatar: null, cover: null, cloud: null, badge: null }; }
}

/** Sets the picture and/or the cover; a field left undefined keeps its value, null puts the default back. */
export async function setLook(userId: string, patch: Partial<Look>) {
  const now = await getLook(userId);
  const next = { avatar: patch.avatar === undefined ? now.avatar : patch.avatar, cover: patch.cover === undefined ? now.cover : patch.cover, cloud: patch.cloud === undefined ? now.cloud : patch.cloud, badge: patch.badge === undefined ? now.badge : patch.badge };
  const d = await db();
  await d.prepare('insert into profile_look (userId, avatar, cover, cloud, badge, updatedAt) values (?, ?, ?, ?, ?, ?) on conflict (userId) do update set avatar = excluded.avatar, cover = excluded.cover, cloud = excluded.cloud, badge = excluded.badge, updatedAt = excluded.updatedAt').bind(userId, next.avatar, next.cover, next.cloud, next.badge, Date.now()).run();
  return next;
}
