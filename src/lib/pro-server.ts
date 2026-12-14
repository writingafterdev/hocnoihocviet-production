import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getSessionCookie } from 'better-auth/cookies';
import { headers } from 'next/headers';
import { proOf } from './db/pro';

/**
 * For server pages: whether the visitor is Pro (admins too need Pro, so they see what students see). Looks the session token up in D1 directly instead of
 * building Better Auth, which is costly in CPU; the token is long and random, so finding it is proof enough.
 */
export async function visitorIsPro() {
  const h = await headers();
  const raw = getSessionCookie(h);
  if (!raw) return false;
  const token = decodeURIComponent(raw).split('.')[0];
  try {
    const { env } = await getCloudflareContext({ async: true });
    const s = await env.DB.prepare('select userId from session where token = ? and expiresAt > ?')
      .bind(token, new Date().toISOString()).first<{ userId: string }>();
    return !!s && !!(await proOf(env.DB, s.userId));
  } catch { return false; }
}

/** For the Tài liệu pages: Pro, or a student who finished Chép mẫu in the challenge (the same people who can download the PDF). */
export async function visitorCanReadDocs() {
  const h = await headers();
  const raw = getSessionCookie(h);
  if (!raw) return false;
  const token = decodeURIComponent(raw).split('.')[0];
  try {
    const { env } = await getCloudflareContext({ async: true });
    const s = await env.DB.prepare('select userId from session where token = ? and expiresAt > ?')
      .bind(token, new Date().toISOString()).first<{ userId: string }>();
    if (!s) return false;
    if (await proOf(env.DB, s.userId)) return true;
    const run = await env.DB.prepare('select "copyDoneAt" from "challenge_run" where "userId" = ?').bind(s.userId).first<{ copyDoneAt: number | null }>();
    return !!run?.copyDoneAt;
  } catch { return false; }
}
