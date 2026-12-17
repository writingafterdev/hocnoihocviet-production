import { useEffect, useRef } from 'react';
import type { Statement } from '@/content/statements';
import { NOTE_STYLE, type useCoach } from '@/features/task2/chain-coach/useCoach';
import { ENDS } from '@/features/task2/chain-coach/ends';
import type { FixTask } from '../task2/essay/FixFlow';
import { saveAttempt, saveParagraph, type DrillErr } from '@/core/drill/attempts';

/**
 * Saving a visit to a statement: the mistakes every Kiểm tra raised on the way, saved with the attempt once its mạch ý
 * passes (✓ in the library), and later the paragraph written from it (`onReviewed`).
 */
export function useDrillSave({ s, landed, coach, clean, steps, markDone }: {
  s: Statement | null; landed: number; coach: ReturnType<typeof useCoach>; clean: boolean; steps: string[]; markDone: (id: string) => void;
}) {
  /** This visit's mistakes: every note a Kiểm tra raised on the way, saved with the attempt once the mạch ý passes. */
  const errs = useRef(new Map<string, DrillErr>());
  /** The attempt saved for this visit (statement + landing), so its paragraph can be added to it later. */
  const attempt = useRef<{ key: string; id: Promise<string | null> } | null>(null);
  useEffect(() => { errs.current = new Map(); }, [s?.id, landed]);
  useEffect(() => {
    if (!coach.result || !coach.fresh || !s) return;
    for (const n of coach.result.placed) {
      const where = n.step < 0 ? ENDS[s.kind].start : 'Bước ' + (n.step + 1);
      errs.current.set(n.type + '|' + n.text, { where, label: NOTE_STYLE[n.type].label, quote: n.step < 0 ? s.start : steps[n.step] || '', fix: n.fix || '' });
    }
  }, [coach.result]); // eslint-disable-line react-hooks/exhaustive-deps
  // Its mạch ý passed Kiểm tra (no notes, or every note fixed): saved as an attempt (✓ in the library), once per visit.
  useEffect(() => {
    if (!clean || !s) return;
    const key = s.id + ':' + landed;
    if (attempt.current?.key === key) return;
    const id = s.id;
    markDone(id);
    attempt.current = { key, id: saveAttempt(id, steps.map((x) => x.trim()).filter(Boolean), [...errs.current.values()]) };
  }, [clean, s?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  /** The paragraph's first review: its text and comments go onto this visit's attempt. */
  const onReviewed = (text: string, tasks: FixTask[]) => {
    const a = attempt.current;
    if (!a) return;
    const paraErrs = tasks.map((t) => ({ where: 'Đoạn văn', label: t.title, quote: t.item.quote || '', fix: t.how || '' }));
    a.id.then((aid) => { if (aid) saveParagraph(aid, text, paraErrs); });
  };
  return onReviewed;
}
