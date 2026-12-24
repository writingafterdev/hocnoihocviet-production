import type { Viewport } from 'next';
import { getSessionCookie } from 'better-auth/cookies';
import { headers } from 'next/headers';
import { AppShell } from '@/components/shell/AppShell';
import { KeyboardWatch } from '@/components/shell/KeyboardWatch';
import { GuestGate } from '@/features/guest/GuestGate';
import { ConsentRecorder } from '@/features/account/ConsentRecorder';
import { DeviceTag } from '@/features/account/DeviceTag';
import { GuideLayer } from '@/features/guide/GuideLayer';
import { OnboardingGate } from '@/features/onboarding/OnboardingGate';

/**
 * iPhone zooms the page in when a box is tapped and leaves it zoomed, with both edges out of sight. Text of 16px stops that in Safari, but not in an app that shows
 * the page smaller than usual (the Google app, 24/12/2026), so there the page is not to be zoomed by tapping. Safari still lets the student zoom with two fingers.
 * iPhone only: on Android this would also take the two-finger zoom away.
 */
export async function generateViewport(): Promise<Viewport> {
  const iphone = /iPhone|iPod/.test((await headers()).get('user-agent') || '');
  return { width: 'device-width', initialScale: 1, ...(iphone ? { maximumScale: 1, userScalable: false } : {}) };
}

/**
 * Every app page shares the header menu. The (app) folder only groups the pages: it is not part of the URL.
 * Visitors without a session see the same pages in guest mode (no AI, nothing saved; see features/guest).
 */
export default async function Layout({ children }: { children: React.ReactNode }) {
  const h = await headers();
  // Dev only: the cookie hnhv-guest=1 shows guest mode while signed in, to check it without signing out.
  const guest = !getSessionCookie(h) || (process.env.NODE_ENV !== 'production' && /(?:^|;\s*)hnhv-guest=1/.test(h.get('cookie') || ''));
  return <GuestGate on={guest}><ConsentRecorder /><DeviceTag /><KeyboardWatch />{!guest && <OnboardingGate />}<AppShell>{children}</AppShell>{!guest && <GuideLayer />}</GuestGate>;
}
