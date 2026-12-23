/** AI allowances (ai_usage, one row per day and kind, summed over each kind's period) and tickets for requests sent in parts (ai_ticket). */
import { AiError } from './errors';
import { cookies, headers } from 'next/headers';
import { FREE_GRADINGS, FREE_LIMIT, FREE_ROUNDS, MAX_ROUNDS, MONEY_LIMIT, POOL_KINDS, BUYER_POOL_LIMIT, POOL_LIMIT, UNLIMITED, freeLimits, isGrading, isPoolKind, isUnlimitedUser, noLimits, periodStart, vnDay, type AiKind, type Period, type Usage } from './config';
import { configured, env } from './env';
import { proOf } from '@/lib/pro/orders';
import { aiPaused } from '../db/settings';
import { isExempt } from './scope';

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
/**
 * The browser's fingerprint (cookie hnhv_fp, which DeviceTag works out again from the browser's own traits on every page load, so clearing cookies or
 * opening a private window brings the same one back), or null. A free account also takes its uses from this key's share, like the connection's.
 * Not a secret and not proof: anyone who edits the cookie by hand gets a new one.
 */
export async function fpKey() {
  try { const v = (await cookies()).get('hnhv_fp')?.value; return v && /^[a-f0-9]{32}$/.test(v) ? 'fp:' + v : null; } catch { return null; }
}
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
async function plan(userId: string): Promise<{ limits: Record<AiKind, number>; free: boolean; pro: boolean; buyer: boolean; pool: { day: number; week: number }; since?: number; sessions?: number }> {
  const base = { buyer: false, pool: POOL_LIMIT };
  if (process.env.NODE_ENV === 'development' && !process.env.HNHV_TEST_LIMITS) return { limits: noLimits(), free: false, pro: false, ...base };
  try {
    const e = await env();
    const pro = await proOf(e.DB, userId);
    if (pro) return { limits: noLimits(), free: false, pro: true, ...base, since: pro.since, sessions: pro.until != null && pro.until - pro.since > PRO_LONG_MS ? PRO_SESSIONS_LONG : PRO_SESSIONS };
    const u = await e.DB.prepare('select email from "user" where id = ?').bind(userId).first<{ email: string }>();
    const admins = (e.ADMIN_EMAILS || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
    // With HNHV_TEST_LIMITS in local development even the admin counts as free (so the owner can see the limits on their own account).
    const testing = process.env.NODE_ENV === 'development';
    if (!testing && (isUnlimitedUser(userId) || (u && admins.includes(u.email.toLowerCase())))) return { limits: noLimits(), free: false, pro: false, ...base };
    // Someone who bought the macro document (their email is in the admin's list) gets a bigger pool; grading stays the same.
    const buyer = !!u && !!(await e.DB.prepare('select 1 x from buyer where email = ?').bind(u.email.toLowerCase()).first().catch(() => null));
    return { limits: freeLimits(), free: true, pro: false, buyer, pool: buyer ? BUYER_POOL_LIMIT : POOL_LIMIT };
  } catch { return { limits: freeLimits(), free: true, pro: false, ...base }; }
}

/** A Pro account has no limit on sessions (essays) per prompt; PRO_SESSIONS stays only as plan() data and is not enforced. */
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

const POOL_IN = POOL_KINDS.map((k) => `'${k}'`).join(',');
const GRADING_IN = "'essay','task1'";
/** Like `take`, for the shared pool: adds one only while the day's total AND the week's total over every pool kind are under their limits. */
const takePool = (DB: D1Database, table: 'ai_usage' | 'device_usage', who: string, day: string, kind: AiKind, weekFrom: string, dayLimit: number, weekLimit: number, kindsIn = POOL_IN) => {
  const col = table === 'ai_usage' ? 'userId' : 'device';
  return DB.prepare(`insert into ${table} (${col}, day, kind, count) select ?1, ?2, ?3, 1
    where (select coalesce(sum(count), 0) from ${table} where ${col} = ?1 and day = ?2 and kind in (${kindsIn})) < ?4
      and (select coalesce(sum(count), 0) from ${table} where ${col} = ?1 and day >= ?5 and kind in (${kindsIn})) < ?6
    on conflict (${col}, day, kind) do update set count = count + 1`).bind(who, day, kind, dayLimit, weekFrom, weekLimit).run();
};

/** What Vilao has charged this account today and this week, in dollars (0 when the table is not there yet). */
async function spentOf(DB: D1Database, userId: string) {
  try {
    const { results } = await DB.prepare('select day, usd from ai_spend where userId = ? and day >= ?').bind(userId, periodStart('week')).all<{ day: string; usd: number }>();
    const t = today();
    return { day: results.filter((r) => r.day === t).reduce((a, r) => a + r.usd, 0), week: results.reduce((a, r) => a + r.usd, 0) };
  } catch { return { day: 0, week: 0 }; }
}

/**
 * Takes one use, or throws AiError('limit', kind). Two meters (see config.ts):
 *  - a FREE account's jobs on free models take one request from the shared pool (a day and a week), counted for the account, its
 *    browser and its connection, so more accounts on one browser don't add up to more requests;
 *  - a FREE account's grading is stopped by the money meter instead: no request limit, but once what Vilao charged today or this
 *    week reaches the budget, the next one is refused. A Pro account has no limit at all.
 * Returns a refund for failed calls.
 */
export async function reserve(userId: string, kind: AiKind) {
  const { DB } = await env();
  const day = today();
  // Inside Thử thách / Dùng thử (checked by the route): nothing is taken, for anyone; the tokens are still recorded for the cost.
  if (isExempt()) return { refund: async () => {}, record: (u: Usage) => recordTokens(DB, userId, kind, u, day) };
  const { free, buyer, pool: lim } = await plan(userId);
  // The pause: outside the challenge a free account that did not buy the document has no AI at all (buyers keep their limits, Pro and the admin are untouched).
  if (free && !buyer && (await aiPaused().catch(() => false))) throw new AiError('limit', kind);
  const pooled = free && !isGrading(kind) && isPoolKind(kind);
  // Only a FREE account's grading is stopped by money; Pro has no limit at all.
  if (free && isGrading(kind)) {
    const spent = await spentOf(DB, userId);
    if (spent.day >= MONEY_LIMIT.free.day || spent.week >= MONEY_LIMIT.free.week) throw new AiError('limit', kind);
    // The browser's and the connection's share of gradings (a refund gives them back, see refundTicket).
    const wk = periodStart('week');
    const device = await deviceId();
    if (device) {
      const d = await takePool(DB, 'device_usage', device, day, kind, wk, FREE_GRADINGS.day, FREE_GRADINGS.week, GRADING_IN);
      if (!d.meta.changes) throw new AiError('limit', kind);
    }
    const taken: string[] = [];
    for (const k of [await ipKey(), await fpKey()]) {
      if (!k) continue;
      const d = await takePool(DB, 'device_usage', k, day, kind, wk, FREE_GRADINGS.day * IP_SHARE, FREE_GRADINGS.week * IP_SHARE, GRADING_IN);
      if (!d.meta.changes) {
        for (const w of [device, ...taken]) if (w) await DB.prepare('update device_usage set count = count - 1 where device = ? and day = ? and kind = ? and count > 0').bind(w, day, kind).run().catch(() => {});
        throw new AiError('limit', kind);
      }
      taken.push(k);
    }
  }
  if (!pooled) {
    const res = await take(DB, 'ai_usage', userId, day, kind, periodStart('month'), UNLIMITED);
    if (!res.meta.changes) throw new AiError('limit', kind);
    return {
      refund: async () => { await DB.prepare('update ai_usage set count = count - 1 where userId = ? and day = ? and kind = ? and count > 0').bind(userId, day, kind).run(); },
      record: (u: Usage) => recordTokens(DB, userId, kind, u, day),
    };
  }
  const weekFrom = periodStart('week');
  const device = await deviceId();
  if (device) {
    const d = await takePool(DB, 'device_usage', device, day, kind, weekFrom, lim.day, lim.week);
    const now = Date.now();
    await DB.prepare('insert into device_seen (device, userId, firstSeen, lastSeen) values (?, ?, ?, ?) on conflict (device, userId) do update set lastSeen = excluded.lastSeen').bind(device, userId, now, now).run().catch(() => {});
    if (!d.meta.changes) throw new AiError('limit', kind);
  }
  const undo = (who: string | null) => (who ? DB.prepare('update device_usage set count = count - 1 where device = ? and day = ? and kind = ? and count > 0').bind(who, day, kind).run() : Promise.resolve());
  const unDevice = () => undo(device);
  // The connection's and the fingerprint's share: taken after the browser's, given back if anything after it refuses.
  const sharedTaken: string[] = [];
  for (const k of [await ipKey(), await fpKey()]) {
    if (!k) continue;
    const d = await takePool(DB, 'device_usage', k, day, kind, weekFrom, lim.day * IP_SHARE, lim.week * IP_SHARE);
    if (!d.meta.changes) { await unDevice(); for (const t of sharedTaken) await undo(t); throw new AiError('limit', kind); }
    sharedTaken.push(k);
  }
  const unIp = () => Promise.all(sharedTaken.map((t) => undo(t)));
  const res = await takePool(DB, 'ai_usage', userId, day, kind, weekFrom, lim.day, lim.week);
  if (!res.meta.changes) { await unDevice(); await unIp(); throw new AiError('limit', kind); }
  return {
    refund: async () => { await DB.prepare('update ai_usage set count = count - 1 where userId = ? and day = ? and kind = ? and count > 0').bind(userId, day, kind).run(); await unDevice(); await unIp(); },
    record: (u: Usage) => recordTokens(DB, userId, kind, u, day),
  };
}

export function recordTokens(DB: D1Database, userId: string, kind: AiKind, u: Usage, day = today()) {
  return DB.prepare('update ai_usage set inputTokens = inputTokens + ?, outputTokens = outputTokens + ? where userId = ? and day = ? and kind = ?').bind(u.input, u.output, userId, day, kind).run();
}

/** The next Vietnam midnight and the next Vietnam Monday midnight, as timestamps (when the day's and the week's meters start again). */
function resetTimes() {
  const d = new Date(Date.now() + 7 * 3600_000);
  const y = d.getUTCFullYear(), m = d.getUTCMonth(), n = d.getUTCDate(), dow = (d.getUTCDay() + 6) % 7;
  return { day: Date.UTC(y, m, n + 1) - 7 * 3600_000, week: Date.UTC(y, m, n + 7 - dow) - 7 * 3600_000 };
}

const pct = (used: number, limit: number) => Math.min(100, Math.max(0, Math.round((used / limit) * 100)));

/**
 * The two meters as percentages (never requests or dollars) with when each starts again, and `left` per kind for the notes that
 * still say "còn N lượt" (the pool's requests for a pool kind; for grading, the money left divided by what a grading costs, about 0.004$).
 * `pool` and `money` are null for Pro. An admin (no limit) still gets them, counted like a free account's, so the ring shows what students see; `left` stays unlimited.
 */
export async function remaining(userId: string): Promise<{ left: Record<AiKind, number>; per: Record<AiKind, Period>; pro: boolean; meters: { pool: { day: number; week: number } | null; money: { day: number; week: number } | null; resets: { day: number; week: number } } }> {
  const { DB } = await env();
  const { limits, free, pro, pool: lim } = await plan(userId);
  const kinds = Object.keys(FREE_LIMIT) as AiKind[];
  const left = { ...limits };
  const per = Object.fromEntries(kinds.map((k) => [k, FREE_LIMIT[k].per])) as Record<AiKind, Period>;
  const resets = resetTimes();
  let pool: { day: number; week: number } | null = null;
  let money: { day: number; week: number } | null = null;
  const t = today(), weekFrom = periodStart('week');
  const usedOf = async (table: 'ai_usage' | 'device_usage', who: string) => {
    const col = table === 'ai_usage' ? 'userId' : 'device';
    const { results } = await DB.prepare(`select day, sum(count) n from ${table} where ${col} = ? and day >= ? and kind in (${POOL_IN}) group by day`).bind(who, weekFrom).all<{ day: string; n: number }>();
    return { day: results.filter((r) => r.day === t).reduce((a, r) => a + r.n, 0), week: results.reduce((a, r) => a + r.n, 0) };
  };
  // An admin who isn't on Pro sees the ring too (counted like a free account's). Not in local development, where nothing is limited: the ring would only get in the way of testing.
  const shown = free || (!pro && process.env.NODE_ENV !== 'development');
  if (shown) {
    let used = await usedOf('ai_usage', userId);
    const device = await deviceId();
    if (device) { const o = await usedOf('device_usage', device).catch(() => ({ day: 0, week: 0 })); used = { day: Math.max(used.day, o.day), week: Math.max(used.week, o.week) }; }
    pool = { day: pct(used.day, lim.day), week: pct(used.week, lim.week) };
    const poolLeft = Math.max(0, Math.min(lim.day - used.day, lim.week - used.week));
    if (free) for (const k of kinds) if (isPoolKind(k)) { left[k] = poolLeft; per[k] = 'day'; }
  }
  if (shown) {
    const b = MONEY_LIMIT.free;
    const spent = await spentOf(DB, userId);
    money = { day: pct(spent.day, b.day), week: pct(spent.week, b.week) };
    const rest = Math.min(b.day - spent.day, b.week - spent.week);
    if (free) for (const k of kinds) if (isGrading(k)) left[k] = rest > 0 ? Math.max(1, Math.ceil(rest / 0.0044)) : 0;
  }
  return { left, per, pro, meters: { pool, money, resets } };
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
 */
/** `again`: the system reads the same round once more (layer 5 puts its own fixes in and re-reads), so it takes no round of the student's. */
export async function startTicket(userId: string, kind: AiKind, prev?: string, promptId?: string, again = false) {
  const e = await env();
  const { DB } = e;
  if (!configured(e)) throw new AiError('not_configured');
  let tags = '';
  let rounds = 0;
  const pl = await plan(userId);
  if (pl.free && !pl.buyer && !isExempt() && (await aiPaused().catch(() => false))) throw new AiError('limit', kind);
  const capped = pl.free || pl.pro;
  const pid = (promptId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60);
  if (prev) {
    const row = await DB.prepare('select id, used from ai_ticket where id = ? and userId = ? and kind = ?').bind(prev, userId, kind).first<{ id: string; used: string }>();
    if (row) {
      const root = /\|root:([^;]+);/.exec(row.used)?.[1] || row.id;
      const round = Number(/\|round:(\d+);/.exec(row.used)?.[1] || 0) + (again ? 0 : 1);
      if (capped && !again && round > (pl.free ? FREE_ROUNDS : MAX_ROUNDS)) throw new AiError('limit', 'rounds');
      // A free account's Viết lại is paid for out of the same money budget as its Nộp bài.
      if (pl.free) {
        const spent = await spentOf(DB, userId);
        if (spent.day >= MONEY_LIMIT.free.day || spent.week >= MONEY_LIMIT.free.week) throw new AiError('limit', kind);
      }
      rounds = round;
      tags = '|root:' + root + ';|round:' + round + ';|free;' + (pid ? '|p:' + pid + ';' : '');
    }
  }
  if (!tags) {
    await reserve(userId, kind);
    tags = '|sess;' + (pid ? '|p:' + pid + ';' : '');
  }
  const id = crypto.randomUUID();
  await DB.batch([
    // Kept 60 days, so a criterion that failed can still be fetched again when the student comes back later.
    DB.prepare('delete from ai_ticket where created < ?').bind(Date.now() - TICKET_KEEP_MS),
    DB.prepare('insert into ai_ticket (id, userId, day, kind, created, used) values (?, ?, ?, ?, ?, ?)').bind(id, userId, today(), kind, Date.now(), tags),
  ]);
  return { id, rounds, capped, max: pl.free ? FREE_ROUNDS : MAX_ROUNDS };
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

/** Gives the ticket's use back (once), e.g. when the essay could not be scored. `tries`: only once the scores were asked for that many times (the browser asks a second time by itself). */
export async function refundTicket(userId: string, ticket: string, tries = 1) {
  const { DB } = await env();
  // A free round took no use, so there is nothing to give back.
  const row = await DB.prepare("update ai_ticket set used = used || '|refunded' where id = ? and userId = ? and instr(used, '|refunded') = 0 and instr(used, '|free;') = 0 and (length(used) - length(replace(used, '|scores;', ''))) >= 8 * ? returning day, kind")
    .bind(ticket, userId, tries).first<{ day: string; kind: string }>();
  if (row) {
    await DB.prepare('update ai_usage set count = count - 1 where userId = ? and day = ? and kind = ? and count > 0').bind(userId, row.day, row.kind).run();
    const device = await deviceId();
    if (device) await DB.prepare('update device_usage set count = count - 1 where device = ? and day = ? and kind = ? and count > 0').bind(device, row.day, row.kind).run().catch(() => {});
    for (const k of [await ipKey(), await fpKey()]) if (k) await DB.prepare('update device_usage set count = count - 1 where device = ? and day = ? and kind = ? and count > 0').bind(k, row.day, row.kind).run().catch(() => {});
  }
}

/** True when the ticket exists and belongs to this user (for storing the review it graded). */
export async function ownsTicket(userId: string, ticket: string) {
  const { DB } = await env();
  return !!(await DB.prepare('select 1 from ai_ticket where id = ? and userId = ?').bind(ticket, userId).first());
}
