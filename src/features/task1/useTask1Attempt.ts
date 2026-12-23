import { useEffect, useRef, useState } from 'react';
import { findTask1Prompt } from '@/content/task1';
import { SignedOutError } from '../attempts/store';
import { dropUnsaved, keepUnsaved, takeUnsaved } from '../attempts/unsaved';
import { guest } from '../guest/guest';
import { normalizeTask1, task1Store, type Task1Attempt } from './store';

export type Status = 'loading' | 'ready' | 'missing' | 'error';
const SAVE_DELAY = 1500;
const contentKey = (a: Task1Attempt) => JSON.stringify([a.step, a.choose, a.mode, a.essay.drafts, a.essay.guided, a.essay.notes, a.review, a.fix, a.prevScores]);

/** One Task 1 attempt: loaded, then saved 1.5 s after each change, and flushed when the page is hidden or left. */
export function useTask1Attempt(attemptId: string, toLogin: () => void) {
  const [a, setA] = useState<Task1Attempt | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [save, setSave] = useState<'saved' | 'saving' | 'failed'>('saved');

  const savedKey = useRef<string | null>(null);
  /** The last version sent: the server may hold it even when its answer never came. */
  const sentKey = useRef<string | null>(null);
  const latest = useRef<Task1Attempt | null>(null);
  latest.current = a;

  useEffect(() => {
    let alive = true;
    task1Store.get(attemptId).then(
      (x) => { if (!alive) return; savedKey.current = x ? contentKey(x) : null; setA(x && normalizeTask1((!guest.on && takeUnsaved<Task1Attempt>(x.id, contentKey(x))) || x)); setStatus(x && findTask1Prompt(x.promptId) ? 'ready' : 'missing'); },
      (e) => { if (!alive) return; if (e instanceof SignedOutError) toLogin(); else setStatus('error'); },
    );
    return () => { alive = false; };
  }, [attemptId]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Kept in this browser until the server has it (see attempts/unsaved). */
  const keep = (x: Task1Attempt) => { if (!guest.on && contentKey(x) !== savedKey.current) keepUnsaved(x, [savedKey.current, sentKey.current]); };
  const saved = (key: string) => { savedKey.current = key; if (!guest.on && latest.current && contentKey(latest.current) === key) dropUnsaved(latest.current.id); };
  const persist = (x: Task1Attempt) => {
    const key = contentKey(x); setSave('saving'); sentKey.current = key;
    task1Store.save(x).then(() => { saved(key); if (latest.current && contentKey(latest.current) === key) setSave('saved'); }, (e) => { keep(latest.current || x); if (e instanceof SignedOutError) toLogin(); else setSave('failed'); });
  };
  const key = a ? contentKey(a) : null;
  useEffect(() => { if (!a || key === savedKey.current) return; const t = setTimeout(() => persist(latest.current!), SAVE_DELAY); return () => clearTimeout(t); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // Only when something is unsaved: the page can be hidden and shown many times without a change.
    const flush = () => { const x = latest.current; if (!x || contentKey(x) === savedKey.current) return; const k = contentKey(x); keep(x); sentKey.current = k; task1Store.save(x).then(() => saved(k), () => {}); };
    const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('pagehide', flush); document.addEventListener('visibilitychange', onHide);
    return () => { flush(); window.removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', onHide); };
  }, []);

  /** Changed since the last save (the header says "Đang lưu…"). */
  const unsaved = !!a && contentKey(a) !== savedKey.current;
  return { a, setA, status, save, unsaved, persist };
}
