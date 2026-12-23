/**
 * Attempts: one student's work on one prompt (chains, stance, essay, feedback).
 * Saved per signed-in user in D1 through /api/attempts; the screens only talk to `AttemptStore`.
 */
import type { Chain } from '@/core/chain/types';
import type { WritingMode, EssayState, Attempt, AttemptStore } from '@/core/attempt/types';
export type { WritingMode, EssayState, Attempt, AttemptStore };
import { newId } from '@/core/ids';
import { saveFetch } from '@/lib/save-fetch';





export { newId };

/** Tự viết attempts have no chains; older attempts were all built on chains, whatever their label. */
export const modeOf = (a: Attempt): WritingMode => (a.mode === 'guided' || a.chains.length ? 'guided' : 'free');

export function createAttempt(promptId: string, chains: Chain[], mode: WritingMode = 'guided'): Attempt {
  const now = Date.now();
  return {
    id: newId(), promptId, mode, createdAt: now, updatedAt: now,
    chains, stance: '', checks: {},
    essay: { bodies: chains.map((c) => c.id), drafts: {}, seconds: 0, review: null },
  };
}

/** Thrown when the session has expired; the caller should send the student to /login. */
export class SignedOutError extends Error {}

async function call<T>(url: string, init?: RequestInit): Promise<T | null> {
  const opts = { ...init, headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin' as const };
  const res = typeof opts.body === 'string' ? await saveFetch(url, { ...opts, body: opts.body }) : await fetch(url, opts);
  if (res.status === 401) throw new SignedOutError();
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('save_failed_' + res.status);
  return (await res.json()) as T;
}

class RemoteAttemptStore implements AttemptStore {
  async get(id: string) {
    const r = await call<{ attempt: Attempt }>('/api/attempts/' + encodeURIComponent(id));
    return r ? r.attempt : null;
  }
  async save(a: Attempt) {
    const body = JSON.stringify(a);
    const r = await call<{ ok: true }>('/api/attempts/' + encodeURIComponent(a.id), { method: 'PUT', body });
    if (!r) throw new Error('save_failed_404');
  }
  async listForPrompt(promptId: string) {
    const r = await call<{ attempts: Attempt[] }>('/api/attempts?promptId=' + encodeURIComponent(promptId));
    return r ? r.attempts : [];
  }
  async list() {
    const r = await call<{ attempts: Attempt[] }>('/api/attempts');
    return r ? r.attempts : [];
  }
}

export const attemptStore = new RemoteAttemptStore();
