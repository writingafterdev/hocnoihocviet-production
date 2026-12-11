import { useMemo, type ReactNode } from 'react';
import type React from 'react';
import type { ReviewItem } from '../../chainlab/types';
import { CL } from '../../chainlab/constants';
import { CRITERION_STYLE, markStyle } from '../../desk/scoring';
import { shownEdit } from '../InlineFix';

/** A comment from the review, with its criterion and its number in the list. */
export interface Note { item: ReviewItem; crit: string; n: number }

/**
 * Paragraph text with the review's quotes highlighted; the selected one stands out. A comment being fixed shows its
 * words struck through, with the typed rewrite after them in green; clicking them opens that comment's fix.
 */
export function Marked({ text, notes, active, onPick, reasonAt = null, fixing = {}, keyOf, onFix }: { text: string; notes: Note[]; active: Note | null; onPick: (n: Note) => void; reasonAt?: number | null; fixing?: Record<string, { edit: string; open: boolean }>; keyOf?: (n: Note) => string; onFix?: (n: Note) => void }) {
  const spans = useMemo(() => {
    const found: { at: number; end: number; note: Note }[] = [];
    for (const note of notes) {
      const q = note.item.quote || note.item.word;
      if (!q) continue;
      const at = text.indexOf(q);
      if (at < 0 || found.some((f) => at < f.end && at + q.length > f.at)) continue;
      found.push({ at, end: at + q.length, note });
    }
    return found.sort((a, b) => a.at - b.at);
  }, [text, notes]);
  const out: ReactNode[] = [];
  let last = 0;
  spans.forEach((s, k) => {
    if (s.at > last) out.push(<span key={'t' + k}>{text.slice(last, s.at)}</span>);
    const on = active === s.note;
    const fx = keyOf ? fixing[keyOf(s.note)] : undefined;
    if (fx) {
      const edit = shownEdit(fx.edit);
      out.push(
        <span key={'f' + k} role="button" tabIndex={0} title="Viết lại chỗ này" onClick={() => onFix?.(s.note)} onKeyDown={(e) => { if (e.key === 'Enter') onFix?.(s.note); }} style={{ cursor: 'pointer' }}>
          <s ref={fx.open || on ? (el) => el?.scrollIntoView({ block: 'center', behavior: 'smooth' }) : undefined} style={{ borderRadius: 3, padding: '1px 2px', background: CL.redSoft, color: CL.redText, textDecorationColor: CL.red, boxShadow: fx.open || on ? '0 0 0 2px #2F62C4' : 'none', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone', transition: 'box-shadow .15s' }}>{text.slice(s.at, s.end)}</s>
          {edit && <>{' '}<span style={{ borderRadius: 3, padding: '1px 3px', background: CL.mintSoft, color: CL.greenText, boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}>{edit}</span></>}
        </span>,
      );
      last = s.end;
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
      out.push(<span key={'m' + k} ref={on ? (el) => el?.scrollIntoView({ block: 'center', behavior: 'smooth' }) : undefined} onClick={() => onPick(s.note)}>{parts}</span>);
      last = s.end;
      return;
    }
    out.push(<mark key={'m' + k} ref={on ? (el) => el?.scrollIntoView({ block: 'center', behavior: 'smooth' }) : undefined} onClick={() => onPick(s.note)} style={{ ...markStyle(s.note.crit, on, !!active && !on), cursor: 'pointer' }}>{text.slice(s.at, s.end)}</mark>);
    last = s.end;
  });
  if (last < text.length) out.push(<span key="end">{text.slice(last)}</span>);
  return <>{out}</>;
}
