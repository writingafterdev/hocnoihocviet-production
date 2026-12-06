import { getSessionCookie } from 'better-auth/cookies';
import { headers } from 'next/headers';
import { AppSidebar } from '@/components/shell/AppSidebar';
import { GuestGate } from '@/features/guest/GuestGate';
import { ConsentRecorder } from '@/features/account/ConsentRecorder';
import { GoalOnboarding } from '@/features/goal/GoalOnboarding';

/**
 * Every app page shares the left sidebar. The (app) folder only groups the pages: it is not part of the URL.
 * Visitors without a session see the same pages in guest mode (no AI, nothing saved; see features/guest).
 */
export default async function Layout({ children }: { children: React.ReactNode }) {
  const h = await headers();
  // Dev only: the cookie hnhv-guest=1 shows guest mode while signed in, to check it without signing out.
  const guest = !getSessionCookie(h) || (process.env.NODE_ENV !== 'production' && /(?:^|;\s*)hnhv-guest=1/.test(h.get('cookie') || ''));
  return <GuestGate on={guest}><ConsentRecorder />{!guest && <GoalOnboarding />}<AppSidebar>{children}</AppSidebar></GuestGate>;
}
