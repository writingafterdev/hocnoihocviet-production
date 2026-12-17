'use client';

import Link from 'next/link';
import type { ComponentProps } from 'react';
import { loginClick } from './login-store';

/** A link to sign in: a normal click opens the card over the current page (and brings the student back here), a new-tab click goes to /login. */
export function LoginLink({ next, ...rest }: Omit<ComponentProps<typeof Link>, 'href' | 'onClick'> & { next?: string }) {
  return <Link {...rest} href={'/login' + (next ? '?next=' + encodeURIComponent(next) : '')} onClick={loginClick(next)} />;
}
