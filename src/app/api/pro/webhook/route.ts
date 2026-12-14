import { getCloudflareContext } from '@opennextjs/cloudflare';
import { verifyWebhook } from '@/lib/payos';
import { settleOrder } from '@/lib/db/pro';
import { fail, json } from '@/lib/http';

/** PayOS calls this when money arrives. Nothing here is trusted until the signature checks out. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const w = await verifyWebhook(body);
  if (!w) return fail('bad_signature', 401);
  if (w.ok && Number.isFinite(w.orderCode)) {
    const { env } = await getCloudflareContext({ async: true });
    await settleOrder(env.DB, w.orderCode, w.amount);
  }
  return json({ success: true });
}
