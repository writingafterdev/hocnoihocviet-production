import { getSessionCookie } from 'better-auth/cookies';
import { NextResponse, type NextRequest } from 'next/server';
import { launched } from '@/lib/launch';

/** Open before launch: sign-in (for accounts that already exist), the legal pages, the countdown itself, and the API (which checks the session on every request). */
const OPEN = ['/login', '/privacy', '/terms', '/refund', '/sap-mo', '/api/'];

/**
 * Before launch (lib/launch), anyone without a session sees the countdown in place of the page they asked for. Only
 * accounts that already exist can have a session then, since sign-up is closed until launch (lib/auth). This checks
 * only that a session cookie exists (fast, no database call). After launch it lets everything through.
 */
export function middleware(request: NextRequest) {
  // Dev only: the cookie hnhv-guest=1 shows what a visitor without an account sees (see (app)/layout).
  const asGuest = process.env.NODE_ENV !== 'production' && request.cookies.get('hnhv-guest')?.value === '1';
  if (launched() || (getSessionCookie(request) && !asGuest)) return NextResponse.next();
  const path = request.nextUrl.pathname;
  if (OPEN.some((p) => path === p || path.startsWith(p.endsWith('/') ? p : p + '/'))) return NextResponse.next();
  return NextResponse.rewrite(new URL('/sap-mo', request.url));
}

export const config = {
  // Not for Next's files or anything with a file extension (illustrations, fonts, icons).
  matcher: ['/((?!_next/|.*\\.[a-zA-Z0-9]+$).*)'],
};
