/** Daily allowances (ai_usage) and tickets for requests sent in parts (ai_ticket). */
import { AiError } from './errors';
import { limitsFor, vnDay, type AiKind, type Usage } from './config';
import { configured, env } from './env';

export const today = () => vnDay(0);

/**
 * The daily limits for this user: none in local development (next dev) or for accounts in ADMIN_EMAILS, so testing
 * never runs into them. Uses are still counted. A failed lookup falls back to the normal limits.
 */
export async function limitsOf(userId: string) {
  if (process.env.NODE_ENV === 'development') return limitsFor(userId, true);
  try {
    const e = await env();
    const admins = (e.ADMIN_EMAILS || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
    if (admins.length) {
      const u = await e.DB.prepare('select email from "user" where id = ?').bind(userId).first<{ email: string }>();
      if (u && admins.includes(u.email.toLowerCase())) return limitsFor(userId, true);
    }
  } catch { /* normal limits */ }
  return limitsFor(userId);
}

/** Takes one use from today's allowance, or throws AiError('limit'). Returns a refund for failed calls. */
export async function reserve(userId: string, kind: AiKind) {
  const { DB } = await env();
  const day = today();
  const res = await DB.prepare('insert into ai_usage (userId, day, kind, count) values (?, ?, ?, 1) on conflict (userId, day, kind) do update set count = count + 1 where ai_usage.count < ?')
    .bind(userId, day, kind, (await limitsOf(userId))[kind]).run();
  if (!res.meta.changes) throw new AiError('limit');
  return {
    refund: () => DB.prepare('update ai_usage set count = count - 1 where userId = ? and day = ? and kind = ? and count > 0').bind(userId, day, kind).run(),
    record: (u: Usage) => recordTokens(DB, userId, kind, u, day),
  };
}

export function recordTokens(DB: D1Database, userId: string, kind: AiKind, u: Usage, day = today()) {
  return DB.prepare('update ai_usage set inputTokens = inputTokens + ?, outputTokens = outputTokens + ? where userId = ? and day = ? and kind = ?').bind(u.input, u.output, userId, day, kind).run();
}

/** How many uses are left today, per kind. */
export async function remaining(userId: string): Promise<Record<AiKind, number>> {
  const { DB } = await env();
  const { results } = await DB.prepare('select kind, count from ai_usage where userId = ? and day = ?').bind(userId, today()).all<{ kind: AiKind; count: number }>();
  const limits = await limitsOf(userId);
  const left = { ...limits };
  results.forEach((r) => { if (r.kind in left) left[r.kind] = Math.max(0, limits[r.kind] - r.count); });
  return left;
}

const TICKET_MS = 15 * 60_000;
const TICKET_KEEP_MS = 60 * 24 * 3600_000;

/**
 * Takes one use of the allowance for a request the browser sends in parts (each part is its own Worker
 * request, so each gets its own CPU budget). Returns a ticket; each part can be claimed with it once.
 */
export async function startTicket(userId: string, kind: AiKind) {
  const e = await env();
  const { DB } = e;
  if (!configured(e)) throw new AiError('not_configured');
  await reserve(userId, kind);
  const id = crypto.randomUUID();
  await DB.batch([
    // Kept 60 days, so a criterion that failed can still be fetched again when the student comes back later.
    DB.prepare('delete from ai_ticket where created < ?').bind(Date.now() - TICKET_KEEP_MS),
    DB.prepare('insert into ai_ticket (id, userId, day, kind, created) values (?, ?, ?, ?, ?)').bind(id, userId, today(), kind, Date.now()),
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
  const row = await DB.prepare("update ai_ticket set used = used || '|refunded' where id = ? and userId = ? and instr(used, '|refunded') = 0 returning day, kind")
    .bind(ticket, userId).first<{ day: string; kind: string }>();
  if (row) await DB.prepare('update ai_usage set count = count - 1 where userId = ? and day = ? and kind = ? and count > 0').bind(userId, row.day, row.kind).run();
}
