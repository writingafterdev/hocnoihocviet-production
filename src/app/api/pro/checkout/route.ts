import { getCloudflareContext } from '@opennextjs/cloudflare';
import { createLink } from '@/lib/payos';
import { createOrder, PLANS, proOf, type PlanId } from '@/lib/db/pro';
import { fail, json, readJson } from '@/lib/http';

/** Starts a payment: makes an order and a PayOS link for the plan, and returns the checkout page to send the student to. */
export async function POST(request: Request) {
  const r = await readJson<{ plan?: string }>(request);
  if (r instanceof Response) return r;
  const plan = r.body.plan as PlanId;
  if (!(plan in PLANS)) return fail('invalid', 400);
  const { env } = await getCloudflareContext({ async: true });
  const have = await proOf(env.DB, r.user.id);
  if (have && have.until == null) return fail('already', 409); // Pro with no end: nothing to buy
  const orderCode = await createOrder(env.DB, r.user.id, plan);
  const origin = new URL(request.url).origin;
  const link = await createLink({ orderCode, amount: PLANS[plan].amount, description: 'HNHV ' + PLANS[plan].tag, returnUrl: `${origin}/pricing`, cancelUrl: `${origin}/pricing` });
  if (!link) {
    await env.DB.prepare("delete from pro_order where orderCode = ? and status = 'pending'").bind(orderCode).run();
    return fail('unavailable', 503);
  }
  return json({ url: link.checkoutUrl, order: orderCode, bank: { bin: link.bin, number: link.accountNumber, name: link.accountName, content: link.description, amount: PLANS[plan].amount } });
}
