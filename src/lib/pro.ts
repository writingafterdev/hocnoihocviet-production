'use client';

import { useSyncExternalStore } from 'react';
import { track } from './track';

/**
 * Whether the signed-in account is Pro, from the server (/api/me/pro). The last answer is kept in this browser so the
 * first paint doesn't flicker; it is checked again on each page load.
 */
const KEY = 'hnhv-pro-v2';
let state: boolean | null = null;
let asked = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

const set = (on: boolean) => {
  state = on;
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* private mode */ }
  emit();
};

export async function refreshPro() {
  const r = await fetch('/api/me/pro', { credentials: 'same-origin' }).catch(() => null);
  const d = r && r.ok ? await r.json().catch(() => null) : null;
  if (d) set(!!d.pro);
}

/** The free sample: Pro on with one click (until payments go live). True when it worked. */
export async function takeSample() {
  const r = await fetch('/api/me/pro', { method: 'POST', credentials: 'same-origin' }).catch(() => null);
  if (!r || !r.ok) return false;
  set(true);
  track('pro_sample');
  return true;
}

/** Admin only: back to the free plan (the server refuses anyone else). True when it worked. */
export async function dropPro() {
  const r = await fetch('/api/me/pro', { method: 'DELETE', credentials: 'same-origin' }).catch(() => null);
  if (!r || !r.ok) return false;
  set(false);
  return true;
}

const subscribe = (cb: () => void) => {
  subs.add(cb);
  if (!asked) { asked = true; refreshPro(); }
  return () => { subs.delete(cb); };
};
const read = () => {
  if (state == null) { try { state = localStorage.getItem(KEY) === '1'; } catch { state = false; } }
  return state;
};

/** Whether the visitor is Pro. False on the server and the first paint, then the stored answer, then the server's. */
export const usePro = () => useSyncExternalStore(subscribe, read, () => false);
