/** AI allowances (ai_usage, one row per day and kind, summed over each kind's period) and tickets for requests sent in parts (ai_ticket). */
import { AiError } from './errors';
import { cookies, headers } from 'next/headers';
import { FREE_LIMIT, MAX_ROUNDS, freeLimits, isUnlimitedUser, noLimits, periodStart, vnDay, type AiKind, type Period, type Usage } from './config';
import { configured, env } from './env';
import { proOf } from '../db/pro';

export const today = () => vnDay(0);

/** The browser's id (cookie hnhv_dev, set by DeviceTag), or null when it has none yet. */
export async function deviceId() {
  try { const v = (await cookies()).get('hnhv_dev')?.value; return v && /^[a-z0-9-]{16,64}$/i.test(v) ? v : null; } catch { return null; }
}

/**
 * The connection's address, hashed (never stored as it is), or null when the request carries none. A free account also takes
 * its uses from the address's share, so clearing cookies or opening another account on the same connection gives no more
 * uses. The share is IP_SHARE times one account's, since a home or a school can have several real students on one address.
 */
export const IP_SHARE = 3;
export async function ipKey() {
  try {
    const ip = (await headers()).get('cf-connecting-ip');
    if (!ip) return null;
    const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('hnhv-ip:' + ip));
    return 'ip:' + [...new Uint8Array(h)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch { return null; }
}

/**
 * This user's limits and whether they are free (allowance shared per browser). No limits in local development
 * (next dev, unless HNHV_TEST_LIMITS), for ADMIN_EMAILS, unlimited accounts and Pro. A failed lookup counts as free.
 */
async function plan(userId: string): Promise<{ limits: Record<AiKind, number>; free: boolean; pro: boolean; since?: number; sessions?: number }> {
  if (process.env.NODE_ENV === 'development' && !process.env.HNHV_TEST_LIMITS) return { limits: noLimits(), free: false, pro: false };
  try {
    const e = await env();
    const pro = await proOf(e.DB, userId);
    if (pro) return { limits: noLimits(), free: false, pro: true, since: pro.since, sessions: pro.until != null && pro.until - pro.since > PRO_LONG_MS ? PRO_SESSIONS_LONG : PRO_SESSIONS };
    const u = await e.DB.prepare('select email from "user" where id = ?').bind(userId).first<{ email: string }>();
    const admins = (e.ADMIN_EMAILS || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
    if (isUnlimitedUser(userId) || (u && admins.includes(u.email.toLowerCase()))) return { limits: noLimits(), free: false, pro: false };
    return { limits: freeLimits(), free: true, pro: false };
  } catch { return { limits: freeLimits(), free: true, pro: false }; }
}

/** One essay's Viết lại rounds are capped per session; a Pro account also gets a number of sessions per prompt (a 3-month plan more than a 1-month one). */
const PRO_SESSIONS = 3, PRO_SESSIONS_LONG = 10, PRO_LONG_MS = 45 * 86_400_000;

export async function limitsOf(userId: string) { return (await plan(userId)).limits; }
/** True for a plain free account; false for Pro, an admin, an unlimited account, and everyone in local development. */
export async function isFreeAccount(userId: string) { return (await plan(userId)).free; }

/** Adds one to today's row only while the period's total is under the limit (one statement, so two calls can't both slip in). */
const take = (DB: D1Database, table: 'ai_usage' | 'device_usage', who: string, day: string, kind: AiKind, from: string, limit: number) => {
  const col = table === 'ai_usage' ? 'userId' : 'device';
  return DB.prepare(`insert into ${table} (${col}, day, kind, count) select ?1, ?2, ?3, 1 where (select coalesce(sum(count), 0) from ${table} where ${col} = ?1 and kind = ?3 and day >= ?4) < ?5
    on conflict (${col}, day, kind) do update set count = count + 1`).bind(who, day, kind, from, limit).run();
};

/**
 * Takes one use from this period's allowance, or throws AiError('limit'). A free account also takes one from its
 * browser's share (the same size as one account's), so more accounts on one browser don't add up to more uses.
 * Returns a refund for failed calls.
 */
export async function reserve(userId: string, kind: AiKind) {
  const { DB } = await env();
  const day = today(), from = periodStart(FREE_LIMIT[kind].per);
  const { limits, free } = await plan(userId);
  const device = free ? await deviceId() : null;
  if (device) {
    const d = await take(DB, 'device_usage', device, day, kind, from, limits[kind]);
    const now = Date.now();
    await DB.prepare('insert into device_seen (device, userId, firstSeen, lastSeen) values (?, ?, ?, ?) on conflict (device, userId) do update set lastSeen = excluded.lastSeen').bind(device, userId, now, now).run().catch(() => {});
    if (!d.meta.changes) throw new AiError('limit', kind);
  }
  const undo = (who: string | null) => (who ? DB.prepare('update device_usage set count = count - 1 where device = ? and day = ? and kind = ? and count > 0').bind(who, day, kind).run() : Promise.resolve());
  const unDevice = () => undo(device);
  // The connection's share (a free account only): taken after the browser's, given back if anything after it refuses.
  const ip = free ? await ipKey() : null;
  if (ip) {
    const d = await take(DB, 'device_usage', ip, day, kind, from, limits[kind] * IP_SHARE);
    if (!d.meta.changes) { await unDevice(); throw new AiError('limit', kind); }
  }
  const unIp = () => undo(ip);
  const res = await take(DB, 'ai_usage', userId, day, kind, from, limits[kind]);
  if (!res.meta.changes) { await unDevice(); await unIp(); throw new AiError('limit', kind); }
  return {
    refund: async () => { await DB.prepare('update ai_usage set count = count - 1 where userId = ? and day = ? and kind = ? and count > 0').bind(userId, day, kind).run(); await unDevice(); await unIp(); },
    record: (u: Usage) => recordTokens(DB, userId, kind, u, day),
  };
}

export function recordTokens(DB: D1Database, userId: string, kind: AiKind, u: Usage, day = today()) {
  return DB.prepare('update ai_usage set inputTokens = inputTokens + ?, outputTokens = outputTokens + ? where userId = ? and day = ? and kind = ?').bind(u.input, u.output, userId, day, kind).run();
}

/** How many uses are left in each kind's period (for a free account, the smaller of its own and its browser's), and whether the user is Pro. */
export async function remaining(userId: string): Promise<{ left: Record<AiKind, number>; per: Record<AiKind, Period>; pro: boolean }> {
  const { DB } = await env();
  const { limits, free, pro } = await plan(userId);
  const kinds = Object.keys(FREE_LIMIT) as AiKind[];
  const left = { ...limits };
  const per = Object.fromEntries(kinds.map((k) => [k, FREE_LIMIT[k].per])) as Record<AiKind, Period>;
  const from = periodStart('month') < periodStart('week') ? periodStart('month') : periodStart('week');
  const used = async (table: 'ai_usage' | 'device_usage', who: string) => {
    const col = table === 'ai_usage' ? 'userId' : 'device';
    const { results } = await DB.prepare(`select kind, day, count from ${table} where ${col} = ? and day >= ?`).bind(who, from).all<{ kind: AiKind; day: string; count: number }>();
    const sum = {} as Record<string, number>;
    for (const r of results) if (r.kind in limits && r.day >= periodStart(per[r.kind])) sum[r.kind] = (sum[r.kind] || 0) + r.count;
    return sum;
  };
  const mine = await used('ai_usage', userId);
  kinds.forEach((k) => { left[k] = Math.max(0, limits[k] - (mine[k] || 0)); });
  const device = free ? await deviceId() : null;
  if (device) {
    const theirs = await used('device_usage', device).catch(() => ({} as Record<string, number>));
    kinds.forEach((k) => { left[k] = Math.min(left[k], Math.max(0, limits[k] - (theirs[k] || 0))); });
  }
  return { left, per, pro };
}

const TICKET_MS = 15 * 60_000;
/** How many times one part of a ticket can be claimed: the first try and a few retries (a retry on a busy day often fails too). */
const MAX_CLAIMS = 4;
const TICKET_KEEP_MS = 60 * 24 * 3600_000;


/**
 * Takes one use of the allowance for a request the browser sends in parts (each part is its own Worker
 * request, so each gets its own CPU budget). Returns a ticket; each part can be claimed with it once.
 * `prev` is the ticket of the essay's last grading, for a Viết lại: the round count travels with the tickets
 * (in `used`, as |root:…; and |round:n;); a session is one Nộp bài plus up to MAX_ROUNDS Viết lại, and only the Nộp bài takes a use.
 * A new session (no `prev`) on a Pro account is counted per prompt (`promptId`) and stops at the plan's sessions per prompt.
 */
export async function startTicket(userId: string, kind: AiKind, prev?: string, promptId?: string) {
  const e = await env();
  const { DB } = e;
  if (!configured(e)) throw new AiError('not_configured');
  let tags = '';
  let rounds = 0;
  const pl = await plan(userId);
  const capped = pl.free || pl.pro;
  const pid = (promptId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60);
  if (prev) {
    const row = await DB.prepare('select id, used from ai_ticket where id = ? and userId = ? and kind = ?').bind(prev, userId, kind).first<{ id: string; used: string }>();
    if (row) {
      const root = /\|root:([^;]+);/.exec(row.used)?.[1] || row.id;
      const round = Number(/\|round:(\d+);/.exec(row.used)?.[1] || 0) + 1;
      if (capped && round > MAX_ROUNDS) throw new AiError('limit', 'rounds');
      rounds = round;
      tags = '|root:' + root + ';|round:' + round + ';|free;' + (pid ? '|p:' + pid + ';' : '');
    }
  }
  if (!tags) {
    if (pl.pro && pl.sessions && pid) {
      const n = await DB.prepare("select count(*) n from ai_ticket where userId = ? and kind = ? and created >= ? and instr(used, '|sess;') > 0 and instr(used, ?) > 0 and instr(used, '|refunded') = 0")
        .bind(userId, kind, pl.since ?? 0, '|p:' + pid + ';').first<{ n: number }>();
      if ((n?.n || 0) >= pl.sessions) throw new AiError('limit', 'sessions');
    }
    await reserve(userId, kind);
    tags = '|sess;' + (pid ? '|p:' + pid + ';' : '');
  }
  const id = crypto.randomUUID();
  await DB.batch([
    // Kept 60 days, so a criterion that failed can still be fetched again when the student comes back later.
    DB.prepare('delete from ai_ticket where created < ?').bind(Date.now() - TICKET_KEEP_MS),
    DB.prepare('insert into ai_ticket (id, userId, day, kind, created, used) values (?, ?, ?, ?, ?, ?)').bind(id, userId, today(), kind, Date.now(), tags),
  ]);
  return { id, rounds, capped };
}

/**
 * Claims one part of a ticket; false if the ticket is unknown, someone else's, or the part was already claimed MAX_CLAIMS times.
 * A part's first claim must come within 15 minutes of "Nộp bài"; its retries ("Thử lại" after a failed criterion, or
 * "Xem thêm lỗi" after an early stop, which claims again) may come any time while the ticket is kept, so comments that failed on a busy day can still be fetched later
 * without using up another grading.
 */
export async function claimTicket(userId: string, ticket: string, part: string) {
  const { DB } = await env();
  const tag = '|' + part + ';';
  const res = await DB.prepare("update ai_ticket set used = used || ?1 where id = ?2 and userId = ?3 and (created > ?4 or instr(used, ?1) > 0) and (length(used) - length(replace(used, ?1, ''))) < ?5 * length(?1)")
    .bind(tag, ticket, userId, Date.now() - TICKET_MS, MAX_CLAIMS).run();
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
    const ip = await ipKey();
    if (ip) await DB.prepare('update device_usage set count = count - 1 where device = ? and day = ? and kind = ? and count > 0').bind(ip, row.day, row.kind).run().catch(() => {});
  }
}

/** True when the ticket exists and belongs to this user (for storing the review it graded). */
export async function ownsTicket(userId: string, ticket: string) {
  const { DB } = await env();
  return !!(await DB.prepare('select 1 from ai_ticket where id = ? and userId = ?').bind(ticket, userId).first());
}
