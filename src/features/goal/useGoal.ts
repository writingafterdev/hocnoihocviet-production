'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { useSession } from '@/lib/auth-client';
import { GOAL_BANDS, GOAL_DEFAULT } from './bands';

/**
 * The student's target band, asked once (the Welcome screen) and kept on the server, with a copy in this browser so it is
 * there at once. `band` is null until the student has chosen; `known` says the server has answered.
 */
const KEY = 'hnhv:target';
type State = { band: number | null; known: boolean };
let state: State = { band: null, known: false };
let loading = false;
const subs = new Set<() => void>();
const emit = (s: State) => { state = s; subs.forEach((f) => f()); };

const local = () => { try { const t = Number(localStorage.getItem(KEY)); return GOAL_BANDS.includes(t) ? t : null; } catch { return null; } };
const keep = (band: number) => { try { localStorage.setItem(KEY, String(band)); } catch { /* private window */ } };

function load() {
  if (loading || state.known) return;
  loading = true;
  if (state.band == null) { const b = local(); if (b != null) emit({ band: b, known: false }); }
  fetch('/api/me/goal', { credentials: 'same-origin' })
    .then((r) => (r.ok ? r.json() as Promise<{ band: number | null }> : Promise.reject()))
    .then(async ({ band }) => {
      // Chosen in this browser before it reached the server (or before signing in): send it up instead of asking again.
      const mine = local();
      if (band == null && mine != null) { await saveGoal(mine); return; }
      if (band != null) keep(band);
      emit({ band, known: true });
    })
    .catch(() => { /* offline or signed out: the local copy stands */ })
    .finally(() => { loading = false; });
}

export async function saveGoal(band: number) {
  keep(band);
  emit({ band, known: true });
  await fetch('/api/me/goal', { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ band }) }).catch(() => {});
}

export function useGoal() {
  const { data } = useSession();
  const s = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => state, () => state);
  useEffect(() => { if (data) load(); }, [data]);
  return { band: s.band, target: s.band ?? GOAL_DEFAULT, known: s.known, signedIn: !!data };
}
