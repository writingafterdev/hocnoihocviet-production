/** Pro on the server: one row per Pro account (migration 0019). */

export async function proOf(DB: D1Database, userId: string) {
  const r = await DB.prepare('select since, until, source from pro where userId = ?').bind(userId).first<{ since: number; until: number | null; source: string }>().catch(() => null);
  return r && (r.until == null || r.until > Date.now()) ? r : null;
}

/** Pro that was paid for ('paid', or the admin's one-click sample, which stands for a payment). A gift from the challenge ('challenge') is Pro too, but not this. */
export const isPaidPro = (p: { source: string } | null) => !!p && (p.source === 'paid' || p.source === 'sample');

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

/** What each Pro plan costs and how long it lasts. The pricing page shows the same numbers. */
export const PLANS = {
  month: { amount: 99_000, days: 30, tag: '1 thang' },
  quarter: { amount: 249_000, days: 90, tag: '3 thang' },
} as const;
export type PlanId = keyof typeof PLANS;

export async function createOrder(DB: D1Database, userId: string, plan: PlanId) {
  // orderCode is nine digits: the student's bank transfer carries it in its note ("HNHV" + the code), and the webhook finds the order by it.
  for (let i = 0; i < 8; i++) {
    const orderCode = 100_000_000 + Math.floor(Math.random() * 900_000_000);
    const r = await DB.prepare("insert or ignore into pro_order (orderCode, userId, plan, amount, status, createdAt) values (?, ?, ?, ?, 'pending', ?)").bind(orderCode, userId, plan, PLANS[plan].amount, Date.now()).run();
    if (r.meta.changes) return orderCode;
  }
  throw new Error('order_code_taken');
}

export const getOrder = (DB: D1Database, orderCode: number) =>
  DB.prepare('select orderCode, userId, plan, amount, status from pro_order where orderCode = ?').bind(orderCode).first<{ orderCode: number; userId: string; plan: PlanId; amount: number; status: string }>();

/**
 * Marks an order paid and adds its days. Safe to call twice (the webhook and the check on return both do): only the call
 * that flips pending → paid adds the days. Time stacks on what is left; Pro without an end stays without an end.
 */
export async function settleOrder(DB: D1Database, orderCode: number, paidAmount: number) {
  const o = await getOrder(DB, orderCode);
  if (!o || !(o.plan in PLANS) || paidAmount < o.amount) return false;
  const now = Date.now();
  const flip = await DB.prepare("update pro_order set status = 'paid', paidAt = ? where orderCode = ? and status != 'paid'").bind(now, orderCode).run();
  if (!flip.meta.changes) return true; // already counted
  try {
    const had = await DB.prepare('select until from pro where userId = ?').bind(o.userId).first<{ until: number | null }>();
    if (had && had.until == null) return true;
    const until = Math.max(now, had?.until || 0) + PLANS[o.plan].days * 86_400_000;
    await DB.prepare("insert into pro (userId, since, until, source) values (?, ?, ?, 'paid') on conflict (userId) do update set until = excluded.until, source = 'paid'").bind(o.userId, now, until).run();
  } catch (e) {
    // The days were not added: put the order back to pending so the next check (webhook retry or the return page) tries again.
    await DB.prepare("update pro_order set status = 'pending', paidAt = null where orderCode = ?").bind(orderCode).run().catch(() => null);
    throw e;
  }
  await pruneSessions(DB, o.userId).catch(() => 0);
  return true;
}
