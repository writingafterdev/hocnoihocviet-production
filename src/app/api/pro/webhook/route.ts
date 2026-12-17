import { getCloudflareContext } from '@opennextjs/cloudflare';
import { readTransfer, webhookAllowed } from '@/lib/pro/sepay';
import { settleOrder } from '@/lib/pro/orders';
import { fail, json } from '@/lib/http';

/**
 * SePay calls this for every bank transaction on the account. Nothing here is trusted until the webhook key checks out. Only money in whose note
 * carries one of our order numbers is used (the rest is ignored and not stored); a transaction id is counted once, and the order is paid only when
 * at least its amount arrived.
 */
export async function POST(request: Request) {
  if (!(await webhookAllowed(request))) return fail('unauthorized', 401);
  const t = readTransfer(await request.json().catch(() => null));
  if (t) {
    const { env } = await getCloudflareContext({ async: true });
    const fresh = await env.DB.prepare('insert or ignore into pay_tx (id, orderCode, amount, at) values (?, ?, ?, ?)').bind(t.id, t.orderCode, t.amount, Date.now()).run();
    if (fresh.meta.changes) {
      try {
        if (!(await settleOrder(env.DB, t.orderCode, t.amount))) console.warn('sepay_not_settled', t.orderCode, t.amount);
      } catch (e) {
        // Not counted: forget this transaction so SePay's retry can settle it.
        await env.DB.prepare('delete from pay_tx where id = ?').bind(t.id).run().catch(() => null);
        throw e;
      }
    }
  }
  return json({ success: true });
}
