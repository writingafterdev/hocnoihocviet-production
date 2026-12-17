import { getCloudflareContext } from '@opennextjs/cloudflare';
import { isPaidPro, proOf } from '@/lib/pro/orders';

/** Whether this account may use macro B and C: it bought the macro document (its email is in the admin's buyer list) or its Pro was paid for (a gifted Pro does not count). */
export async function isBuyerUser(userId: string): Promise<boolean> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    if (isPaidPro(await proOf(env.DB, userId))) return true;
    const u = await env.DB.prepare('select email from "user" where id = ?').bind(userId).first<{ email: string }>();
    return !!u && !!(await env.DB.prepare('select 1 x from buyer where email = ?').bind(u.email.toLowerCase()).first());
  } catch { return false; }
}
