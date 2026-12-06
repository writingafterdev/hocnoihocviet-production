import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getSessionCookie } from 'better-auth/cookies';
import { headers } from 'next/headers';
import { proOf } from './db/pro';

/**
 * For server pages: whether the visitor is Pro (or an admin). Looks the session token up in D1 directly instead of
 * building Better Auth, which is costly in CPU; the token is long and random, so finding it is proof enough.
 */
export async function visitorIsPro() {
  const h = await headers();
  const raw = getSessionCookie(h);
  if (!raw) return false;
  const token = decodeURIComponent(raw).split('.')[0];
  try {
    const { env } = await getCloudflareContext({ async: true });
    const s = await env.DB.prepare('select s.userId, u.email from session s join "user" u on u.id = s.userId where s.token = ? and s.expiresAt > ?')
      .bind(token, new Date().toISOString()).first<{ userId: string; email: string }>();
    if (!s) return false;
    const admins = (env.ADMIN_EMAILS || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
    return admins.includes(s.email.toLowerCase()) || !!(await proOf(env.DB, s.userId));
  } catch { return false; }
}
