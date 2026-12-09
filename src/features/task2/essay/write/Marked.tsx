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
export function Marked({ text, notes, active, onPick, fixing = {}, keyOf, onFix }: { text: string; notes: Note[]; active: Note | null; onPick: (n: Note) => void; fixing?: Record<string, { edit: string; open: boolean }>; keyOf?: (n: Note) => string; onFix?: (n: Note) => void }) {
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
      // A thread: the sentence in its own band, and the words a reason points at in that reason's colour.
      const sentence = text.slice(s.at, s.end);
      const first = rs.find((r) => !r.word) || rs[0];
      const dim = !!active && !on;
      const band = (crit: string, deep: boolean): React.CSSProperties => {
        const st = CRITERION_STYLE[crit];
        return { color: 'inherit', padding: '1px 0', borderRadius: 3, cursor: 'pointer', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone', transition: 'background .25s', background: deep ? 'color-mix(in srgb, ' + st.line + ' 30%, ' + st.soft + ')' : dim ? 'color-mix(in srgb, ' + st.soft + ' 40%, transparent)' : st.soft };
      };
      const parts: ReactNode[] = [];
      let rest = sentence, k2 = 0;
      for (const w of [...new Set(rs.filter((r) => r.word).map((r) => r.word!))]) {
        const at = rest.indexOf(w);
        if (at < 0) continue;
        const r = rs.find((x) => x.word === w)!;
        if (at > 0) parts.push(<mark key={'a' + k2} style={band(first.crit, on)}>{rest.slice(0, at)}</mark>);
        parts.push(<mark key={'w' + k2} style={{ ...band(r.crit, on), ...(on ? { boxShadow: '0 0 0 2px ' + CRITERION_STYLE[r.crit].fg + '33' } : {}) }}>{w}</mark>);
        rest = rest.slice(at + w.length); k2++;
      }
      if (rest) parts.push(<mark key={'z' + k2} style={band(first.crit, on)}>{rest}</mark>);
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
