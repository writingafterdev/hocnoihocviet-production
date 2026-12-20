import { costMonth, ensureCostTable } from '@/lib/ai/providers/cost';
/** The admin page's queries (overview numbers, the students list). Admin routes only. */
import { POOL_KINDS, POOL_LIMIT, type AiKind } from '@/lib/ai/config';

/** Every number on the admin overview, in one round of parallel queries. */
export function overviewRows(DB: D1Database, { now, from, week, today }: { now: number; from: string; week: string; today: string }) {
  return Promise.all([
    DB.prepare('select count(*) as n from "user"').first<{ n: number }>(),
    DB.prepare('select count(*) as n from "user" where createdAt > ?').bind(new Date(now - 7 * 86_400_000).toISOString()).first<{ n: number }>(),
    DB.prepare('select count(*) as n from (select userId from attempt where updatedAt > ? union select userId from ai_usage where day >= ?)').bind(now - 7 * 86_400_000, week).first<{ n: number }>(),
    DB.prepare('select day, kind, sum(count) as n from ai_usage where day >= ? group by day, kind').bind(from).all<{ day: string; kind: AiKind; n: number }>(),
    DB.prepare('select userId, kind, count, inputTokens, outputTokens from ai_usage where day = ?').bind(today).all<{ userId: string; kind: AiKind; count: number; inputTokens: number; outputTokens: number }>(),
    DB.prepare('select code, count(*) as n from ai_error where at > ? group by code').bind(now - 86_400_000).all<{ code: string; n: number }>(),
    DB.prepare('select code, route, count(*) as n, max(at) as last, (select detail from ai_error e2 where e2.code = e.code and e2.route is e.route order by at desc limit 1) as detail from ai_error e where at > ? group by code, route order by last desc limit 6').bind(now - 7 * 86_400_000).all<{ code: string; route: string | null; n: number; last: number; detail: string | null }>(),
    DB.prepare('select topic, count(*) as n from vocab_custom group by topic order by n desc limit 6').all<{ topic: string; n: number }>(),
    DB.prepare("select data from attempt where data like '%\"prevScores\":{%' order by updatedAt desc limit 300").all<{ data: string }>(),
    DB.prepare('select count(*) as n from d1_migrations').first<{ n: number }>().catch(() => null),
  ]);
}

export interface StudentRow { id: string; name: string; email: string; createdAt: string; lastAttempt: number | null; lastSession: string | null; essays: number; chains: number; vocab: number; usedToday: number; usedWeek: number; aiUsd: number; proSource: string | null; proUntil: number | null; macro: number }

/** One page of students with their activity; `filter` is all | active | limit | idle. */
export async function studentsPage(DB: D1Database, { q, filter, limit, offset, now, today, week }: { q: string; filter: string | null; limit: number; offset: number; now: number; today: string; week: string }) {
  // One row per student; the filters work on those columns.
  const POOL_IN = POOL_KINDS.map((k) => `'${k}'`).join(',');
  const base = `select * from (
    select u.id, u.name, u.email, u.createdAt,
      (select max(updatedAt) from attempt a where a.userId = u.id) as lastAttempt,
      (select max(updatedAt) from session s where s.userId = u.id) as lastSession,
      (select coalesce(sum(count), 0) from ai_usage x where x.userId = u.id and x.kind = 'essay') as essays,
      (select coalesce(sum(count), 0) from ai_usage x where x.userId = u.id and x.kind = 'chain') as chains,
      (select count(*) from vocab_custom v where v.userId = u.id) as vocab,
      (select coalesce(sum(count), 0) from ai_usage x where x.userId = u.id and x.kind in (${POOL_IN}) and x.day = ?1) as usedToday,
      (select coalesce(sum(count), 0) from ai_usage x where x.userId = u.id and x.day >= ?2) as usedWeek,
      (select coalesce(sum(usd), 0) from ai_cost c where c.userId = u.id and c.month = ?7) as aiUsd,
      (select p.source from pro p where p.userId = u.id and (p.until is null or p.until > ?8)) as proSource,
      (select p.until from pro p where p.userId = u.id and (p.until is null or p.until > ?8)) as proUntil,
      exists (select 1 from buyer b where b.email = lower(u.email)) as macro
    from "user" u where (u.name like ?3 escape '\\' or u.email like ?3 escape '\\')
  ) where ${filter === 'active' ? '(usedWeek > 0 or coalesce(lastAttempt, 0) > ?4)' : filter === 'limit' ? 'usedToday >= ?4' : filter === 'idle' ? 'essays + chains = 0 and usedWeek = 0' : filter === 'pro' ? 'proSource is not null' : filter === 'macro' ? 'macro = 1' : filter === 'free' ? 'proSource is null and macro = 0' : '?4 is not null'}`;
  const arg4 = filter === 'active' ? now - 7 * 86_400_000 : filter === 'limit' ? POOL_LIMIT.day : 0;
  const like = '%' + q + '%';
  await ensureCostTable(DB);
  const month = costMonth();
  const total = await DB.prepare(`select count(*) as n from (${base})`).bind(today, week, like, arg4, 0, 0, month, now).first<{ n: number }>();
  const { results } = await DB.prepare(`${base} order by max(coalesce(lastAttempt, 0), coalesce(strftime('%s', lastSession) * 1000, 0)) desc, createdAt desc limit ?5 offset ?6`).bind(today, week, like, arg4, limit, offset, month, now).all<StudentRow>();
  return { total, results };
}
