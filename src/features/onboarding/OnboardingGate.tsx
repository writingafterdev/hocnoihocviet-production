'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Tour } from './Tour';
import { useOnboarding } from './useOnboarding';

/** Off for now (21/12/2026): a new account goes straight to the challenge, with no questions and no tour. Set to true to bring them back. */
const ON = false;

/** In the app for a signed-in student: a new account goes to /welcome first; once the questions are done, the home page gets the tour. */
export function OnboardingGate() {
  const { known, needs, tour, signedIn } = useOnboarding();
  const path = usePathname();
  const router = useRouter();
  const send = ON && signedIn && known && needs;
  useEffect(() => { if (send) router.replace('/welcome'); }, [send, router]);
  // White while the redirect happens, so the app does not flash first.
  if (send) return <div className="fixed inset-0 z-[70] bg-white" />;
  return ON && tour && path === '/home' ? <Tour /> : null;
}
