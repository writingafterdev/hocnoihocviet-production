import { getCloudflareContext } from '@opennextjs/cloudflare';

/**
 * SePay (bank transfers into the business account, told to us by webhook). The student scans a QR that carries the amount and an order note
 * ("HNHV" + the order number); when the money lands SePay calls /api/pro/webhook, which finds the order by that note. The webhook key is a
 * Cloudflare secret (SEPAY_WEBHOOK_KEY), never in code: SePay sends it as `Authorization: Apikey <key>`.
 */
/** The bank code the QR service wants, and the name shown to the student. (20/12/2026: moved from BIDV to MB Bank, an account in the owner's name, until BIDV is sorted out.) */
export const BANK = 'MBBank';
export const BANK_NAME = 'MB Bank';
/** The account the QR pays into, and the name the bank shows for it. */
export const ACCOUNT = '0978764811';
export const HOLDER = 'DAO DUC ANH';
const PREFIX = 'HNHV';

/** The note the student's transfer carries (letters and digits only, so no bank changes it). */
export const orderContent = (orderCode: number) => PREFIX + orderCode;

/** The QR picture for one order (SePay's image service builds the VietQR from these values). */
export const qrUrl = (amount: number, content: string) =>
  `https://qr.sepay.vn/img?acc=${ACCOUNT}&bank=${BANK}&amount=${amount}&des=${encodeURIComponent(content)}&template=compact`;

const same = (a: string, b: string) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

/** Whether this call carries our webhook key. False when the key is not set (so nothing is trusted). */
export async function webhookAllowed(request: Request) {
  const { env } = await getCloudflareContext({ async: true });
  const key = env.SEPAY_WEBHOOK_KEY;
  const got = (request.headers.get('authorization') || '').replace(/^apikey\s+/i, '').trim();
  return !!key && !!got && same(got, key);
}

/** Whether payments can be taken (the webhook key is set). */
export async function configured() {
  const { env } = await getCloudflareContext({ async: true });
  return !!env.SEPAY_WEBHOOK_KEY;
}

/** What a SePay webhook body says: money in, with the order number found in the note, or null when it is something else. */
export function readTransfer(body: unknown) {
  const b = body as { id?: unknown; transferType?: unknown; transferAmount?: unknown; content?: unknown; code?: unknown } | null;
  if (!b || b.transferType !== 'in') return null;
  const id = Number(b.id), amount = Number(b.transferAmount);
  const m = new RegExp(PREFIX + '\\s*(\\d{9})', 'i').exec(`${typeof b.content === 'string' ? b.content : ''} ${typeof b.code === 'string' ? b.code : ''}`);
  if (!Number.isFinite(id) || !Number.isFinite(amount) || !m) return null;
  return { id, amount, orderCode: Number(m[1]) };
}
