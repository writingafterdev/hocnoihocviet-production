import { useLayoutEffect, useRef, useState } from 'react';
import { CL } from '@/core/chain/constants';
import { CRITERIA } from '@/core/essay/criteria';
import { bandText, CRITERION_STYLE, type EssayReview } from '@/features/task2/grading/scoring';
import { Marked, type Note } from './Marked';
import { CRIT_SHORT } from './ScoreCard';

/** One grading of the essay, as the Các phiên bản view shows it: the text that was graded and its comments. */
export interface Version { id: string; name: string; target?: number; scores: EssayReview['scores']; sections: { id: string; label: string; text: string }[]; notes: Note[] }

const plain = (t?: string) => (t || '').replace(/\*\*/g, '');

/** The comment floating under the place that was clicked: its title, what it says and the rewrite. */
function Pop({ note, top, onClose }: { note: Note; top: number; onClose: () => void }) {
  const it = note.item, rs = it.reasons;
  return (
    <div role="dialog" aria-label={it.label || CRIT_SHORT[note.crit]} style={{ position: 'absolute', left: 20, right: 20, top, zIndex: 5, background: '#fff', border: '1px solid ' + CL.border, borderRadius: 16, boxShadow: '0 8px 30px rgba(0,0,0,.14)', padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
        <span style={{ flex: 1, fontFamily: CL.sans, fontSize: 16, fontWeight: 700, lineHeight: 1.35, color: CL.ink }}>{it.label || CRIT_SHORT[note.crit]}</span>
        <button type="button" className="cl-btn" aria-label="Đóng" onClick={onClose} style={{ width: 28, height: 28, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 8, background: 'transparent', border: 'none', color: CL.ink6 }}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" /></svg>
        </button>
      </div>
      {rs ? rs.map((r, i) => (
        <span key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontFamily: CL.sans, fontSize: 13.5, lineHeight: 1.6, color: CL.ink7 }}>
          <span style={{ flexShrink: 0, marginTop: 2, borderRadius: 6, padding: '1px 6px', fontSize: 10.5, fontWeight: 700, background: CRITERION_STYLE[r.crit].soft, color: CRITERION_STYLE[r.crit].fg }}>{CRITERION_STYLE[r.crit].short}</span>
          <span><b style={{ fontWeight: 600, color: CL.ink }}>{r.label}</b>{r.text ? ' · ' + plain(r.text) : ''}</span>
        </span>
      )) : <span style={{ fontFamily: CL.sans, fontSize: 13.5, lineHeight: 1.6, color: CL.ink7 }}>{plain(it.text)}</span>}
      {(it.cut || it.fix) && (
        <span style={{ fontFamily: CL.sans, fontSize: 13.5, lineHeight: 1.6, color: CL.ink5 }}>
          {it.cut && !it.fix ? <b style={{ fontWeight: 700, color: CL.greenText }}>Bỏ câu này</b> : <>Sửa lại: <b style={{ fontWeight: 700, color: CL.greenText }}>{plain(it.fix)}</b></>}
        </span>
      )}
    </div>
  );
}

/** One side of the view: which version it shows, its bands, the essay with its highlights, and the open comment. */
function Column({ versions, at, other, onAt }: { versions: Version[]; at: number; other: number; onAt: (i: number) => void }) {
  const v = versions[at];
  const reached = !!v.target && v.scores.band >= v.target;
  const box = useRef<HTMLDivElement>(null);
  // The white tab behind the open version slides to the new one, like the criteria tabs.
  const tabs = useRef<HTMLDivElement>(null);
  const [ind, setInd] = useState<{ left: number; width: number } | null>(null);
  useLayoutEffect(() => {
    const list = tabs.current;
    if (!list) return;
    const measure = () => { const el = list.querySelector<HTMLElement>('[aria-selected="true"]'); if (el) setInd({ left: el.offsetLeft, width: el.offsetWidth }); };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    return () => ro.disconnect();
  }, [at, versions.length]);
  const [open, setOpen] = useState<{ note: Note; top: number } | null>(null);
  // The comment floats under the click: its place is read from the click, before the highlight takes it.
  const mark = useRef(0);
  const pick = (n: Note) => setOpen((o) => (o?.note === n ? null : { note: n, top: mark.current }));
  return (
    <div ref={box} onClickCapture={(e) => { const r = box.current?.getBoundingClientRect(); if (r) mark.current = Math.max(8, e.clientY - r.top + 14); }}
      style={{ flex: 1, minWidth: 0, position: 'relative', border: '1px solid ' + CL.border, borderRadius: 14, display: 'flex', flexDirection: 'column', alignSelf: 'flex-start' }}>
      {/* The band on the left with the four criteria after it, like the score card; the versions are its tabs. */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '16px 20px', flexWrap: 'wrap' }}>
        <span className={reached ? 'pro-text' : undefined} style={{ flexShrink: 0, fontFamily: CL.serif, fontSize: 42, fontWeight: 600, lineHeight: 1, color: reached ? undefined : CL.yellowText }}>{bandText(v.scores.band, true)}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {CRITERIA.map(([c]) => (
            <span key={c} style={{ borderRadius: 8, padding: '6px 10px', fontFamily: CL.sans, fontSize: 13, fontWeight: 600, background: CRITERION_STYLE[c].soft, color: CRITERION_STYLE[c].fg }}>{CRITERION_STYLE[c].short} {bandText(v.scores[c as 'tr'])}</span>
          ))}
        </div>
      </div>
      <div ref={tabs} role="tablist" aria-label="Phiên bản" style={{ position: 'relative', display: 'flex', gap: 2, padding: '6px 6px 0', background: '#F5F5F5', borderTop: '1px solid ' + CL.ink1 }}>
        {ind && <span aria-hidden="true" className="t-tabs-slide" style={{ position: 'absolute', top: 6, bottom: 0, left: ind.left, width: ind.width, background: '#fff', borderRadius: '12px 12px 0 0' }} />}
        {versions.map((x, i) => {
          const on = i === at, dis = i === other;
          return (
            <button key={x.id} type="button" role="tab" aria-selected={on} className="cl-btn" disabled={dis} onClick={() => { setOpen(null); onAt(i); }}
              style={{ position: 'relative', zIndex: 1, flex: 1, minWidth: 0, borderRadius: '12px 12px 0 0', background: 'transparent', padding: '10px 4px 11px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontFamily: CL.sans, fontSize: 13, fontWeight: on ? 700 : 500, cursor: dis ? 'default' : 'pointer', color: on ? CL.ink : dis ? CL.ink4 : CL.ink6, opacity: dis ? 0.55 : 1 }}>
              {x.name}
              <span style={{ borderRadius: 6, background: CL.yellowSoft, padding: '2px 9px', fontSize: 12.5, fontWeight: 700, color: CL.yellowText, fontVariantNumeric: 'tabular-nums' }}>{bandText(x.scores.band, true)}</span>
            </button>
          );
        })}
      </div>
      <div style={{ padding: '22px 26px 40px', display: 'flex', flexDirection: 'column', gap: 22 }}>
        {v.sections.filter((s) => s.text.trim()).map((s) => (
          <div key={s.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontFamily: CL.sans, fontSize: 13, fontWeight: 600, color: CL.ink6 }}>{s.label}</span>
            <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: CL.serif, fontSize: 15.5, lineHeight: 1.9, color: CL.ink8 }}>
              <Marked text={s.text} notes={v.notes.filter((n) => n.item.sectionId === s.id)} active={open?.note ?? null} onPick={pick} />
            </p>
          </div>
        ))}
      </div>
      {open && <Pop note={open.note} top={open.top} onClose={() => setOpen(null)} />}
    </div>
  );
}

/**
 * Every grading of the essay, two at a time side by side: each side shows the version the student picks, its bands, the text
 * that was graded with its highlights, and the comment of whatever they click, floating beside it.
 */
export function Versions({ versions, onClose }: { versions: Version[]; onClose: () => void }) {
  const [at, setAt] = useState<[number, number]>([Math.max(0, versions.length - 2), versions.length - 1]);
  return (
    <div role="dialog" aria-label="Các phiên bản của bài" style={{ position: 'fixed', top: 60, left: 0, right: 0, bottom: 0, zIndex: 20, background: '#fff', overflowY: 'auto' }}>
      <div style={{ position: 'sticky', top: 0, zIndex: 6, height: 64, display: 'flex', alignItems: 'center', gap: 16, padding: '0 36px', background: '#fff', borderBottom: '1px solid ' + CL.border }}>
        <button type="button" className="cl-btn" onClick={onClose} style={{ background: 'transparent', border: 'none', fontFamily: CL.sans, fontSize: 14, color: CL.ink6, cursor: 'pointer', padding: 0 }}>← Quay lại bài viết</button>
        <span style={{ fontFamily: CL.sans, fontSize: 16, fontWeight: 600, color: CL.ink }}>Các phiên bản của bài</span>
      </div>
      <div style={{ display: 'flex', gap: 24, padding: '28px 36px 60px', alignItems: 'flex-start' }}>
        <Column versions={versions} at={at[0]} other={at[1]} onAt={(i) => setAt([i, at[1]])} />
        <Column versions={versions} at={at[1]} other={at[0]} onAt={(i) => setAt([at[0], i])} />
      </div>
    </div>
  );
}
