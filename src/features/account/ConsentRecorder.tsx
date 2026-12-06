'use client';

import { useEffect } from 'react';
import { useSession } from '@/lib/auth-client';

/** The login page keeps a note that the box was ticked; the first time the student is signed in, send it to the server as proof of consent. */
export function ConsentRecorder() {
  const { data } = useSession();
  useEffect(() => {
    if (!data) return;
    try {
      if (!localStorage.getItem('hnhv-consent')) return;
      fetch('/api/me/consent', { method: 'POST', credentials: 'same-origin' }).then((r) => { if (r.ok) localStorage.removeItem('hnhv-consent'); }, () => {});
    } catch { /* storage blocked: nothing to send */ }
  }, [data]);
  return null;
}
