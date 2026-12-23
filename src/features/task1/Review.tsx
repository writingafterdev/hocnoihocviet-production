'use client';

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { CL } from '@/core/chain/constants';
import { ClLabel } from '@/features/shared/chain/primitives';
import { bandText, CRITERION_STYLE } from '@/features/task2/grading/scoring';
import { Clamp } from '../task2/essay/Clamp';
import { ScanText, wordCount as scanWords } from '@/components/ui/scan-text';
import type { Task1Crit, Task1Review } from './store';

/** Task 1 grades Task Achievement where Task 2 grades Task Response; same colours otherwise. */
const STYLE = (c: Task1Crit) => (c === 'ta' ? { ...CRITERION_STYLE.tr, short: 'TA' } : CRITERION_STYLE[c]);
const CRITS: Task1Crit[] = ['ta', 'cc', 'lr', 'gra'];
/** While grading (or re-grading after Sửa bài): the report read as one text, paragraph after paragraph (as in Task 2). */
export function ReadingEssay({ paragraphs, labels }: { paragraphs: string[]; labels: string[] }) {
  const counts = paragraphs.map(scanWords), total = counts.reduce((t, n) => t + n, 0);
  return (
    <section style={{ borderRadius: 12, border: '1px solid ' + CL.border, background: '#fff', minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', minHeight: 50, padding: '0 20px', borderBottom: '1px solid ' + CL.ink1, background: CL.panel }}>
        <ClLabel color={CL.ink}>Bài viết</ClLabel>
        <span style={{ marginLeft: 'auto', fontSize: 12, color: CL.ink5 }}>Số từ: <b style={{ color: total >= 150 ? CL.green : CL.ink }}>{total}</b> / 150</span>
      </div>
      <div className="cl-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '18px 22px 26px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        {paragraphs.map((text, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <ClLabel>{labels[i] || 'Đoạn ' + (i + 1)}</ClLabel>
            <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: CL.serif, fontSize: 15, lineHeight: 1.75, color: CL.ink8 }}><ScanText text={text} offset={counts.slice(0, i).reduce((t, n) => t + n, 0)} total={total} /></p>
          </div>
        ))}
      </div>
    </section>
  );
}

/** After Nộp bài: the report, paragraph by paragraph, with the comments' words marked; typed in and fixed as in Luyện viết (useRound). */
export function GradedEssay({ count, labels, words: total, hint, text }: { count: number; labels: string[]; words: number; hint: string; text: (id: string, label: string) => ReactNode }) {
  return (
    <section style={{ borderRadius: 12, border: '1px solid ' + CL.border, background: '#fff', minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, minHeight: 50, padding: '0 20px', borderBottom: '1px solid ' + CL.ink1, background: CL.panel }}>
        <ClLabel color={CL.ink} style={{ whiteSpace: 'nowrap' }}>Bài viết</ClLabel>
        <span style={{ fontSize: 12, color: CL.ink5 }}>{hint}</span>
        <span style={{ marginLeft: 'auto', whiteSpace: 'nowrap', fontSize: 12, color: CL.ink5 }}>Số từ: <b style={{ color: total >= 150 ? CL.green : CL.ink }}>{total}</b> / 150</span>
      </div>
      <div className="cl-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '18px 22px 26px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        {Array.from({ length: count }, (_, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <ClLabel>{labels[i] || 'Đoạn ' + (i + 1)}</ClLabel>
            {text(String(i + 1), labels[i] || 'Đoạn ' + (i + 1))}
          </div>
        ))}
      </div>
    </section>
  );
}

/** The band, the summary, a tab per criterion with its analysis, then that criterion's comments (Task 2's feedback panel). */
export function ReviewPanel({ review, tab, setTab, prev, cards }: { review: Task1Review; tab: Task1Crit; setTab: (t: Task1Crit) => void; prev?: Task1Review['scores'] | null; /** This tab's comments. */ cards: ReactNode[] }) {
  const s = review.scores, c = review.criteria?.[tab], plain = (x?: string) => (x || '').replace(/\*\*/g, '');
  const tabsRef = useRef<HTMLDivElement>(null);
  const [ind, setInd] = useState<{ left: number; width: number } | null>(null);
  useLayoutEffect(() => { const el = tabsRef.current?.querySelector<HTMLElement>('[aria-selected="true"]'); if (el) setInd({ left: el.offsetLeft, width: el.offsetWidth }); }, [tab]);
  const quote = { fontFamily: CL.serif, fontSize: 13, fontStyle: 'italic', color: CL.ink6 } as const;
  return (
    <aside className="cl-scroll" style={{ minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14, padding: '2px 2px 4px' }}>
      <section style={{ flexShrink: 0, borderRadius: 12, border: '1px solid ' + CL.border, background: '#fff', overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '12px 18px' }}>
          <span style={{ flexShrink: 0, fontFamily: CL.serif, fontSize: 42, fontWeight: 600, lineHeight: 1.1, color: CL.yellowText }}>{bandText(s.band, true)}</span>
          {review.rescore ? <span style={{ fontSize: 12.5, lineHeight: 1.5, color: CL.ink6 }}>Đã chấm lại sau vòng sửa.</span> : review.summary && (
            <span style={{ flex: 1, minWidth: 0, fontSize: 12.5, lineHeight: 1.5, color: CL.ink6 }}>
              <Clamp lines={2} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span>{plain(review.summary)}</span>
                {review.praise && <span style={{ color: CL.greenText }}>{plain(review.praise)}</span>}
              </Clamp>
            </span>
          )}
        </div>
        {review.rescore && review.rescore.notes.length > 0 && (
          <div style={{ margin: '0 18px 14px', borderRadius: 12, background: CL.panel, padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 6 }}>
            {review.rescore.notes.map((n) => (
              <span key={n.criterion} style={{ display: 'flex', gap: 8, fontSize: 12.5, lineHeight: 1.5, color: CL.ink7 }}>
                <b style={{ flexShrink: 0, width: 30, color: STYLE(n.criterion).fg }}>{STYLE(n.criterion).short}</b>{n.text}
              </span>
            ))}
          </div>
        )}
        <div ref={tabsRef} role="tablist" aria-label="Tiêu chí" style={{ position: 'relative', display: 'flex', gap: 2, padding: '6px 6px 0', background: '#F5F5F5', borderTop: '1px solid ' + CL.ink1 }}>
          {ind && <span aria-hidden="true" className="t-tabs-slide" style={{ position: 'absolute', top: 6, bottom: 0, left: ind.left, width: ind.width, background: '#fff', borderRadius: '12px 12px 0 0' }} />}
          {CRITS.map((id) => {
            const st = STYLE(id), on = tab === id;
            return (
              <button key={id} type="button" role="tab" aria-selected={on} className="cl-btn" onClick={() => setTab(id)}
                style={{ position: 'relative', zIndex: 1, flex: 1, borderRadius: '12px 12px 0 0', background: 'transparent', padding: '10px 4px 11px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontSize: 13, fontWeight: on ? 700 : 500, color: on ? CL.ink : CL.ink6 }}>
                {st.short}
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, borderRadius: 6, background: st.soft, padding: '2px 9px', fontSize: 12.5, fontWeight: 700, color: st.fg, fontVariantNumeric: 'tabular-nums' }}>{bandText(s[id])}{prev && s[id] > prev[id] && <span style={{ fontSize: 10.5 }} title={'Trước: ' + bandText(prev[id])}>↑</span>}</span>
              </button>
            );
          })}
        </div>
        {c && c.why && (
          <div style={{ padding: '14px 18px 16px', display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, lineHeight: 1.55 }}>
            {review.rescore && <ClLabel>Nhận xét lần chấm trước</ClLabel>}
            {c.next && !review.rescore && <span style={{ color: CL.ink, fontWeight: 600 }}>→ {plain(c.next)}</span>}
            <Clamp key={tab} height={112} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {c.bandQuote && !review.rescore && <span style={quote}>Band {s[tab]}: “{c.bandQuote}”</span>}
              <span style={{ color: CL.ink7 }}>{plain(c.why)}</span>
              {c.nextQuote && !review.rescore && s[tab] < 9 && <span style={quote}>Band {s[tab] + 1}: “{c.nextQuote}”</span>}
              {c.gap && <span style={{ color: CL.ink7 }}>{plain(c.gap)}</span>}
            </Clamp>
          </div>
        )}
      </section>
      <ClLabel>{cards.length ? cards.length + ' nhận xét' : 'Không có nhận xét'}</ClLabel>
      {cards}
    </aside>
  );
}

/** Left column after grading: the key features the checks found (covered or not), then "Khung bài của bạn". */
export function GradedOutline({ review, labels }: { review: Task1Review; labels: string[] }) {
  const sk = review.skeleton && !Array.isArray(review.skeleton) ? review.skeleton : null;
  const row = (label: string, text?: string) => (
    <div style={{ flexShrink: 0, borderRadius: 10, border: '1px dashed ' + CL.ink2, padding: '9px 12px', display: 'flex', flexDirection: 'column', gap: 2 }}>
      <span style={{ fontSize: 12, color: CL.ink4 }}>{label}</span>
      {text && <span style={{ fontSize: 13, lineHeight: 1.5, color: CL.ink7 }}>{text}</span>}
    </div>
  );
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <ClLabel>Điểm chính của đề</ClLabel>
      {(review.features || []).map((f) => (
        <span key={f.label} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13, lineHeight: 1.5 }}>
          <span aria-hidden="true" style={{ width: 18, height: 18, flexShrink: 0, marginTop: 1, borderRadius: 99, background: f.covered ? CL.mintSoft : CL.redSoft, color: f.covered ? CL.greenText : CL.redText, fontSize: 11, fontWeight: 700, display: 'grid', placeItems: 'center' }}>{f.covered ? '✓' : '!'}</span>
          <span>{f.label}{f.note && <span style={{ display: 'block', fontSize: 12, color: CL.ink5 }}>{f.note}</span>}</span>
        </span>
      ))}
      {sk && <>
        <ClLabel style={{ marginTop: 8 }}>Khung bài của bạn</ClLabel>
        {row('Mở bài', sk.intro)}
        {row('Tổng quan', sk.overview || 'Bài chưa có tổng quan.')}
        {sk.bodies.map((b, k) => (
          <div key={k} style={{ flexShrink: 0, borderRadius: 12, border: '1px solid ' + (b.weak ? '#F5C7B8' : CL.ink2), background: b.weak ? CL.redSoft : '#fff', overflow: 'hidden' }}>
            <span style={{ display: 'block', padding: '10px 14px', borderBottom: '1px solid ' + (b.weak ? '#F5C7B8' : CL.ink1), fontSize: 13, fontWeight: 600, color: CL.ink }}>{labels[b.section - 1] || 'Thân bài'}</span>
            <ol style={{ listStyle: 'none', margin: 0, padding: '10px 10px 12px', display: 'flex', flexDirection: 'column' }}>
              {b.points.map((t, i) => (
                <li key={i} style={{ display: 'flex', gap: 10, padding: '4px 6px' }}>
                  <span aria-hidden="true" style={{ position: 'relative', width: 9, flexShrink: 0 }}>
                    {i < b.points.length - 1 && <span style={{ position: 'absolute', left: 4, top: 15, bottom: -15, width: 1, background: CL.ink3 }} />}
                    <span style={{ position: 'absolute', top: 6, left: 0, width: 9, height: 9, borderRadius: 99, background: '#D4D4D4' }} />
                  </span>
                  <span style={{ fontSize: 13, lineHeight: 1.5, color: CL.ink7 }}>{t}</span>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </>}
    </div>
  );
}
