import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getAdmin, notFound } from '@/lib/admin';
import { KINDS, vnDay } from '@/lib/ai/config';
import { ensureTrialTable } from '@/lib/ai/providers/cost';
import { modelUse } from '@/lib/ai/providers/gemini';
import { json } from '@/lib/http';

const startOf = (day: string) => Date.parse(day + 'T00:00:00+07:00');

/**
 * The admin's first screen, one answer: students (free, Pro, converted), what AI cost and how many paid requests,
 * AI errors, each model's requests / errors / cost, and how often each feature was used. `?days=7|14|30`.
 * Costs come from ai_trial (Vilao's price per call; Gemini is free).
 */
export async function GET(request: Request) {
  if (!(await getAdmin(request))) return notFound();
  const { env } = await getCloudflareContext({ async: true });
  const DB = env.DB;
  const days = Math.min(30, Math.max(7, Number(new URL(request.url).searchParams.get('days')) || 14));
  const fromDay = vnDay(days - 1), from = startOf(fromDay), todayFrom = startOf(vnDay(0)), now = Date.now();
  await ensureTrialTable(DB).catch(() => {});

  const one = async <T>(sql: string, ...args: unknown[]) => (await DB.prepare(sql).bind(...args).first<T>().catch(() => null));
  const all = async <T>(sql: string, ...args: unknown[]) => (await DB.prepare(sql).bind(...args).all<T>().catch(() => ({ results: [] as T[] }))).results;

  const [total, proRows, paid, models, today, usage, daily, errCodes, errRecent, geminiRows] = await Promise.all([
    one<{ n: number }>('select count(*) as n from "user"'),
    all<{ source: string; n: number }>('select source, count(*) as n from pro where until is null or until > ? group by source', now),
    one<{ users: number; orders: number; amount: number }>("select count(distinct userId) as users, count(*) as orders, coalesce(sum(amount), 0) as amount from pro_order where status = 'paid'"),
    all<{ model: string; n: number; bad: number; paid: number; usd: number; avgMs: number }>('select model, count(*) as n, sum(case when ok = 0 then 1 else 0 end) as bad, sum(case when usd > 0 then 1 else 0 end) as paid, sum(usd) as usd, avg(ms) as avgMs from ai_trial where at >= ? group by model', from),
    one<{ usd: number }>('select coalesce(sum(usd), 0) as usd from ai_trial where at >= ?', todayFrom),
    all<{ kind: string; uses: number; students: number }>('select kind, sum(count) as uses, count(distinct userId) as students from ai_usage where day >= ? group by kind', fromDay),
    all<{ day: string; kind: string; n: number }>('select day, kind, sum(count) as n from ai_usage where day >= ? group by day, kind', fromDay),
    all<{ code: string; n: number }>('select code, count(*) as n from ai_error where at >= ? group by code order by n desc', from),
    all<{ at: number; route: string | null; code: string; detail: string | null }>('select at, route, code, detail from ai_error order by id desc limit 10'),
    modelUse(env, fromDay).catch(() => []),
  ]);

  // Gemini's calls are all in ai_model_use (ai_trial only has the ones that stood in for Vilao), so its counts come from there.
  const byModel = new Map<string, { model: string; requests: number; errors: number; paid: number; usd: number; avgMs: number | null }>();
  const counted = new Set(geminiRows.map((g) => g.model));
  models.forEach((m) => byModel.set(m.model, { model: m.model, requests: counted.has(m.model) ? 0 : m.n, errors: counted.has(m.model) ? 0 : m.bad, paid: m.paid, usd: m.usd || 0, avgMs: m.avgMs ? Math.round(m.avgMs) : null }));
  geminiRows.forEach((g) => {
    const m = byModel.get(g.model) || { model: g.model, requests: 0, errors: 0, paid: 0, usd: 0, avgMs: null };
    m.requests += g.ok + g.failed; m.errors += g.failed; byModel.set(g.model, m);
  });
  const modelList = [...byModel.values()].sort((a, b) => b.usd - a.usd || b.requests - a.requests);

  const series = Array.from({ length: days }, (_, i) => {
    const day = vnDay(days - 1 - i), rows = daily.filter((r) => r.day === day);
    return { day, ...Object.fromEntries(KINDS.map((k) => [k, rows.find((r) => r.kind === k)?.n || 0])) };
  });

  const pro = Object.fromEntries(proRows.map((r) => [r.source, r.n])) as Record<string, number>;
  const proTotal = proRows.reduce((s, r) => s + r.n, 0);
  return json({
    generatedAt: now, days,
    users: { total: total?.n || 0, pro: proTotal, free: Math.max(0, (total?.n || 0) - proTotal), proBySource: pro, converted: paid?.users || 0, orders: paid?.orders || 0, revenue: paid?.amount || 0 },
    ai: {
      usd: modelList.reduce((s, m) => s + m.usd, 0), usdToday: today?.usd || 0,
      requests: modelList.reduce((s, m) => s + m.requests, 0), paidRequests: modelList.reduce((s, m) => s + m.paid, 0),
      errors: modelList.reduce((s, m) => s + m.errors, 0), models: modelList,
      errorsByCode: errCodes, errorsRecent: errRecent, errorsTotal: errCodes.reduce((s, r) => s + r.n, 0),
    },
    features: KINDS.map((kind) => { const u = usage.find((r) => r.kind === kind); return { kind, uses: u?.uses || 0, students: u?.students || 0 }; }),
    series,
  });
}
