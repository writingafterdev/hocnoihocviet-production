/** Daily allowances (ai_usage) and tickets for requests sent in parts (ai_ticket). */
import { AiError } from './errors';
import { cookies } from 'next/headers';
import { limitsFor, NEW_ACCOUNT_DAYS, NEW_ACCOUNT_LIMIT, vnDay, type AiKind, type Usage } from './config';
import { configured, env } from './env';

export const today = () => vnDay(0);

/** Pro accounts keep their own allowance on any device. There is no paid plan on the server yet, so nobody is Pro here. */
async function isPro(_userId: string) { return false; }

/** The browser's id (cookie hnhv_dev, set by DeviceTag), or null when it has none yet. */
async function deviceId() {
  try { const v = (await cookies()).get('hnhv_dev')?.value; return v && /^[a-z0-9-]{16,64}$/i.test(v) ? v : null; } catch { return null; }
}

/**
 * The daily limits for this user and whether they are free (shared per device): none in local development (next dev)
 * or for accounts in ADMIN_EMAILS, so testing never runs into them. A free account younger than NEW_ACCOUNT_DAYS gets
 * NEW_ACCOUNT_LIMIT. Uses are still counted. A failed lookup falls back to the normal limits.
 */
async function plan(userId: string): Promise<{ limits: Record<AiKind, number>; free: boolean }> {
  if (process.env.NODE_ENV === 'development' && !process.env.HNHV_TEST_LIMITS) return { limits: limitsFor(userId, true), free: false };
  try {
    const e = await env();
    const u = await e.DB.prepare('select email, createdAt from "user" where id = ?').bind(userId).first<{ email: string; createdAt: string | number }>();
    const admins = (e.ADMIN_EMAILS || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
    if (u && admins.includes(u.email.toLowerCase())) return { limits: limitsFor(userId, true), free: false };
    const base = limitsFor(userId);
    if (base.essay > 1000 || await isPro(userId)) return { limits: base, free: false };
    const born = typeof u?.createdAt === 'number' ? u.createdAt : Date.parse(String(u?.createdAt ?? ''));
    const young = Number.isFinite(born) && Date.now() - born < NEW_ACCOUNT_DAYS * 86_400_000;
    return { limits: young ? { ...NEW_ACCOUNT_LIMIT } : base, free: true };
  } catch { return { limits: limitsFor(userId), free: true }; }
}

export async function limitsOf(userId: string) { return (await plan(userId)).limits; }

/**
 * Takes one use from today's allowance, or throws AiError('limit'). A free account also takes one from its browser's
 * share (the same size as one account's), so more accounts on one device don't add up to more uses. Returns a refund
 * for failed calls.
 */
export async function reserve(userId: string, kind: AiKind) {
  const { DB } = await env();
  const day = today();
  const { limits, free } = await plan(userId);
  const device = free ? await deviceId() : null;
  if (device) {
    const d = await DB.prepare('insert into device_usage (device, day, kind, count) values (?, ?, ?, 1) on conflict (device, day, kind) do update set count = count + 1 where device_usage.count < ?')
      .bind(device, day, kind, limits[kind]).run();
    const now = Date.now();
    await DB.prepare('insert into device_seen (device, userId, firstSeen, lastSeen) values (?, ?, ?, ?) on conflict (device, userId) do update set lastSeen = excluded.lastSeen').bind(device, userId, now, now).run().catch(() => {});
    if (!d.meta.changes) throw new AiError('limit');
  }
  const unDevice = () => (device ? DB.prepare('update device_usage set count = count - 1 where device = ? and day = ? and kind = ? and count > 0').bind(device, day, kind).run() : Promise.resolve());
  const res = await DB.prepare('insert into ai_usage (userId, day, kind, count) values (?, ?, ?, 1) on conflict (userId, day, kind) do update set count = count + 1 where ai_usage.count < ?')
    .bind(userId, day, kind, limits[kind]).run();
  if (!res.meta.changes) { await unDevice(); throw new AiError('limit'); }
  return {
    refund: async () => { await DB.prepare('update ai_usage set count = count - 1 where userId = ? and day = ? and kind = ? and count > 0').bind(userId, day, kind).run(); await unDevice(); },
    record: (u: Usage) => recordTokens(DB, userId, kind, u, day),
  };
}

export function recordTokens(DB: D1Database, userId: string, kind: AiKind, u: Usage, day = today()) {
  return DB.prepare('update ai_usage set inputTokens = inputTokens + ?, outputTokens = outputTokens + ? where userId = ? and day = ? and kind = ?').bind(u.input, u.output, userId, day, kind).run();
}

/** How many uses are left today, per kind (for a free account, the smaller of its own and its browser's). */
export async function remaining(userId: string): Promise<Record<AiKind, number>> {
  const { DB } = await env();
  const { limits, free } = await plan(userId);
  const left = { ...limits };
  const { results } = await DB.prepare('select kind, count from ai_usage where userId = ? and day = ?').bind(userId, today()).all<{ kind: AiKind; count: number }>();
  results.forEach((r) => { if (r.kind in left) left[r.kind] = Math.max(0, limits[r.kind] - r.count); });
  const device = free ? await deviceId() : null;
  if (device) {
    const d = await DB.prepare('select kind, count from device_usage where device = ? and day = ?').bind(device, today()).all<{ kind: AiKind; count: number }>().catch(() => ({ results: [] as { kind: AiKind; count: number }[] }));
    d.results.forEach((r) => { if (r.kind in left) left[r.kind] = Math.min(left[r.kind], Math.max(0, limits[r.kind] - r.count)); });
  }
  return left;
}

const TICKET_MS = 15 * 60_000;
const TICKET_KEEP_MS = 60 * 24 * 3600_000;

/** Viết lại rounds on one essay after its Nộp bài that don't use a grading; later rounds use one each. */
export const FREE_ROUNDS = 3;

/**
 * Takes one use of the allowance for a request the browser sends in parts (each part is its own Worker
 * request, so each gets its own CPU budget). Returns a ticket; each part can be claimed with it once.
 * `prev` is the ticket of the essay's last grading, for a Viết lại: the round count travels with the tickets
 * (in `used`, as |root:…; and |round:n;), and the first FREE_ROUNDS rounds after the Nộp bài take no use.
 */
export async function startTicket(userId: string, kind: AiKind, prev?: string) {
  const e = await env();
  const { DB } = e;
  if (!configured(e)) throw new AiError('not_configured');
  let tags = '';
  if (prev) {
    const row = await DB.prepare('select id, used from ai_ticket where id = ? and userId = ? and kind = ?').bind(prev, userId, kind).first<{ id: string; used: string }>();
    if (row) {
      const root = /\|root:([^;]+);/.exec(row.used)?.[1] || row.id;
      const round = Number(/\|round:(\d+);/.exec(row.used)?.[1] || 0) + 1;
      tags = '|root:' + root + ';|round:' + round + ';' + (round <= FREE_ROUNDS ? '|free;' : '');
    }
  }
  if (!tags.includes('|free;')) await reserve(userId, kind);
  const id = crypto.randomUUID();
  await DB.batch([
    // Kept 60 days, so a criterion that failed can still be fetched again when the student comes back later.
    DB.prepare('delete from ai_ticket where created < ?').bind(Date.now() - TICKET_KEEP_MS),
    DB.prepare('insert into ai_ticket (id, userId, day, kind, created, used) values (?, ?, ?, ?, ?, ?)').bind(id, userId, today(), kind, Date.now(), tags),
  ]);
  return id;
}

/**
 * Claims one part of a ticket; false if the ticket is unknown, someone else's, or the part was already claimed twice.
 * A part's first claim must come within 15 minutes of "Nộp bài"; its one retry ("Thử lại" after a failed criterion)
 * may come any time while the ticket is kept, so comments that failed on a busy day can still be fetched later
 * without using up another grading.
 */
export async function claimTicket(userId: string, ticket: string, part: string) {
  const { DB } = await env();
  const tag = '|' + part + ';';
  const res = await DB.prepare("update ai_ticket set used = used || ?1 where id = ?2 and userId = ?3 and (created > ?4 or instr(used, ?1) > 0) and (length(used) - length(replace(used, ?1, ''))) < 2 * length(?1)")
    .bind(tag, ticket, userId, Date.now() - TICKET_MS).run();
  return !!res.meta.changes;
}

/** Gives the ticket's use back (once), e.g. when the essay could not be scored. */
export async function refundTicket(userId: string, ticket: string) {
  const { DB } = await env();
  // A free round took no use, so there is nothing to give back.
  const row = await DB.prepare("update ai_ticket set used = used || '|refunded' where id = ? and userId = ? and instr(used, '|refunded') = 0 and instr(used, '|free;') = 0 returning day, kind")
    .bind(ticket, userId).first<{ day: string; kind: string }>();
  if (row) {
    await DB.prepare('update ai_usage set count = count - 1 where userId = ? and day = ? and kind = ? and count > 0').bind(userId, row.day, row.kind).run();
    const device = await deviceId();
    if (device) await DB.prepare('update device_usage set count = count - 1 where device = ? and day = ? and kind = ? and count > 0').bind(device, row.day, row.kind).run().catch(() => {});
  }
}

/** True when the ticket exists and belongs to this user (for storing the review it graded). */
export async function ownsTicket(userId: string, ticket: string) {
  const { DB } = await env();
  return !!(await DB.prepare('select 1 from ai_ticket where id = ? and userId = ?').bind(ticket, userId).first());
}
