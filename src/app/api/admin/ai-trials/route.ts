import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getAdmin, notFound } from '@/lib/admin';
import { ensureTrialTable } from '@/lib/ai/providers/cost';
import { json } from '@/lib/http';

interface Row { model: string; kind: string; n: number; ok: number; avgMs: number; maxMs: number; usd: number; avgIn: number; avgOut: number; last: number }

/** Admin "So sánh model": per model and kind of work, how many calls, how many answered, time, cost and tokens (from ai_trial). */
export async function GET(request: Request) {
  if (!(await getAdmin(request))) return notFound();
  const { env } = await getCloudflareContext({ async: true });
  const url = new URL(request.url);
  try {
    await ensureTrialTable(env.DB);
    // Per email: who used which model, how often, how long it took and what it cost. `scope=challenge` keeps only people in Thử thách; `user` is one person's latest calls.
    const one = url.searchParams.get('user');
    if (one) return json({ calls: (await env.DB.prepare('select at, kind, label, model, ms, ok, usd, output from ai_trial where userId = ? order by id desc limit 30').bind(one).all()).results });
    if (url.searchParams.get('by') === 'email') {
      // `days`: only the last N days (Vietnam calendar days); biggest spenders first.
      const d = Math.min(90, Math.max(0, Number(url.searchParams.get('days')) || 0));
      const since = d ? Date.parse(new Date(Date.now() + 7 * 3600_000 - (d - 1) * 86_400_000).toISOString().slice(0, 10) + 'T00:00:00+07:00') : 0;
      const only = 'where t.at >= ' + since + (url.searchParams.get('scope') === 'challenge' ? ' and t.userId in (select "userId" from "challenge_run")' : '');
      const people = (await env.DB.prepare(`select t.userId as id, u."email" as email, u."name" as name, count(*) as n, sum(t.ok) as ok, sum(t.usd) as usd, avg(t.ms) as avgMs, max(t.at) as last from ai_trial t join "user" u on u."id" = t.userId ${only} group by t.userId order by usd desc, last desc limit 200`).all()).results;
      const models = (await env.DB.prepare(`select t.userId as id, t.model as model, count(*) as n, sum(t.usd) as usd from ai_trial t ${only} group by t.userId, t.model`).all()).results;
      return json({ people, models });
    }
    const rows = (await env.DB.prepare('select model, kind, count(*) as n, sum(ok) as ok, avg(ms) as avgMs, max(ms) as maxMs, sum(usd) as usd, avg(input) as avgIn, avg(output) as avgOut, max(at) as last from ai_trial group by model, kind order by model, kind').all<Row>()).results;
    const recent = (await env.DB.prepare('select at, kind, label, ref, model, ms, ok, status, usd, output from ai_trial order by id desc limit 40').all()).results;
    return json({ rows, recent });
  } catch { return json({ rows: [], recent: [] }); }
}
