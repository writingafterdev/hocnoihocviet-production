'use client';

import { useEffect, useState } from 'react';

/** An essay opened from Lịch sử → Bài đã viết remembers it, so the top menu keeps "Lịch sử" lit and the back link goes to the history, not the prompt library. Kept per tab. */
const key = (id: string) => 'hnhv-from-history:' + id;
export const markFromHistory = (id: string) => { try { sessionStorage.setItem(key(id), '1'); } catch { /* private mode: falls back to the library */ } };
/** Opened any other way (the library, the home page): the history is no longer where they came from. */
export const clearFromHistory = (id: string) => { try { sessionStorage.removeItem(key(id)); } catch { /* ignore */ } };
const read = (id: string | null) => { if (!id) return false; try { return sessionStorage.getItem(key(id)) === '1'; } catch { return false; } };

/** Whether this attempt was opened from the history (read after mount, so the server and first paint agree). */
export function useFromHistory(id: string | null | undefined): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => { setOn(read(id ?? null)); }, [id]);
  return on;
}

/** The attempt id in /write/<id>/… or /task1/<id>, else null. */
export const attemptIdOf = (path: string) => /^\/(?:write|task1)\/([^/]+)/.exec(path)?.[1] ?? null;
