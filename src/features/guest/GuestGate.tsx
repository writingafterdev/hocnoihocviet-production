'use client';

import { useEffect, useRef } from 'react';
import { toast } from '@/components/ui/toast';
import { guest, onGuestBlocked, startGuest } from './guest';
import { openLogin } from '@/features/auth/login-store';

/** Turns guest mode on for visitors without a session (decided on the server), and shows the sign-in note when they reach a feature that needs an account. */
export function GuestGate({ on, children }: { on: boolean; children: React.ReactNode }) {
  // Before the pages mount, so their first calls are already answered in the browser.
  if (on && typeof window !== 'undefined') startGuest();
  const last = useRef(0);
  useEffect(() => {
    guest.on = on;
    if (!on) return;
    return onGuestBlocked(() => {
      if (Date.now() - last.current < 4000) return;
      last.current = Date.now();
      toast('Phần này cần tài khoản nè', { description: 'Đăng nhập để dùng AI và lưu bài của bạn.', action: { label: 'Đăng nhập', onClick: () => openLogin(location.pathname) } });
    });
  }, [on]);
  return <>{children}</>;
}
