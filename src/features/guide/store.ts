'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { isGuideId, type GuideId } from '@/core/guide/ids';

/** A guide the screen now open offers. */
export interface Offer {
  id: GuideId;
  /** Whether it may open by itself the first time (false: only from "?"). */
  auto: boolean;
  /** Words that depend on the screen, put in the text where it says {name}. */
  vars?: Record<string, string>;
  /** The carousel: the slide it opens on by itself, and the last button. */
  start?: number;
  last?: string;
  /** How long the screen must have been ready before it opens by itself (an animation that has to finish first). */
  delay?: number;
  since: number;
}

interface State {
  /** The list of guides already shown is loaded. Until then (or if it can't be) nothing opens by itself. */
  known: boolean;
  seen: ReadonlySet<GuideId>;
  offers: readonly Offer[];
  /** Whether "?" has something to show on this screen. */
  help: boolean;
  /** Goes up with every press of "?". */
  asked: number;
}
let state: State = { known: false, seen: new Set(), offers: [], help: false, asked: 0 };
let user = '';
const subs = new Set<() => void>();
const emit = (s: Partial<State>) => { state = { ...state, ...s }; subs.forEach((f) => f()); };
export const guideState = () => state;
export const useGuideState = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => state, () => state);

// Also kept on this device, so a save that failed doesn't bring the guide back.
const key = () => 'hnhv.guides:' + user;
const local = (): GuideId[] => { try { const v = JSON.parse(localStorage.getItem(key()) || '[]'); return Array.isArray(v) ? v.filter(isGuideId) : []; } catch { return []; } };

export function loadGuides(userId: string) {
  if (user === userId) return;
  user = userId;
  emit({ known: false, seen: new Set() });
  fetch('/api/me/guides', { credentials: 'same-origin' })
    .then((r) => (r.ok ? (r.json() as Promise<{ seen: GuideId[] }>) : Promise.reject()))
    .then((d) => { if (user === userId) emit({ known: true, seen: new Set([...d.seen, ...local(), ...state.seen]) }); })
    .catch(() => { /* offline or signed out: no guide opens by itself; the next page load asks again */ });
}

export function markSeen(id: GuideId) {
  if (state.seen.has(id)) return;
  const seen = new Set(state.seen).add(id);
  emit({ seen });
  try { localStorage.setItem(key(), JSON.stringify([...seen])); } catch { /* private window */ }
  fetch('/api/me/guides', { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }), keepalive: true }).catch(() => {});
}

export const setHelp = (help: boolean) => { if (state.help !== help) emit({ help }); };
export const askGuide = () => emit({ asked: state.asked + 1 });

/**
 * Put on a screen: this guide belongs here. While `on`, it opens by itself if the student has never seen it (GuideLayer
 * shows one at a time), and "?" in the header opens it again. Renders nothing.
 */
export function Guide({ id, on = true, auto = true, vars, start, last, delay }: { id: GuideId; on?: boolean } & Partial<Omit<Offer, 'id' | 'since'>>) {
  const words = JSON.stringify(vars || {});
  useEffect(() => {
    if (!on) return;
    const offer: Offer = { id, auto, vars: JSON.parse(words), start, last, delay, since: Date.now() };
    emit({ offers: [...state.offers.filter((o) => o.id !== id), offer] });
    return () => emit({ offers: state.offers.filter((o) => o !== offer) });
  }, [id, on, auto, words, start, last, delay]);
  return null;
}
