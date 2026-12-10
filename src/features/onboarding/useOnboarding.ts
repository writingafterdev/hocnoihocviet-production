'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { useSession } from '@/lib/auth-client';

/** The student's onboarding, read once from the server: whether to ask the questions (a new account), the answers so far, and whether the tour is still to show. */
type State = { known: boolean; needs: boolean; hard: string[]; tour: boolean };
let state: State = { known: false, needs: false, hard: [], tour: false };
let loading = false;
const subs = new Set<() => void>();
const emit = (s: Partial<State>) => { state = { ...state, ...s }; subs.forEach((f) => f()); };

function load() {
  if (loading || state.known) return;
  loading = true;
  fetch('/api/me/onboarding', { credentials: 'same-origin' })
    .then((r) => (r.ok ? r.json() as Promise<Omit<State, 'known'>> : Promise.reject()))
    .then((d) => emit({ ...d, known: true }))
    .catch(() => { /* signed out or offline: nothing to ask */ })
    .finally(() => { loading = false; });
}

const put = (body: object) => fetch('/api/me/onboarding', { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => {});

export const saveHard = (hard: string[]) => { emit({ hard }); return put({ hard }); };
/** The questions are finished: the tour is next. */
export const finishQuestions = (hard: string[]) => { emit({ needs: false, tour: true, hard }); return put({ hard, done: true }); };
export const finishTour = () => { emit({ tour: false }); return put({ tourDone: true }); };

export function useOnboarding() {
  const { data } = useSession();
  const s = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => state, () => state);
  useEffect(() => { if (data) load(); }, [data]);
  return { ...s, signedIn: !!data };
}
