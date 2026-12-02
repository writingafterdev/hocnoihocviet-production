import { useEffect, useRef, useState } from 'react';
import { findTask1Prompt } from '@/content/task1';
import { SignedOutError } from '../attempts/store';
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
  const latest = useRef<Task1Attempt | null>(null);
  latest.current = a;

  useEffect(() => {
    let alive = true;
    task1Store.get(attemptId).then(
      (x) => { if (!alive) return; savedKey.current = x ? contentKey(x) : null; setA(x && normalizeTask1(x)); setStatus(x && findTask1Prompt(x.promptId) ? 'ready' : 'missing'); },
      (e) => { if (!alive) return; if (e instanceof SignedOutError) toLogin(); else setStatus('error'); },
    );
    return () => { alive = false; };
  }, [attemptId]); // eslint-disable-line react-hooks/exhaustive-deps

  const persist = (x: Task1Attempt) => {
    const key = contentKey(x); setSave('saving');
    task1Store.save(x).then(() => { savedKey.current = key; if (latest.current && contentKey(latest.current) === key) setSave('saved'); }, (e) => { if (e instanceof SignedOutError) toLogin(); else setSave('failed'); });
  };
  const key = a ? contentKey(a) : null;
  useEffect(() => { if (!a || key === savedKey.current) return; const t = setTimeout(() => persist(latest.current!), SAVE_DELAY); return () => clearTimeout(t); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // Only when something is unsaved: the page can be hidden and shown many times without a change.
    const flush = () => { const x = latest.current; if (x && contentKey(x) !== savedKey.current) task1Store.save(x).then(() => { savedKey.current = contentKey(x); }, () => {}); };
    const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('pagehide', flush); document.addEventListener('visibilitychange', onHide);
    return () => { flush(); window.removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', onHide); };
  }, []);

  /** Changed since the last save (the header says "Đang lưu…"). */
  const unsaved = !!a && contentKey(a) !== savedKey.current;
  return { a, setA, status, save, unsaved, persist };
}
