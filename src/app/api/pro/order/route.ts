import { getCloudflareContext } from '@opennextjs/cloudflare';
import { paymentInfo } from '@/lib/payos';
import { getOrder, settleOrder } from '@/lib/db/pro';
import { fail, json, readJson } from '@/lib/http';

/** After the student comes back from the bank: has this order been paid? Asks PayOS itself if the webhook has not arrived yet. */
export async function POST(request: Request) {
  const r = await readJson<{ order?: number }>(request);
  if (r instanceof Response) return r;
  const code = Number(r.body.order);
  const { env } = await getCloudflareContext({ async: true });
  const o = Number.isFinite(code) ? await getOrder(env.DB, code) : null;
  if (!o || o.userId !== r.user.id) return fail('not_found', 404);
  if (o.status !== 'paid') {
    const info = await paymentInfo(code);
    if (info && info.status === 'PAID') await settleOrder(env.DB, code, info.amountPaid || info.amount);
  }
  const now = await getOrder(env.DB, code);
  return json({ status: now?.status === 'paid' ? 'paid' : 'pending' });
}
