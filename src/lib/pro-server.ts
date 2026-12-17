import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getSessionCookie } from 'better-auth/cookies';
import { headers } from 'next/headers';
import { isPaidPro, proOf } from './db/pro';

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

/**
 * For the Tài liệu pages: whether the visitor may read the macros B and C (A is free for everyone). People who bought the macro
 * document (their email is in the `buyer` table, which the admin fills in) and people whose Pro was paid for; a Pro given as a gift does not.
 */
export async function visitorCanReadDocs() {
  const h = await headers();
  const raw = getSessionCookie(h);
  if (!raw) return false;
  const token = decodeURIComponent(raw).split('.')[0];
  try {
    const { env } = await getCloudflareContext({ async: true });
    const s = await env.DB.prepare('select s.userId, u.email from session s join "user" u on u.id = s.userId where s.token = ? and s.expiresAt > ?')
      .bind(token, new Date().toISOString()).first<{ userId: string; email: string }>();
    if (!s) return false;
    if (isPaidPro(await proOf(env.DB, s.userId))) return true;
    return !!(await env.DB.prepare('select 1 x from buyer where email = ?').bind((s.email || '').toLowerCase()).first().catch(() => null));
  } catch { return false; }
}

/**
 * Whether the visitor has Thử thách (the admin, or someone on the buyer list), which is the app's default page for them (/home sends them on).
 * The same people as lib/challenge-access, checked from the session cookie like the checks above. When the challenge opens to everyone this is where that goes.
 */
export async function visitorHasChallenge() {
  const h = await headers();
  const raw = getSessionCookie(h);
  if (!raw) return false;
  const token = decodeURIComponent(raw).split('.')[0];
  try {
    const { env } = await getCloudflareContext({ async: true });
    const s = await env.DB.prepare('select u.email from session s join "user" u on u.id = s.userId where s.token = ? and s.expiresAt > ?')
      .bind(token, new Date().toISOString()).first<{ email: string }>();
    const email = (s?.email || '').toLowerCase();
    if (!email) return false;
    if ((env.ADMIN_EMAILS || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean).includes(email)) return true;
    return !!(await env.DB.prepare('select 1 x from buyer where email = ?').bind(email).first().catch(() => null));
  } catch { return false; }
}
