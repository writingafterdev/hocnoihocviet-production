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
 * Every app page shares the header menu. The (app) folder only groups the pages: it is not part of the URL.
 * Visitors without a session see the same pages in guest mode (no AI, nothing saved; see features/guest).
 */
export default async function Layout({ children }: { children: React.ReactNode }) {
  const h = await headers();
  // Dev only: the cookie hnhv-guest=1 shows guest mode while signed in, to check it without signing out.
  const guest = !getSessionCookie(h) || (process.env.NODE_ENV !== 'production' && /(?:^|;\s*)hnhv-guest=1/.test(h.get('cookie') || ''));
  return <GuestGate on={guest}><ConsentRecorder /><DeviceTag /><KeyboardWatch />{!guest && <OnboardingGate />}<AppShell>{children}</AppShell>{!guest && <GuideLayer />}</GuestGate>;
}
