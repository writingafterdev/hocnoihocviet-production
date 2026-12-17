/**
 * Task 1 attempts: one student's work on one chart prompt — the choices in ① Tổng quan, ② Mục chính and ③ Đi từng mục,
 * the paragraphs in ④ Chia đoạn, and the essay (Viết bài). Saved per signed-in user in D1 through /api/task1/attempts, apart from Task 2 attempts.
 */
import { newId, SignedOutError, type EssayState } from '../attempts/store';
import type { Row } from '@/core/task1/engine';
import { EMPTY_CHOOSE, type ChooseState } from './choose';

/** 'compare' is the old chip-building step (attempts from before 30/11): it opens as 'overview'. */
export type Task1Step = 'overview' | 'main' | 'items' | 'plan' | 'write' | 'compare';

import type { Task1Crit, Task1Comment, Task1Review } from '@/core/task1/types';
export type { Task1Crit, Task1Comment, Task1Review };

export interface Task1Attempt {
  id: string;
  promptId: string;
  createdAt: number;
  updatedAt: number;
  step: Task1Step;
  /** The old flow (before 30/11): findings built from chips and where they went. Read only for attempts written that way. */
  found: { row: Row }[];
  place: Record<number, string>;
  ov: number[];
  order: string[] | null;
  /** The choose flow (content/task1-choose): options picked, Mục chính, Viết thành câu, Chia đoạn. */
  choose?: ChooseState;
  /** Chosen in the start popup: Tự viết goes straight to writing; Viết có hướng dẫn goes ① → ② → ③. Older attempts may hold null (treated as guided). */
  mode: 'guided' | 'free' | null;
  essay: EssayState;
  review: Task1Review | null;
  /** Sửa bài: the paragraphs before the round, each comment's rewrite (key = comment index), the checks and the comments fixed. */
  fix?: { before: string[]; edits: Record<string, string>; checks: Record<string, { solved: boolean; reply: string; ask: string }>; solved: string[] } | null;
  /** The scores before the last re-score, for the ↑ beside a criterion that went up. */
  prevScores?: Task1Review['scores'] | null;
}

export function createTask1Attempt(promptId: string, mode: 'guided' | 'free'): Task1Attempt {
  const now = Date.now();
  return {
    id: newId('t1'), promptId, createdAt: now, updatedAt: now, step: mode === 'free' ? 'write' : 'overview',
    found: [], place: {}, ov: [], order: null, choose: { ...EMPTY_CHOOSE }, mode,
    essay: { bodies: [], drafts: {}, seconds: 0, review: null, ...(mode === 'guided' ? { guided: { plan: null, at: 0, level: 'frame' as const } } : {}) }, review: null,
  };
}

/** Creates and saves a new attempt in the chosen mode; returns where to open it. */
export async function startTask1(promptId: string, mode: 'guided' | 'free') {
  const a = createTask1Attempt(promptId, mode);
  await task1Store.save(a);
  return '/task1/' + a.id;
}

/** Written in the old chip flow and already writing: its paragraphs come from `place`, not from the choose flow. */
export const isLegacyWrite = (a: Task1Attempt) => a.step === 'write' && !a.choose && a.found.length > 0;

/** An attempt as the workspace uses it: a missing mode means guided, a guided attempt always has its guided round, and an
 * attempt left in the old ① or ② starts the choose flow from the beginning (its old findings are kept, unused). */
export function normalizeTask1(a: Task1Attempt): Task1Attempt {
  const mode = a.mode || 'guided';
  const essay = mode === 'guided' && !a.essay.guided ? { ...a.essay, guided: { plan: null, at: 0, level: 'frame' as const } } : a.essay;
  const legacy = isLegacyWrite(a);
  const step: Task1Step = a.step === 'compare' || (!a.choose && a.step === 'plan') ? 'overview' : a.step;
  const choose = a.choose || legacy ? a.choose : { ...EMPTY_CHOOSE };
  return mode === a.mode && essay === a.essay && step === a.step && choose === a.choose ? a : { ...a, mode, essay, step, choose };
}


async function call<T>(url: string, init?: RequestInit): Promise<T | null> {
  const res = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin' });
  if (res.status === 401) throw new SignedOutError();
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('save_failed_' + res.status);
  return (await res.json()) as T;
}

export const task1Store = {
  async get(id: string) {
    const r = await call<{ attempt: Task1Attempt }>('/api/task1/attempts/' + encodeURIComponent(id));
    return r ? r.attempt : null;
  },
  async save(a: Task1Attempt) {
    const body = JSON.stringify(a);
    const r = await call<{ ok: true }>('/api/task1/attempts/' + encodeURIComponent(a.id), { method: 'PUT', body, keepalive: body.length < 60000 });
    if (!r) throw new Error('save_failed_404');
  },
  async list(promptId?: string) {
    const r = await call<{ attempts: Task1Attempt[] }>('/api/task1/attempts' + (promptId ? '?promptId=' + encodeURIComponent(promptId) : ''));
    return r ? r.attempts : [];
  },
  /** True when Task 1 is open to this user (admins, while it is being built). */
  async access() {
    try { const r = await fetch('/api/task1/access', { credentials: 'same-origin' }); return r.ok; } catch { return false; }
  },
};
