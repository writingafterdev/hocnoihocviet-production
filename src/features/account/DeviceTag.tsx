'use client';

import { useEffect } from 'react';

const KEY = 'hnhv_dev';

/**
 * Gives this browser a random id (cookie hnhv_dev, kept in localStorage too so clearing one brings it back from the
 * other). The free daily AI allowance is shared by every account used on one browser; the id says nothing else.
 */
export function DeviceTag() {
  useEffect(() => {
    try {
      const fromCookie = /(?:^|;\s*)hnhv_dev=([a-z0-9-]{16,64})/i.exec(document.cookie)?.[1];
      const id = fromCookie || localStorage.getItem(KEY) || crypto.randomUUID();
      localStorage.setItem(KEY, id);
      if (fromCookie !== id) document.cookie = `${KEY}=${id}; Max-Age=${2 * 365 * 86400}; Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
    } catch { /* private mode: no id, so only the account's own allowance applies */ }
  }, []);
  return null;
}
