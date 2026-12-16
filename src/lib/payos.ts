import { getCloudflareContext } from '@opennextjs/cloudflare';

/** PayOS (VietQR payments): payment links, the payment check and webhook signatures. Keys are Cloudflare secrets, never in code. */
const BASE = 'https://api-merchant.payos.vn';

async function keys() {
  const { env } = await getCloudflareContext({ async: true });
  if (!env.PAYOS_CLIENT_ID || !env.PAYOS_API_KEY || !env.PAYOS_CHECKSUM_KEY) return null;
  return { id: env.PAYOS_CLIENT_ID, api: env.PAYOS_API_KEY, sum: env.PAYOS_CHECKSUM_KEY };
}

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
async function hmac(key: string, text: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(text)));
}
const same = (a: string, b: string) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

/** A payment link for one order: the checkout page to send the student to, or null when PayOS refused or is not set up. */
export async function createLink(o: { orderCode: number; amount: number; description: string; returnUrl: string; cancelUrl: string }) {
  const k = await keys();
  if (!k) return null;
  const signature = await hmac(k.sum, `amount=${o.amount}&cancelUrl=${o.cancelUrl}&description=${o.description}&orderCode=${o.orderCode}&returnUrl=${o.returnUrl}`);
  const r = await fetch(BASE + '/v2/payment-requests', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-client-id': k.id, 'x-api-key': k.api },
    body: JSON.stringify({ ...o, signature }),
  }).catch(() => null);
  const raw = r ? await r.json().catch(() => null) as { code?: string; desc?: string; data?: { checkoutUrl?: string; paymentLinkId?: string; bin?: string; accountNumber?: string; accountName?: string; description?: string } } | null : null;
  const d = r && r.ok ? raw : null;
  // Why PayOS said no (its status, code and its own words; no keys), so a failed payment can be traced.
  if (!(d?.code === '00' && d.data?.checkoutUrl)) console.warn('payos_link_failed', r ? r.status : 'network', raw?.code, raw?.desc);
  return d?.code === '00' && d.data?.checkoutUrl ? { checkoutUrl: d.data.checkoutUrl, paymentLinkId: d.data.paymentLinkId || '', bin: d.data.bin || '', accountNumber: d.data.accountNumber || '', accountName: d.data.accountName || '', description: d.data.description || o.description } : null;
}

/** What PayOS says about an order now (status PAID, PENDING, CANCELLED…), or null when it can't be asked. */
export async function paymentInfo(orderCode: number) {
  const k = await keys();
  if (!k) return null;
  const r = await fetch(`${BASE}/v2/payment-requests/${orderCode}`, { headers: { 'x-client-id': k.id, 'x-api-key': k.api } }).catch(() => null);
  const d = r && r.ok ? await r.json().catch(() => null) as { code?: string; data?: { status?: string; amount?: number; amountPaid?: number } } | null : null;
  return d?.code === '00' && d.data ? { status: String(d.data.status || ''), amount: Number(d.data.amount) || 0, amountPaid: Number(d.data.amountPaid) || 0 } : null;
}

/** A webhook body from PayOS, when its signature checks out with our checksum key; otherwise null. */
export async function verifyWebhook(body: unknown) {
  const k = await keys();
  const b = body as { data?: Record<string, unknown>; signature?: unknown; code?: unknown; success?: unknown } | null;
  if (!k || !b || typeof b.signature !== 'string' || !b.data || typeof b.data !== 'object') return null;
  const text = Object.keys(b.data).sort().map((key) => {
    const v = b.data![key];
    return `${key}=${v == null || v === 'null' || v === 'undefined' ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)}`;
  }).join('&');
  if (!same(await hmac(k.sum, text), b.signature)) return null;
  return { ok: b.code === '00' && b.success === true && b.data.code === '00', orderCode: Number(b.data.orderCode), amount: Number(b.data.amount) };
}
