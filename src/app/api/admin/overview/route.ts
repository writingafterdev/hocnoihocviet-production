import { getCloudflareContext } from '@opennextjs/cloudflare';
import { CATEGORIES_TASK2, PROMPTS } from '@/content/prompts';
import { SAMPLE_IDS } from '@/content/samples';
import { getAdmin, notFound } from '@/lib/admin';
import { KINDS, MONEY_LIMIT, POOL_LIMIT, isGrading, isPoolKind, periodStart, vnDay } from '@/lib/ai/config';
import { geminiKeys, geminiModels } from '@/lib/ai/providers/gemini';
import { vilaoConfigured } from '@/lib/ai/providers/vilao';
import { overviewRows } from '@/lib/db/admin';
import { json } from '@/lib/http';

/** Everything on the admin overview: numbers, daily AI use, features, health, errors, content. */
export async function GET(request: Request) {
  if (!(await getAdmin(request))) return notFound();
  const { env } = await getCloudflareContext({ async: true });
  const DB = env.DB;
  const now = Date.now();
  const days = Math.min(30, Math.max(7, Number(new URL(request.url).searchParams.get('days')) || 14));
  const today = vnDay(0), from = vnDay(days - 1), week = vnDay(6);

  const [users, newUsers, active, daily, todayRows, errs24, errGroups, saved, loopRows, migrations] = await overviewRows(DB, { now, from, week, today });

  // Daily uses per kind, oldest first, with zero-filled days.
  const byDay = new Map<string, Record<string, number>>();
  daily.results.forEach((r) => { const d = byDay.get(r.day) || {}; d[r.kind] = r.n; byDay.set(r.day, d); });
  const series = Array.from({ length: days }, (_, i) => {
    const day = vnDay(days - 1 - i), d = byDay.get(day) || {};
    return { day, total: KINDS.reduce((s, k) => s + (d[k] || 0), 0), ...Object.fromEntries(KINDS.map((k) => [k, d[k] || 0])) };
  });

  // Today per feature: uses, tokens, and how many of the students who used it are stopped by their meter: a free helper's shared
  // pool (POOL_LIMIT a day), or for grading the money budget (MONEY_LIMIT, what Vilao charged this week; 0 before migration 0036).
  const poolToday = new Map<string, number>();
  todayRows.results.forEach((r) => { if (isPoolKind(r.kind)) poolToday.set(r.userId, (poolToday.get(r.userId) || 0) + r.count); });
  const overMoney = new Set<string>();
  try {
    const { results } = await DB.prepare('select userId, sum(usd) usd from ai_spend where day >= ? group by userId').bind(periodStart('week')).all<{ userId: string; usd: number }>();
    results.forEach((r) => { if (r.usd >= MONEY_LIMIT.free.week) overMoney.add(r.userId); });
  } catch { /* the table arrives with migration 0036 */ }
  const features = KINDS.map((kind) => {
    const rows = todayRows.results.filter((r) => r.kind === kind);
    const stopped = (userId: string) => (isGrading(kind) ? overMoney.has(userId) : (poolToday.get(userId) || 0) >= POOL_LIMIT.day);
    return {
      kind, limit: isGrading(kind) ? 0 : POOL_LIMIT.day,
      uses: rows.reduce((s, r) => s + r.count, 0),
      students: rows.length,
      atLimit: rows.filter((r) => stopped(r.userId)).length,
      tokensIn: rows.reduce((s, r) => s + r.inputTokens, 0),
      tokensOut: rows.reduce((s, r) => s + r.outputTokens, 0),
    };
  });
  const errorsByCode = Object.fromEntries(errs24.results.map((r) => [r.code, r.n]));

  // "Sửa bài" loop: resubmitted essays and how the band moved.
  const deltas: number[] = [];
  loopRows.results.forEach((r) => {
    try {
      const a = JSON.parse(r.data);
      const now2 = a?.essay?.review?.scores?.band, was = a?.essay?.prevScores?.band;
      if (typeof now2 === 'number' && typeof was === 'number') deltas.push(now2 - was);
    } catch { /* skip unreadable attempts */ }
  });

  const decisionOn = !!env.ANTHROPIC_API_KEY && (!!env.DECISION_URL || (!!env.AI_BASE_URL && /\.maas\.aliyuncs\.com$/.test(new URL(env.AI_BASE_URL).host)));
  return json({
    generatedAt: now,
    students: { total: users?.n || 0, newThisWeek: newUsers?.n || 0, active7d: active?.n || 0 },
    today: {
      essays: features.find((f) => f.kind === 'essay').uses,
      essayAtLimit: features.find((f) => f.kind === 'essay').atLimit,
      uses: features.reduce((s, f) => s + f.uses, 0),
      tokens: features.reduce((s, f) => s + f.tokensIn + f.tokensOut, 0),
      activeStudents: new Set(todayRows.results.map((r) => r.userId)).size,
    },
    series, features,
    errors: { total24h: errs24.results.reduce((s, r) => s + r.n, 0), byCode: errorsByCode, recent: errGroups.results },
    health: {
      apiKey: vilaoConfigured(env) || geminiKeys(env).length > 0,
      model: [vilaoConfigured(env) ? 'DeepSeek (Vilao)' : '', geminiKeys(env).length ? 'Gemini · ' + geminiModels(env).length + ' mô hình xoay vòng' : ''].filter(Boolean).join(' + '),
      endpoint: [vilaoConfigured(env) ? 'api.vilao.ai' : '', geminiKeys(env).length ? 'generativelanguage.googleapis.com' : ''].filter(Boolean).join(' + '),
      decisionModel: decisionOn,
      migrations: migrations?.n ?? null,
    },
    content: {
      samplesHave: SAMPLE_IDS.size, promptsTotal: PROMPTS.length,
      byCategory: CATEGORIES_TASK2.map((c) => ({ category: c, total: PROMPTS.filter((p) => p.category === c).length, have: PROMPTS.filter((p) => p.category === c && SAMPLE_IDS.has(p.id)).length })),
    },
    loop: { resubmitted: deltas.length, avgBandChange: deltas.length ? Math.round((deltas.reduce((s, d) => s + d, 0) / deltas.length) * 10) / 10 : null },
    savedTopics: saved.results,
  });
}
