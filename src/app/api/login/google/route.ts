import { getAuth } from '@/lib/auth';

/** Only same-site paths are allowed as the post-login destination. */
const safeNext = (n: string | null) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '/home');

/**
 * "Tiếp tục với Google" as a plain page visit (a link), not a background request: the browser is sent straight to Google with the sign-in
 * cookie set here. Some phones and networks drop the background request ("Load failed") while ordinary page loads work fine.
 */
export async function GET(request: Request) {
  const next = safeNext(new URL(request.url).searchParams.get('next'));
  const auth = await getAuth(request);
  try {
    const { headers, response } = await auth.api.signInSocial({
      body: { provider: 'google', callbackURL: next, errorCallbackURL: '/?login=' + encodeURIComponent(next) },
      headers: request.headers,
      returnHeaders: true,
    });
    const to = (response as { url?: string } | null)?.url;
    if (!to) throw new Error('no_url');
    const out = new Headers({ Location: to, 'Cache-Control': 'no-store' });
    for (const c of headers.getSetCookie()) out.append('Set-Cookie', c);
    return new Response(null, { status: 302, headers: out });
  } catch (e) {
    console.error('login_google_failed', e instanceof Error ? e.message : String(e));
    return new Response(null, { status: 302, headers: { Location: '/?login=' + encodeURIComponent(next) + '&error=google', 'Cache-Control': 'no-store' } });
  }
}
