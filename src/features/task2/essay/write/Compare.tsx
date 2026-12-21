import { useEffect, useMemo, useRef, useState } from 'react';
import { CL } from '@/core/chain/constants';
import { ClLabel } from '@/features/shared/chain/primitives';
import { CRITERIA } from '@/core/essay/criteria';
import { bandText, CRITERION_STYLE, requestChangeExplain, type EssayReview } from '@/features/task2/grading/scoring';

type Scores = EssayReview['scores'];
type Section = { id: string; label: string; text: string };
type CascadeNote = { label: string; text: string; before?: string; after?: string };

const plain = (t?: string) => (t || '').replace(/\*\*/g, '');
const sentences = (t: string) => (t.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) || ([] as string[])).filter((s) => s.trim());
const words = (t: string) => new Set(t.toLowerCase().match(/[a-z']{3,}/g) || []);
/** How much of the shorter text's words the other one has: tells which comment a rewritten place answers. */
const overlap = (a: string, b: string) => { const x = words(a), y = words(b); if (!x.size || !y.size) return 0; let n = 0; x.forEach((w) => { if (y.has(w)) n++; }); return n / Math.min(x.size, y.size); };

/** The first grading's text, cut back into the essay's sections (it was stored as "label\ntext" blocks). */
function originalSections(original: string, sections: Section[]): Record<string, string> {
  const out: Record<string, string> = {};
  const at = sections.map((s) => ({ s, i: -1 }));
  let pos = 0;
  for (const a of at) { const i = original.indexOf(a.s.label + '\n', pos); if (i >= 0) { a.i = i; pos = i + a.s.label.length + 1; } }
  at.forEach((a, k) => {
    if (a.i < 0) { out[a.s.id] = ''; return; }
    const from = a.i + a.s.label.length + 1;
    const next = at.slice(k + 1).find((x) => x.i >= 0);
    out[a.s.id] = original.slice(from, next ? next.i : undefined).replace(/\n\n$/, '').trim();
  });
  return out;
}

interface Group { id: number; before: string; after: string; notes: CascadeNote[] }
interface Piece { text: string; group: number | null }

/** Sentence by sentence, what the student kept and what changed; each run of changes is one group with the comments it answered. */
function compare(before: string, after: string, notes: CascadeNote[], first: number): { left: Piece[]; right: Piece[]; groups: Group[] } {
  const a = sentences(before), b = sentences(after);
  const eq = (i: number, j: number) => a[i].trim() === b[j].trim();
  const L: number[][] = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = eq(i, j) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const left: Piece[] = [], right: Piece[] = [], groups: Group[] = [];
  let i = 0, j = 0, id = first;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && eq(i, j)) { left.push({ text: a[i], group: null }); right.push({ text: b[j], group: null }); i++; j++; continue; }
    const ra: string[] = [], rb: string[] = [];
    while ((i < a.length || j < b.length) && !(i < a.length && j < b.length && eq(i, j))) {
      if (j >= b.length || (i < a.length && L[i + 1][j] >= L[i][j + 1])) ra.push(a[i++]); else rb.push(b[j++]);
    }
    const g: Group = { id: id++, before: ra.join('').trim(), after: rb.join('').trim(), notes: [] };
    g.notes = notes.filter((n) => (n.after && overlap(n.after, g.after) >= 0.5) || (n.before && overlap(n.before, g.before) >= 0.5)).slice(0, 3);
    groups.push(g);
    if (ra.length) left.push({ text: ra.join(''), group: g.id });
    if (rb.length) right.push({ text: rb.join(''), group: g.id });
  }
  return { left, right, groups };
}

const EXPLAINED = new Map<string, Record<number, string>>();
type Explained = Record<number, string> | 'loading' | 'failed';

/** The comment in the column to the right, level with the place that was clicked: what the difference between the two versions is and why it was made. */
function Why({ text, state, top }: { text: string; state: 'ok' | 'loading' | 'failed'; top: number }) {
  return (
    <div role="note" aria-label="Chỗ đã đổi" className="cmp-why" onClick={(e) => e.stopPropagation()} style={{ position: 'absolute', left: 0, right: 0, top, background: '#fff', border: '1px solid ' + CL.border, borderRadius: 12, boxShadow: '0 4px 18px rgba(0,0,0,.08)', padding: '16px 18px', fontFamily: CL.sans, fontSize: 14, lineHeight: 1.7, color: CL.ink7 }}>
      {state === 'ok' ? plain(text) : state === 'failed' ? 'Mình chưa viết được lời giải thích cho chỗ này nha.' : 'Mình đang xem hai bản khác nhau ở đâu...'}
    </div>
  );
}

function Side({ side, title, scores, pieces, open, onOpen }: { side: 'left' | 'right'; title: string; scores: Scores | null; pieces: { id: string; label: string; parts: Piece[] }[]; open: { group: number; side: 'left' | 'right'; top: number } | null; onOpen: (g: number, top: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const mark = useRef(0);
  const tone = side === 'left' ? { bg: CL.redSoft, fg: CL.redText, line: CL.red } : { bg: CL.mintSoft, fg: CL.greenText, line: CL.green };
  return (
    <div ref={box} onClickCapture={(e) => { const r = box.current?.getBoundingClientRect(); if (r) mark.current = Math.max(8, e.clientY - r.top + 14); }}
      style={{ flex: 1, minWidth: 0, position: 'relative', border: '1px solid ' + CL.border, borderRadius: 12, background: '#fff', overflow: 'visible', display: 'flex', flexDirection: 'column', alignSelf: 'flex-start' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, minHeight: 56, padding: '0 24px', borderBottom: '1px solid ' + CL.ink1, background: CL.panel, flexWrap: 'wrap' }}>
        <ClLabel color={CL.ink}>{title}</ClLabel>
        {scores && (
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontFamily: CL.sans, fontSize: 18, fontWeight: 700, color: CL.yellowText, marginRight: 4 }}>{bandText(scores.band, true)}</span>
            {CRITERIA.map(([c]) => <span key={c} style={{ borderRadius: 8, padding: '4px 9px', fontFamily: CL.sans, fontSize: 12.5, fontWeight: 600, background: CRITERION_STYLE[c].soft, color: CRITERION_STYLE[c].fg }}>{CRITERION_STYLE[c].short} {bandText(scores[c as 'tr'])}</span>)}
          </div>
        )}
      </div>
      <div style={{ padding: '22px 24px 32px', display: 'flex', flexDirection: 'column', gap: 22 }}>
        {pieces.filter((p) => p.parts.length).map((p) => (
          <div key={p.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <ClLabel color={CL.ink}>{p.label}</ClLabel>
            <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: CL.sans, fontSize: 15, lineHeight: 1.75, color: CL.ink8 }}>
              {p.parts.map((x, k) => x.group === null
                ? <span key={k}>{x.text}</span>
                : <mark key={k} role="button" tabIndex={0} onClick={(e) => { e.stopPropagation(); onOpen(x.group!, mark.current); }} onKeyDown={(e) => { if (e.key === 'Enter') onOpen(x.group!, mark.current); }}
                  style={{ cursor: 'pointer', background: tone.bg, color: tone.fg, fontWeight: 600, borderRadius: 3, padding: '1px 0', boxShadow: open && open.group === x.group ? '0 0 0 2px #2F62C4' : 'none', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}>{x.text}</mark>)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Chấm theo 5 tầng keeps only two versions to compare: the essay as it was first handed in and the essay now, side by side. The sentences
 * that changed are lit on both sides (red before, green after); clicking one outlines it and the place it changed from or into on the other side, and opens a comment in the column on the right that explains the difference; a click anywhere else closes it.
 */
export function Compare({ original, sections, finalTexts, notes, first, last, onClose }: { original: string; sections: Section[]; finalTexts: Record<string, string>; notes: CascadeNote[]; first: Scores | null; last: Scores; onClose: () => void }) {
  const [open, setOpen] = useState<{ group: number; side: 'left' | 'right'; top: number } | null>(null);
  const built = useMemo(() => {
    const before = originalSections(original, sections);
    const groups: Group[] = [];
    const pieces = sections.map((s) => {
      const c = compare(before[s.id] || '', finalTexts[s.id] ?? s.text, notes, groups.length);
      groups.push(...c.groups);
      return { id: s.id, label: s.label, left: c.left, right: c.right };
    });
    return { groups, left: pieces.map((p) => ({ id: p.id, label: p.label, parts: p.left })), right: pieces.map((p) => ({ id: p.id, label: p.label, parts: p.right })) };
  }, [original, sections, finalTexts, notes]);
  // Once, as the view opens: one call explains every place that changed (kept for the next time the same two versions are compared).
  const [why, setWhy] = useState<Explained>('loading');
  useEffect(() => {
    const list = built.groups.map((g) => ({ i: g.id, before: g.before, after: g.after, labels: [...new Set(g.notes.map((n) => n.label))].slice(0, 3) }));
    if (!list.length) { setWhy({}); return; }
    const k = JSON.stringify(list);
    const hit = EXPLAINED.get(k);
    if (hit) { setWhy(hit); return; }
    let live = true;
    requestChangeExplain(list).then((r) => { EXPLAINED.set(k, r); if (live) setWhy(r); }).catch(() => { if (live) setWhy('failed'); });
    return () => { live = false; };
  }, [built]);
  return (
    <div role="dialog" aria-label="So sánh bài ban đầu và bài đã sửa" onClick={() => setOpen(null)} style={{ position: 'fixed', top: 60, left: 0, right: 0, bottom: 0, zIndex: 20, background: '#fff', overflowY: 'auto' }}>
      <div className="cmp-top" style={{ display: 'flex', alignItems: 'center', minHeight: 42, padding: '18px 28px 12px' }}>
        <button type="button" className="cl-btn" onClick={onClose} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'transparent', border: 'none', fontFamily: CL.sans, fontSize: 13, fontWeight: 500, color: CL.ink5, cursor: 'pointer', padding: 0 }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
          Quay lại bài viết
        </button>
      </div>
      <div className="cmp-row" style={{ display: 'flex', gap: 20, padding: '4px 28px 60px', alignItems: 'flex-start' }}>
        <Side side="left" title="Bài ban đầu" scores={first} pieces={built.left} open={open} onOpen={(g, top) => setOpen(open && open.side === 'left' && open.group === g ? null : { group: g, side: 'left', top })} />
        <Side side="right" title="Bài đã sửa" scores={last} pieces={built.right} open={open} onOpen={(g, top) => setOpen(open && open.side === 'right' && open.group === g ? null : { group: g, side: 'right', top })} />
        <div className="cmp-why-col" style={{ position: 'relative', width: 320, flexShrink: 0, alignSelf: 'stretch' }}>
          {open && <Why top={Math.max(0, open.top - 14)} state={typeof why === 'object' ? (why[open.group] ? 'ok' : 'failed') : why} text={typeof why === 'object' ? why[open.group] || '' : ''} />}
        </div>
      </div>
    </div>
  );
}
