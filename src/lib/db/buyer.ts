import { getCloudflareContext } from '@opennextjs/cloudflare';

/** Whether this account bought the macro document (its email is in the admin's buyer list). */
export async function isBuyerUser(userId: string): Promise<boolean> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    const u = await env.DB.prepare('select email from "user" where id = ?').bind(userId).first<{ email: string }>();
    return !!u && !!(await env.DB.prepare('select 1 x from buyer where email = ?').bind(u.email.toLowerCase()).first());
  } catch { return false; }
}
