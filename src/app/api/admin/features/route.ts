import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getAdmin, notFound } from '@/lib/admin';
import { KINDS } from '@/lib/ai/config';
import { ensureTrialTable } from '@/lib/ai/providers/cost';
import { json } from '@/lib/http';

/** The first whole day with Vilao and Gemini only: older days hold Muse's much higher prices, which say nothing about a use today. */
const SINCE = '2026-12-24';

/**
 * Admin "Mỗi lần dùng tốn bao nhiêu": per feature, how many times students used it and what it cost, so the average is per use
 * (one grading = one use, however many AI calls it took). `parts` splits a feature's cost by the call that made it (ai_trial.label).
 * Totals only, never per person.
 */
export async function GET(request: Request) {
  if (!(await getAdmin(request))) return notFound();
  const { env } = await getCloudflareContext({ async: true });
  const DB = env.DB;
  await ensureTrialTable(DB).catch(() => {});
  const from = Date.parse(SINCE + 'T00:00:00+07:00');
  const all = async <T>(sql: string) => (await DB.prepare(sql).all<T>().catch(() => ({ results: [] as T[] }))).results;
  const [uses, cost, parts, refs, pro] = await Promise.all([
    all<{ kind: string; n: number }>(`select kind, sum(count) as n from ai_usage where day >= '${SINCE}' group by kind`),
    all<{ kind: string; usd: number }>(`select kind, sum(usd) as usd from ai_trial where at >= ${from} group by kind`),
    all<{ kind: string; label: string | null; usd: number }>(`select kind, label, sum(usd) as usd from ai_trial where usd > 0 and at >= ${from} group by kind, label`),
    all<{ kind: string; n: number }>(`select kind, count(distinct ref) as n from ai_trial where ref is not null and ref != '' and at >= ${from} group by kind`),
    // Vilao's calls only: the flow since 23/12/2026. The hidden sample is written once per essay, the words to rewrite once per round (each ends in a re-grade).
    all<{ label: string; n: number; usd: number }>("select label, count(*) as n, sum(usd) as usd from ai_trial where kind = 'essay' and provider = 'vilao' and label in ('scores', 'sample', 'better', 'polish', 'compare') group by label"),
  ]);
  const part = (l: string) => pro.find((r) => r.label === l) || { label: l, n: 0, usd: 0 };
  const essays = part('sample').n, fixing = ['sample', 'better', 'polish', 'compare'].reduce((a, l) => a + part(l).usd, 0);
  const grading = part('scores').n ? part('scores').usd / part('scores').n : 0;
  const essayAvg = essays ? grading * (1 + part('polish').n / essays) + fixing / essays : 0;
  return json({
    /** One Pro essay from Nộp bài to the last Chấm lại (without its Kiểm tra, which count as Sửa câu): what the calculator uses. */
    essayPro: { uses: essays, avg: essayAvg },
    features: KINDS.map((kind) => {
      const n = uses.find((r) => r.kind === kind)?.n || refs.find((r) => r.kind === kind)?.n || 0, usd = cost.find((r) => r.kind === kind)?.usd || 0;
      return {
        kind, uses: n, usd, avg: n ? usd / n : 0,
        parts: parts.filter((p) => p.kind === kind && p.usd > 0).map((p) => ({ label: p.label || '', usd: p.usd, avg: n ? p.usd / n : 0 })).sort((a, b) => b.usd - a.usd),
      };
    }),
  });
}
