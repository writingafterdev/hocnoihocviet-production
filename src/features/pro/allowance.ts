'use client';

import { useSyncExternalStore } from 'react';
import { FREE_LIMIT, UNLIMITED, type AiKind } from '@/lib/ai/config';

/**
 * What is left of each free allowance (/api/ai/usage), for the "còn N lượt" notes and the out-of-uses cards. Null until
 * loaded, and for accounts without limits (Pro, admins), so nothing shows for them.
 */
let left: Partial<Record<AiKind, number>> | null = null;
let asked = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export async function loadAllowance() {
  const r = await fetch('/api/ai/usage', { credentials: 'same-origin' }).catch(() => null);
  const d = r && r.ok ? await r.json().catch(() => null) : null;
  if (!d || !d.left) return;
  left = d.pro || Object.values(d.left as Record<string, number>).some((n) => n >= UNLIMITED / 2) ? null : d.left;
  emit();
}

/** After a counted use: loads the allowance again, for free accounts only (nothing to show otherwise). */
export function refreshAllowance() { if (left) loadAllowance(); }

/** A call came back "limit": that allowance is used up (whatever the last load said). */
export function markOut(kind: string) {
  if (!(kind in FREE_LIMIT)) return;
  left = { ...(left || {}), [kind]: 0 };
  emit();
}

const subscribe = (cb: () => void) => {
  subs.add(cb);
  if (!asked) { asked = true; loadAllowance(); }
  return () => { subs.delete(cb); };
};

/** Uses left of one kind in its period, or null when unknown or unlimited. */
export function useLeft(kind: AiKind): number | null {
  return useSyncExternalStore(subscribe, () => (left && kind in left ? left[kind]! : null), () => null);
}

// Local development has no limits; `__allowance({ essay: 0, chain: 0 })` in the console previews the notes and cards.
if (process.env.NODE_ENV === 'development' && typeof window !== 'undefined') {
  (window as unknown as { __allowance: (l: Partial<Record<AiKind, number>> | null) => void }).__allowance = (l) => { left = l; emit(); };
}
