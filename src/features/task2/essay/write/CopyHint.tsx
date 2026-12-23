import { useState } from 'react';
import { CL } from '@/core/chain/constants';
import { hint, partial, wordStates, words as splitWords } from '@/core/essay/matching';

/**
 * "Gợi ý" on a sentence to write again with better words and grammar: its Vietnamese meaning and the first letters of every word, together, the way
 * Chép sample shows them. A word turns green once typed right and red when wrong; a tap shows it, "Hiện đáp án" shows them all.
 */
export function CopyHint({ target, vi, typed, onPeek }: { target: string; vi?: string; typed: string; onPeek: () => void }) {
  const [peek, setPeek] = useState<Set<number>>(new Set());
  const [all, setAll] = useState(false);
  const words = splitWords(target), states = wordStates(target, typed);
  const ok = states.filter((x) => x.s === 'ok').length;
  const flip = (i: number) => { setPeek((p) => { const n = new Set(p); if (!n.delete(i)) n.add(i); return n; }); onPeek(); };
  return (
    <span className="co-unfold" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {vi && <span style={{ fontFamily: CL.sans, fontSize: 15, fontWeight: 600, lineHeight: 1.5, color: CL.ink, textWrap: 'pretty' }}>{vi}</span>}
      <span aria-hidden="true" style={{ height: 4, borderRadius: 999, background: '#DCE7F7', overflow: 'hidden' }}><span style={{ display: 'block', width: (words.length ? (ok / words.length) * 100 : 0) + '%', height: '100%', background: CL.mint, transition: 'width .2s' }} /></span>
      <span style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
        {words.map((w, i) => {
          const st = states[i] || { s: null, n: 0 }, seen = all || peek.has(i), good = st.s === 'ok';
          const look = good ? { bd: CL.mint, bg: CL.mintSoft, fg: CL.greenText } : st.s === 'bad' ? { bd: '#F0C7BE', bg: CL.redSoft, fg: CL.redText } : st.s === 'part' ? { bd: CL.ink4, bg: '#fff', fg: CL.ink8 } : { bd: CL.ink2, bg: '#fff', fg: seen ? CL.ink8 : CL.ink5 };
          return (
            <button key={i} type="button" className="cl-btn" disabled={good} aria-label={good || seen ? w : 'Xem từ thứ ' + (i + 1)} title={good ? '' : seen ? 'Bấm để ẩn lại' : 'Bấm để xem từ này'} onClick={() => flip(i)}
              style={{ borderRadius: 7, border: '1px solid ' + look.bd, background: look.bg, padding: '4px 8px', fontFamily: CL.serif, fontSize: 13.5, color: look.fg, cursor: good ? 'default' : 'pointer', transition: 'background-color .15s, border-color .15s, color .15s' }}>{good || seen ? w : st.s === 'part' ? partial(w, st.n) : hint(w)}</button>
          );
        })}
      </span>
      <button type="button" className="cl-btn" onClick={() => { setAll(!all); onPeek(); }} style={{ alignSelf: 'flex-start', padding: '2px 0', borderRadius: 0, border: 'none', background: 'none', fontFamily: CL.sans, fontSize: 12, fontWeight: 600, color: CL.ink5 }}>{all ? 'Ẩn đáp án' : 'Hiện đáp án'}</button>
    </span>
  );
}
