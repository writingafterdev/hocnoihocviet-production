import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getAdmin, notFound } from '@/lib/admin';
import { KINDS } from '@/lib/ai/config';
import { ensureCostTable, ensureTrialTable } from '@/lib/ai/providers/cost';
import { json } from '@/lib/http';

/**
 * Admin "Mỗi lần dùng tốn bao nhiêu": per feature, how many times students used it and what it cost, so the average is per use
 * (one grading = one use, however many AI calls it took). `parts` splits a feature's cost by the call that made it (ai_trial.label).
 * Totals only, never per person.
 */
export async function GET(request: Request) {
  if (!(await getAdmin(request))) return notFound();
  const { env } = await getCloudflareContext({ async: true });
  const DB = env.DB;
  await Promise.all([ensureCostTable(DB), ensureTrialTable(DB)]).catch(() => {});
  const all = async <T>(sql: string) => (await DB.prepare(sql).all<T>().catch(() => ({ results: [] as T[] }))).results;
  const [uses, cost, parts, refs, pro] = await Promise.all([
    all<{ kind: string; n: number }>('select kind, sum(count) as n from ai_usage group by kind'),
    all<{ kind: string; usd: number }>('select kind, sum(usd) as usd from ai_cost group by kind'),
    all<{ kind: string; label: string | null; usd: number }>('select kind, label, sum(usd) as usd from ai_trial where usd > 0 group by kind, label'),
    all<{ kind: string; n: number }>("select kind, count(distinct ref) as n from ai_trial where ref is not null and ref != '' group by kind"),
    all<{ usd: number; n: number }>("select coalesce(sum(usd), 0) as usd, count(distinct case when label = 'scores' then ref end) as n from ai_trial where kind = 'essay' and label in ('scores', 'flow', 'lr', 'gra')"),
  ]);
  return json({
    /** One full Pro grading (all four layers): what the calculator uses for "Bài Task 2 được chấm". */
    essayPro: { uses: pro[0]?.n || 0, usd: pro[0]?.usd || 0, avg: pro[0]?.n ? pro[0].usd / pro[0].n : 0 },
    features: KINDS.map((kind) => {
      const n = uses.find((r) => r.kind === kind)?.n || refs.find((r) => r.kind === kind)?.n || 0, usd = cost.find((r) => r.kind === kind)?.usd || 0;
      return {
        kind, uses: n, usd, avg: n ? usd / n : 0,
        parts: parts.filter((p) => p.kind === kind && p.usd > 0).map((p) => ({ label: p.label || '', usd: p.usd, avg: n ? p.usd / n : 0 })).sort((a, b) => b.usd - a.usd),
      };
    }),
  });
}
