import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getOrder } from '@/lib/pro/orders';
import { fail, json, readJson } from '@/lib/http';

/** Has this order been paid? The webhook marks it; the pricing page asks until it is. */
export async function POST(request: Request) {
  const r = await readJson<{ order?: number }>(request);
  if (r instanceof Response) return r;
  const code = Number(r.body.order);
  const { env } = await getCloudflareContext({ async: true });
  const o = Number.isFinite(code) ? await getOrder(env.DB, code) : null;
  if (!o || o.userId !== r.user.id) return fail('not_found', 404);
  return json({ status: o.status === 'paid' ? 'paid' : 'pending' });
}
