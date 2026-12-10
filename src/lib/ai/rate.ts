/**
 * A speed limit on the AI routes, per account: no more than AI_PER_MINUTE requests in one minute, whatever the plan.
 * Real use (a grading sends about six requests at once) stays far under it; a script looping on the routes does not.
 * One row per account and minute in ai_rate, created on first use; a failed lookup lets the request through.
 */
import { env } from './env';

export const AI_PER_MINUTE = 40;
let ready: Promise<unknown> | null = null;

export async function tooFast(userId: string): Promise<boolean> {
  if (process.env.NODE_ENV === 'development') return false;
  try {
    const { DB } = await env();
    ready = ready || DB.prepare('create table if not exists ai_rate (userId text not null, minute integer not null, n integer not null default 0, primary key (userId, minute))').run();
    await ready;
    const minute = Math.floor(Date.now() / 60_000);
    const row = await DB.prepare('insert into ai_rate (userId, minute, n) values (?1, ?2, 1) on conflict (userId, minute) do update set n = n + 1 returning n').bind(userId, minute).first<{ n: number }>();
    if (Math.random() < 0.02) await DB.prepare('delete from ai_rate where minute < ?').bind(minute - 30).run();
    return (row?.n || 0) > AI_PER_MINUTE;
  } catch { ready = null; return false; }
}
