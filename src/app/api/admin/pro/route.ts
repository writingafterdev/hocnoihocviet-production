import { getCloudflareContext } from '@opennextjs/cloudflare';
import { fail, json, readJson } from '@/lib/http';
import { revokePro } from '@/lib/pro/orders';

const DAY = 86_400_000;

/**
 * Admin: `{ userId, action: 'grant' }` gives 30 days of Pro (source 'sample', so it is not counted as revenue; a Pro that
 * already runs longer is kept); `{ userId, action: 'revoke' }` takes it away. Answers with the account's new Pro end.
 */
export async function POST(request: Request) {
  const r = await readJson<{ userId?: string; action?: string }>(request, { admin: true, maxBytes: 2_000 });
  if (r instanceof Response) return r;
  const userId = String(r.body.userId || '').slice(0, 80);
  if (!userId || (r.body.action !== 'grant' && r.body.action !== 'revoke')) return fail('invalid', 400);
  const { env } = await getCloudflareContext({ async: true });
  const known = await env.DB.prepare('select 1 as ok from "user" where id = ?').bind(userId).first();
  if (!known) return fail('not_found', 404);
  if (r.body.action === 'revoke') { await revokePro(env.DB, userId); return json({ ok: true, proUntil: null }); }
  const now = Date.now(), until = now + 30 * DAY;
  await env.DB.prepare("insert into pro (userId, since, until, source) values (?1, ?2, ?3, 'sample') on conflict (userId) do update set until = case when until is null then null else max(until, ?3) end").bind(userId, now, until).run();
  return json({ ok: true, proUntil: until });
}
