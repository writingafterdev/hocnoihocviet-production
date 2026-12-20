import { getCloudflareContext } from '@opennextjs/cloudflare';
import { ACCOUNT, BANK, BANK_NAME, configured, HOLDER, orderContent, qrUrl } from '@/lib/pro/sepay';
import { createOrder, PLANS, proOf, type PlanId } from '@/lib/pro/orders';
import { fail, json, readJson } from '@/lib/http';

/** Starts a payment: makes an order and returns what the student needs to pay it (the QR and the bank details, with the note that finds the order). */
export async function POST(request: Request) {
  const r = await readJson<{ plan?: string }>(request);
  if (r instanceof Response) return r;
  const plan = r.body.plan as PlanId;
  if (!(plan in PLANS)) return fail('invalid', 400);
  if (!(await configured())) return fail('unavailable', 503);
  const { env } = await getCloudflareContext({ async: true });
  const have = await proOf(env.DB, r.user.id);
  if (have && have.until == null) return fail('already', 409); // Pro with no end: nothing to buy
  const orderCode = await createOrder(env.DB, r.user.id, plan);
  const amount = PLANS[plan].amount, content = orderContent(orderCode);
  return json({ order: orderCode, qr: qrUrl(amount, content), bank: { name: BANK_NAME, holder: HOLDER, number: ACCOUNT, content, amount } });
}
