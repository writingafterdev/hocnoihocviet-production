'use client';

import { useSyncExternalStore } from 'react';
import { FREE_LIMIT, UNLIMITED, isGrading, type AiKind } from '@/lib/ai/config';

/**
 * What is left of a free account's allowance (/api/ai/usage): `left` per kind for the out-of-uses cards, and `meters`, the two
 * percentages (shared pool of small jobs, grading) and when each starts again, for the usage ring in the header. Null until
 * loaded, and for accounts without limits (Pro, admins), so nothing shows for them.
 */
export interface Meters {
  pool: { day: number; week: number } | null;
  money: { day: number; week: number } | null;
  resets: { day: number; week: number };
}
let left: Partial<Record<AiKind, number>> | null = null;
let meters: Meters | null = null;
let asked = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export async function loadAllowance() {
  const r = await fetch('/api/ai/usage', { credentials: 'same-origin' }).catch(() => null);
  const d = r && r.ok ? await r.json().catch(() => null) : null;
  if (!d || !d.left) return;
  const free = !(d.pro || Object.values(d.left as Record<string, number>).some((n) => n >= UNLIMITED / 2));
  left = free ? d.left : null;
  // The ring shows for free accounts and for admins (whose limits are off but who still see what students see); never for Pro.
  meters = !d.pro && d.meters && (d.meters.pool || d.meters.money) ? d.meters : null;
  emit();
}

/** After a counted use: loads the allowance again, for free accounts only (nothing to show otherwise). */
export function refreshAllowance() { if (left || meters) loadAllowance(); }

/** A call came back "limit": that allowance is used up (whatever the last load said). */
export function markOut(kind: string) {
  if (!(kind in FREE_LIMIT)) return;
  left = { ...(left || {}), [kind]: 0 };
  if (meters) {
    const w = isGrading(kind) ? 'money' : 'pool';
    if (meters[w]) meters = { ...meters, [w]: { day: 100, week: 100 } };
  }
  emit();
  loadAllowance();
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

/** The usage meters of a free account, or null (unknown, Pro, admin). */
export function useMeters(): Meters | null {
  return useSyncExternalStore(subscribe, () => meters, () => null);
}

// Local development has no limits; `__allowance({ essay: 0, chain: 0 })` previews the notes and cards, and
// `__meters({ pool: { day: 40, week: 20 }, money: { day: 60, week: 60 } })` the usage ring.
if (process.env.NODE_ENV === 'development' && typeof window !== 'undefined') {
  const w = window as unknown as { __allowance: (l: Partial<Record<AiKind, number>> | null) => void; __meters: (m: Partial<Meters> | null) => void };
  w.__allowance = (l) => { left = l; emit(); };
  w.__meters = (m) => {
    const now = Date.now();
    meters = m ? { pool: null, money: null, resets: { day: now + 5 * 3600_000 + 12 * 60_000, week: now + 3 * 86_400_000 }, ...m } : null;
    emit();
  };
}
