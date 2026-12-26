import { Fragment, useMemo, useRef, useState } from 'react';
import { CL } from '@/core/chain/constants';
import { moveAnchors, type Texts } from '@/core/essay/anchors';
import type { CheckOut } from '@/core/essay/types';
import { aiErrorText } from '../../../shared/ai/request';
import type { FixTask } from '../FixFlow';
import type { HelpOut } from '../fix-api';
import { applyEdits } from '../InlineFix';
import { LitArea, caretOf, type CaretAt } from './LitArea';
import { Marked, type Note } from './Marked';
import { NoteCard } from './NoteCard';
import { PathBox, pathsOf } from './PathBox';
import { blankCut, closeTyping, litsOf, marksOf, newRound, viewRound, type Round } from './round';

const keyOf = (n: Note) => n.item.key;
/** The line over a text with comments. */
export const roundHint = (typing: boolean, what: string) => (typing ? 'Bạn cứ gõ thẳng vào ' + what + '. Bấm chỗ tô màu để xem nhận xét.' : 'Bấm chỗ tô màu để xem nhận xét, bấm chỗ khác để sửa cả ' + what + '.');

/**
 * A text with comments, as in Luyện viết: `text(id)` is a paragraph (its marks, or open for typing after a click on any other words, with the
 * marks still on), `cards` are the comments with their fix inside. The screen keeps the round and the texts, and says how a fix is judged.
 */
export function useRound({ texts, notes: given, tasks: all, round, update, shown = () => true, judge, help, onOpen }: {
  texts: Texts; notes: Note[]; /** The comments that can be fixed; each has the key of its note. */ tasks: FixTask[]; round: Round | null | undefined;
  /** Saves the round (from the latest one: an answer can arrive after more was typed), with new texts when they changed too. */ update: (fn: (r: Round) => Round, texts?: Texts) => void;
  /** Which comments are on show (the tab that is open). */ shown?: (n: Note) => boolean;
  judge: (t: FixTask, before: string, after: string, typed: string) => CheckOut | Promise<CheckOut>; help?: (t: FixTask, paragraph: string) => Promise<HelpOut>;
  onOpen?: (n: Note) => void;
}) {
  const [active, setActive] = useState<string | null>(null);
  const [openFix, setOpenFix] = useState<string | null>(null);
  const [checking, setChecking] = useState<string | null>(null);
  const [error, setError] = useState('');
  const caret = useRef<CaretAt | null>(null);

  const r = useMemo(() => round || newRound(), [round]);
  const view = useMemo(() => viewRound(texts, all, r), [texts, all, r]);
  const { typed, tasks } = view;
  const taskOf = (key: string) => tasks.find((t) => t.item.key === key) || null;
  const notes = given.map((n) => { const t = taskOf(keyOf(n)); return t && (t.item.quote !== n.item.quote || t.item.sectionId !== n.item.sectionId) ? { ...n, orig: n.item.quote, item: { ...n.item, quote: t.item.quote, sectionId: t.item.sectionId } } : n; });
  const done = (key: string) => view.done.includes(key);
  const solvedN = view.done.length;
  /** Open for typing: after a click on plain words, and once every comment is fixed. */
  const typing = !!r.free || (tasks.length > 0 && solvedN === tasks.length);
  const edit = (key: string) => r.edits[key] || '';
  /** Struck through while read: open for fixing, or rewritten in its box. */
  const fixing: Record<string, { edit: string; open: boolean }> = {};
  view.toPlace.forEach((t) => { const k = t.item.key; if (openFix === k || edit(k).trim() || r.solved.includes(k)) fixing[k] = { edit: edit(k), open: openFix === k }; });

  const pick = (key: string | null) => { setActive(key); if (key !== openFix) { setOpenFix(null); setError(''); } };
  const open = (n: Note) => {
    const key = keyOf(n);
    setOpenFix(key); setActive(key); setError(''); onOpen?.(n);
    if (r.free) { const back = closeTyping(texts, all, r); update(() => back.round, back.texts); }
  };
  const close = () => { setActive(null); setOpenFix(null); setError(''); };
  const startTyping = () => { close(); update((x) => ({ ...x, free: true })); };
  const typeIn = (next: Texts) => update((x) => ({ ...x, free: true, final: next, finalAt: moveAnchors(typed.at, typed.texts, next) }));

  const check = async (t: FixTask) => {
    if (checking) return;
    const key = t.item.key, edits = blankCut(t, r.edits), before = texts[t.item.sectionId!] || '';
    setChecking(key); setError('');
    try {
      const v = await judge(t, before, applyEdits(before, [t], edits), edit(key).trim());
      update((x) => ({ ...x, edits: v.solved ? { ...x.edits, [key]: edits[key] } : x.edits, checks: { ...x.checks, [key]: v }, solved: [...x.solved.filter((k) => k !== key), ...(v.solved ? [key] : [])] }));
    } catch (e) { setError(aiErrorText(e)); }
    setChecking(null);
  };

  const text = (id: string, label: string, minHeight = 72) => (
    <div style={{ minHeight, cursor: 'text' }} onClick={typing ? undefined : (e) => { if ((e.target as HTMLElement).closest('mark, [role="button"]')) return; caret.current = caretOf(e); setTimeout(() => { caret.current = null; }, 500); startTyping(); }}>
      {typing
        ? <LitArea value={typed.texts[id] || ''} onChange={(v) => typeIn({ ...typed.texts, [id]: v })} lit={litsOf([id], typed, notes, { keyOf, fixed: (k) => done(k) || !!edit(k).trim(), shown, on: active })} on={active} onPick={pick} caret={caret} label={label} minHeight={minHeight} rows={3} />
        : <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: CL.serif, fontSize: 15, lineHeight: 1.75, color: CL.ink8 }}>
          <Marked text={texts[id] || ''} notes={marksOf(id, notes, view.anchors, { keyOf, placed: (k) => !!r.placed?.includes(k), fixing: (k) => !!fixing[k], done, shown })} active={notes.find((n) => keyOf(n) === active) || null} onPick={(n) => pick(active === keyOf(n) ? null : keyOf(n))} fixing={fixing} keyOf={keyOf} onFix={open} />
        </p>}
    </div>
  );

  /** `where`: the paragraph's name on the card, for texts with more than one. */
  // One mạch per paragraph, above its first comment (when the comments carry one). A step is ticked once its comment is fixed.
  const cards = (where?: (n: Note) => string) => { const paths = pathsOf(notes.map((n) => ({ section: n.item.sectionId, path: n.item.path, done: done(keyOf(n)) }))), boxed = new Set<string>(); return notes.filter(shown).map((n) => {
    const key = keyOf(n), on = active === key, t = taskOf(key);
    const sec = n.item.sectionId || '', box = boxed.has(sec) || !n.item.path ? undefined : paths.get(sec);
    if (box) boxed.add(sec);
    return (
      <Fragment key={key}>{box && <PathBox className="co-path" {...box} />}
      <NoteCard key={key} note={where ? { ...n, item: { ...n.item, where: where(n) } } : n} on={on} onPick={() => pick(on ? null : key)} reasonAt={null} onReason={() => {}} task={t}
        open={!!t && openFix === key} solved={!!t && done(key)} editing={false} sending={false} stale={false}
        edit={edit(key)} setEdit={(v) => update((x) => (x.solved.includes(key) ? x : { ...x, edits: { ...x.edits, [key]: v } }))} verdict={r.checks[key]} checking={checking === key} fixError={openFix === key ? error : ''}
        onCheck={() => t && check(t)} onHelp={t && help ? () => help(t, texts[t.item.sectionId!] || '') : undefined} onOpenFix={() => open(n)} onCloseFix={() => { setOpenFix(null); setError(''); }} />
      </Fragment>
    );
  }); };

  return { text, cards, close, typing, active, tasks, done, solvedN, checking: !!checking, /** The text as the student sees it now. */ typed };
}
