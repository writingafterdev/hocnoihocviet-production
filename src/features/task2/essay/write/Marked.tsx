import { useMemo, type CSSProperties, type ReactNode } from 'react';
import type { ReviewItem } from '@/core/chain/types';
import { quoteAt } from '@/core/essay/repeats';
import { CL } from '@/core/chain/constants';
import { markStyle } from '@/features/task2/grading/scoring';
import { shownEdit } from '../InlineFix';
import { bring } from './bring';

/** A comment from the review, with its criterion and its number in the list. */
export interface Note { item: ReviewItem; crit: string; n: number; /** The words as the grading quoted them, when the student has touched them since. */ orig?: string; /** Its fix stands in the essay already: `item.quote` is that fix. */ fixed?: boolean }
const same = (a: Note | null, b: Note) => a === b || (!!a && a.crit === b.crit && a.item.key === b.item.key);

/** Words that were fixed, standing in the essay. */
export const doneStyle = (on: boolean): CSSProperties => ({ borderRadius: 3, padding: '1px 0', background: CL.mintSoft, boxShadow: on ? '0 0 0 2px #2F62C4' : 'none', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone', transition: 'box-shadow .15s' });

/**
 * Paragraph text with the review's quotes highlighted; the selected one stands out. A comment being fixed shows its
 * words struck through, with the typed rewrite after them in green; clicking them opens that comment's fix.
 */
export function Marked({ text, notes, active, onPick, reasonAt = null, fixing = {}, keyOf, onFix }: { text: string; notes: Note[]; active: Note | null; onPick: (n: Note) => void; reasonAt?: number | null; fixing?: Record<string, { edit: string; open: boolean }>; keyOf?: (n: Note) => string; onFix?: (n: Note) => void }) {
  const spans = useMemo(() => {
    const found: { at: number; end: number; note: Note }[] = [];
    for (const note of notes) {
      if (note.item.add) continue; // a new sentence to add: shown as a blank after its sentence, below
      const q = note.item.quote || note.item.word;
      if (!q) continue;
      const at = quoteAt(text, { quote: q, cut: note.item.cut });
      if (at < 0 || found.some((f) => at < f.end && at + q.length > f.at)) continue;
      found.push({ at, end: at + q.length, note });
    }
    return found.sort((a, b) => a.at - b.at);
  }, [text, notes]);
  /** Where each new sentence goes: right after the end of the sentence it follows. */
  const gaps = useMemo(() => notes
    .filter((n) => n.item.add && n.item.quote && n.item.fix)
    .map((note) => ({ note, at: text.indexOf(note.item.quote!) }))
    .filter((g) => g.at >= 0)
    .map((g) => ({ note: g.note, at: g.at + g.note.item.quote!.length }))
    .sort((a, b) => a.at - b.at), [text, notes]);
  const out: ReactNode[] = [];
  let last = 0, gi = 0;
  /** A highlighted blank as wide as the sentence that would go there (the words are there but invisible), or the student's sentence once typed. */
  const gapEl = (g: { note: Note; at: number }) => {
    const n = g.note, key = keyOf ? keyOf(n) : '', fx = fixing[key], on = same(active, n), edit = fx ? shownEdit(fx.edit) : '';
    const lit = on || !!fx?.open;
    const scroll = lit ? (el: HTMLElement | null) => bring(el) : undefined;
    if (edit) {
      return <span key={'g' + key + g.at} ref={scroll} role="button" tabIndex={0} title="Sửa câu vừa thêm" onClick={() => onFix?.(n)} onKeyDown={(e) => { if (e.key === 'Enter') onFix?.(n); }} style={{ cursor: 'pointer' }}>{' '}<span style={{ borderRadius: 3, padding: '1px 3px', background: CL.mintSoft, color: CL.greenText, boxShadow: lit ? '0 0 0 2px #2F62C4' : 'none', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}>{edit}</span></span>;
    }
    return (
      <span key={'g' + n.item.key + g.at} ref={scroll} role="button" tabIndex={0} title="Chỗ cần thêm một câu" aria-label="Chỗ cần thêm một câu"
        onClick={() => (fx ? onFix?.(n) : onPick(n))} onKeyDown={(e) => { if (e.key === 'Enter') (fx ? onFix?.(n) : onPick(n)); }} style={{ cursor: 'pointer' }}>
        {' '}<mark style={{ ...markStyle(n.crit, on, !!active && !on), color: 'transparent', userSelect: 'none', boxShadow: fx?.open ? '0 0 0 2px #2F62C4' : 'none' }}><span aria-hidden>{n.item.hidden ? 'thêm một câu mới vào chỗ này nha '.repeat(2) : n.item.fix}</span></mark>
      </span>
    );
  };
  /** Plain words from `from` to `to`, with any new-sentence blanks that fall inside put in at their place. */
  const plain = (from: number, to: number, key: string) => {
    let p = from;
    while (gi < gaps.length && gaps[gi].at <= to) {
      const g = gaps[gi++];
      if (g.at > p) out.push(<span key={key + 'p' + p}>{text.slice(p, g.at)}</span>);
      p = Math.max(p, g.at);
      out.push(gapEl(g));
    }
    if (p < to) out.push(<span key={key + 'e' + p}>{text.slice(p, to)}</span>);
  };
  const flush = (upto: number) => { while (gi < gaps.length && gaps[gi].at <= upto) out.push(gapEl(gaps[gi++])); };
  spans.forEach((s, k) => {
    if (s.at > last) plain(last, s.at, 't' + k);
    const on = same(active, s.note);
    if (s.note.fixed) {
      out.push(<mark key={'d' + k} ref={on ? (el) => bring(el) : undefined} onClick={() => onPick(s.note)} style={{ ...doneStyle(on), color: CL.greenText, cursor: 'pointer', scrollMarginTop: 150 }}>{text.slice(s.at, s.end)}</mark>);
      last = s.end; flush(s.end);
      return;
    }
    const fx = keyOf ? fixing[keyOf(s.note)] : undefined;
    if (fx) {
      const edit = shownEdit(fx.edit);
      out.push(
        <span key={'f' + k} role="button" tabIndex={0} title="Viết lại chỗ này" onClick={() => onFix?.(s.note)} onKeyDown={(e) => { if (e.key === 'Enter') onFix?.(s.note); }} style={{ cursor: 'pointer' }}>
          <s ref={fx.open || on ? (el) => bring(el) : undefined} style={{ borderRadius: 3, padding: '1px 2px', background: CL.redSoft, color: CL.redText, textDecorationColor: CL.red, boxShadow: fx.open || on ? '0 0 0 2px #2F62C4' : 'none', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone', transition: 'box-shadow .15s' }}>{text.slice(s.at, s.end)}</s>
          {edit && <>{' '}<span style={{ borderRadius: 3, padding: '1px 3px', background: CL.mintSoft, color: CL.greenText, boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}>{edit}</span></>}
        </span>,
      );
      last = s.end; flush(s.end);
      return;
    }
    const rs = s.note.item.reasons;
    if (rs) {
      // A thread: the sentence in ONE colour at a time. Until a comment in the card is opened it is the colour of the card's bar (the first
      // criterion that has one); opening a comment switches the sentence to that comment's criterion, and the words it points at go deeper.
      const sentence = text.slice(s.at, s.end);
      const dim = !!active && !on;
      const r = on && reasonAt != null ? rs[reasonAt] : null;
      const crit = r?.crit ?? s.note.crit;
      const at = r?.word ? sentence.indexOf(r.word) : -1;
      const mk = (key: string, t: string, deep: boolean) => <mark key={key} style={{ ...markStyle(crit, deep, dim && !deep), cursor: 'pointer' }}>{t}</mark>;
      const parts: ReactNode[] = at >= 0 && r?.word
        ? [...(at > 0 ? [mk('a', sentence.slice(0, at), false)] : []), mk('w', r.word, true), ...(at + r.word.length < sentence.length ? [mk('z', sentence.slice(at + r.word.length), false)] : [])]
        : [mk('s', sentence, on)];
      out.push(<span key={'m' + k} ref={on ? (el) => bring(el) : undefined} onClick={() => onPick(s.note)} style={{ scrollMarginTop: 150 }}>{parts}</span>);
      last = s.end; flush(s.end);
      return;
    }
    out.push(<mark key={'m' + k} ref={on ? (el) => bring(el) : undefined} onClick={() => onPick(s.note)} style={{ ...markStyle(s.note.crit, on, !!active && !on), cursor: 'pointer', scrollMarginTop: 150 }}>{text.slice(s.at, s.end)}</mark>);
    last = s.end; flush(s.end);
  });
  plain(last, text.length, 'end');
  flush(Infinity);
  return <>{out}</>;
}
