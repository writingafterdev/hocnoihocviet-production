'use client';

import { useCallback, useEffect, useState } from 'react';
import type { SavedError } from '@/lib/db/errors';

export type { SavedError };

export interface SaveRow { id: string; kind: string; n: number; bad: string; good: string }

/** The student's Thư viện lỗi: what is saved, and a way to save rows from "Lần sau" or take them out again. */
export function useErrorLibrary() {
  const [items, setItems] = useState<SavedError[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    fetch('/api/me/errors', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { items?: SavedError[] } | null) => { if (live) setItems(d?.items ?? []); }, () => { if (live) setItems([]); });
    return () => { live = false; };
  }, []);

  const call = useCallback(async (method: 'POST' | 'DELETE', body: unknown) => {
    setFailed(false);
    const r = await fetch('/api/me/errors', { method, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    if (!r || !r.ok) { setFailed(true); return false; }
    return true;
  }, []);

  const save = useCallback(async (rows: SaveRow[], crit: string) => {
    if (!rows.length || !(await call('POST', { items: rows }))) return;
    const at = Date.now();
    setItems((cur) => [...rows.map((r) => ({ ...r, crit, at })), ...(cur || []).filter((x) => !rows.some((r) => r.id === x.id))]);
  }, [call]);

  const remove = useCallback(async (ids: string[]) => {
    if (!ids.length || !(await call('DELETE', { ids }))) return;
    setItems((cur) => (cur || []).filter((x) => !ids.includes(x.id)));
  }, [call]);

  return { items, failed, save, remove };
}
