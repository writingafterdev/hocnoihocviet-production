'use client';

import { useEffect } from 'react';
import { track } from '@/lib/track';

/** Reports uncaught errors in the page (name of the error and the page it happened on, nothing the student typed) so broken screens show up. */
export function Analytics() {
  useEffect(() => {
    let sent = 0;
    const report = (kind: string, msg: unknown) => {
      if (sent++ >= 5) return;
      track('js_error', { kind, message: String(msg || '').slice(0, 60), page: location.pathname.slice(0, 60) });
    };
    const onError = (e: ErrorEvent) => report('error', e.message);
    const onReject = (e: PromiseRejectionEvent) => report('promise', (e.reason && e.reason.message) || e.reason);
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onReject);
    return () => { window.removeEventListener('error', onError); window.removeEventListener('unhandledrejection', onReject); };
  }, []);
  return null;
}
