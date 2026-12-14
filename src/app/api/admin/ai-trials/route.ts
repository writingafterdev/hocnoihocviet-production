import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getAdmin, notFound } from '@/lib/admin';
import { ensureTrialTable } from '@/lib/ai/providers/cost';
import { json } from '@/lib/http';

interface Row { model: string; kind: string; n: number; ok: number; avgMs: number; maxMs: number; usd: number; avgIn: number; avgOut: number; last: number }

/** Admin "So sánh model": per model and kind of work, how many calls, how many answered, time, cost and tokens (from ai_trial). */
export async function GET(request: Request) {
  if (!(await getAdmin(request))) return notFound();
  const { env } = await getCloudflareContext({ async: true });
  try {
    await ensureTrialTable(env.DB);
    const rows = (await env.DB.prepare('select model, kind, count(*) as n, sum(ok) as ok, avg(ms) as avgMs, max(ms) as maxMs, sum(usd) as usd, avg(input) as avgIn, avg(output) as avgOut, max(at) as last from ai_trial group by model, kind order by model, kind').all<Row>()).results;
    const recent = (await env.DB.prepare('select at, kind, label, ref, model, ms, ok, status, usd, output from ai_trial order by id desc limit 40').all()).results;
    return json({ rows, recent });
  } catch { return json({ rows: [], recent: [] }); }
}
