import { useLayoutEffect, useRef, useState } from 'react';
import { CL } from '../../chainlab/constants';
import { ClLabel } from '../../chainlab/ui/primitives';
import { bandText, CRITERIA, CRITERION_STYLE, type EssayReview } from '../../desk/scoring';
import { Clamp } from '../Clamp';

export const CRIT_SHORT: Record<string, string> = { tr: 'Task Response', cc: 'Coherence', lr: 'Lexical Resource', gra: 'Grammar' };

type Scores = EssayReview['scores'];

/** The top of the feedback panel: the band, the target, the four criteria as tabs, and the open criterion's reasons. */
export function ScoreCard({ panel, scores, prevScores, tab, onTab, retry, retrying }: {
  panel: EssayReview; scores: Scores; prevScores?: Scores | null; tab: string; onTab: (id: string) => void; retry: () => void; retrying: boolean;
}) {
  // The white tab behind the active criterion slides to the new one (transitions.dev "Tabs sliding").
  const tabsRef = useRef<HTMLDivElement>(null);
  const [ind, setInd] = useState<{ left: number; width: number } | null>(null);
  useLayoutEffect(() => {
    const list = tabsRef.current;
    if (!list) return;
    const measure = () => { const el = list.querySelector<HTMLElement>('[aria-selected="true"]'); if (el) setInd({ left: el.offsetLeft, width: el.offsetWidth }); };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    return () => ro.disconnect();
  }, [tab, panel]);
  // Reached the band chosen at onboarding: the comments below already aim one band higher.
  const reached = panel.source === 'ai' && !!panel.target && scores.band >= panel.target;

  return (
    <section style={{ flexShrink: 0, borderRadius: 12, border: '1px solid ' + CL.border, background: '#fff', overflow: 'hidden' }}>
      {/* The band, and beside it the target line and the summary. The band wears the Pro look only once the
          target chosen at onboarding is reached; below it, it is plain blue. */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, padding: '14px 18px' }}>
        <span className={reached ? 'pro-text' : undefined} style={{ flexShrink: 0, fontFamily: CL.serif, fontSize: 42, fontWeight: 600, lineHeight: 1, color: reached ? undefined : CL.yellowText }}>{bandText(scores.band, true)}</span>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4, fontFamily: CL.sans, fontSize: 12.5, lineHeight: 1.5, color: CL.ink6 }}>
          {reached && (
            <span style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13, color: CL.greenText }}>
              <span>
                <b style={{ fontWeight: 600 }}>Bạn đã đạt mục tiêu band {panel.target}!</b>{' '}
                {panel.target! < 9 ? 'Các nhận xét dưới đây là những điều cần biết để lên band ' + (panel.target! + 1) + '.' : 'Giữ vững phong độ này nhé.'}
              </span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/illustrations/person-in-a-star-costume-running-happily-success-outstanding-employee-reward.svg" alt="" style={{ width: 36, height: 36, flexShrink: 0, objectFit: 'contain' }} />
            </span>
          )}
          {panel.rescore && <span>Đã chấm lại sau vòng sửa.</span>}
          {!panel.rescore && panel.summary && (
            <Clamp lines={reached ? 2 : 3} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span>{panel.summary.replace(/\*\*/g, '')}</span>
              {panel.praise && <span style={{ color: CL.greenText }}>{panel.praise.replace(/\*\*/g, '')}</span>}
            </Clamp>
          )}
        </div>
      </div>
      {/* Answered a different question: said once, plainly, with what the prompt asks and which ideas still work. The
          other criteria are graded as usual; Task Response has no sentence rewrites, since the student rewrites it. */}
      {panel.misread && (
        <div style={{ margin: '0 18px 14px', borderRadius: 10, background: '#FDF0EB', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 6, fontFamily: CL.sans, fontSize: 13, lineHeight: 1.55, color: CL.ink7 }}>
          <b style={{ fontWeight: 600, color: '#D2401B' }}>Bài của bạn đang trả lời một câu hỏi khác với đề</b>
          <span>{panel.misread.asks}</span>
          {panel.misread.reuse && <span>{panel.misread.reuse}</span>}
          <span style={{ color: CL.ink6 }}>Vì vậy Task Response tối đa là 5. Các tiêu chí còn lại vẫn được chấm như bình thường: bạn viết lại bài cho đúng câu hỏi nhé.</span>
        </div>
      )}
      {!panel.misread && panel.missed && (
        <div style={{ margin: '0 18px 14px', borderRadius: 10, background: '#FDF0EB', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 6, fontFamily: CL.sans, fontSize: 13, lineHeight: 1.55, color: CL.ink7 }}>
          <b style={{ fontWeight: 600, color: '#D2401B' }}>Bài của bạn chưa trả lời đúng chữ khoá của đề</b>
          <span>{panel.missed}</span>
        </div>
      )}
      {panel.rescore && panel.rescore.notes.length > 0 && (
        <div style={{ margin: '0 18px 14px', borderRadius: 12, background: CL.panel, padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {panel.rescore.notes.map((n) => (
            <span key={n.criterion} style={{ display: 'flex', gap: 8, fontFamily: CL.sans, fontSize: 12.5, lineHeight: 1.5, color: CL.ink7 }}>
              <b style={{ flexShrink: 0, width: 30, color: CRITERION_STYLE[n.criterion]?.fg }}>{CRITERION_STYLE[n.criterion]?.short}</b>{n.text}
            </span>
          ))}
        </div>
      )}
      <div ref={tabsRef} role="tablist" aria-label="Tiêu chí" style={{ position: 'relative', display: 'flex', gap: 2, padding: '6px 6px 0', background: '#F5F5F5', borderTop: '1px solid ' + CL.ink1 }}>
        {ind && <span aria-hidden="true" className="t-tabs-slide" style={{ position: 'absolute', top: 6, bottom: 0, left: ind.left, width: ind.width, background: '#fff', borderRadius: '12px 12px 0 0' }} />}
        {CRITERIA.map(([id]) => {
          const st = CRITERION_STYLE[id], on = tab === id, v = scores[id as 'tr'], was = prevScores?.[id as 'tr'];
          return (
            <button key={id} type="button" role="tab" aria-selected={on} className="cl-btn" onClick={() => onTab(id)}
              style={{ position: 'relative', zIndex: 1, flex: 1, borderRadius: '12px 12px 0 0', background: 'transparent', padding: '10px 4px 11px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontFamily: CL.sans, fontSize: 13, fontWeight: on ? 700 : 500, color: on ? CL.ink : CL.ink6, transition: 'background-color .2s' }}>
              {st.short}
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, borderRadius: 6, background: st.soft, padding: '2px 9px', fontSize: 12.5, fontWeight: 700, color: st.fg, fontVariantNumeric: 'tabular-nums' }}>
                {bandText(v)}{was != null && v > was && <span style={{ fontSize: 10.5 }} title={'Trước: ' + bandText(was)}>↑</span>}
              </span>
            </button>
          );
        })}
      </div>
      {panel.criteria?.[tab]?.why && (() => {
        const c = panel.criteria[tab], v = scores[tab as 'tr'], lifted = !!panel.raised?.includes(tab), plain = (x?: string) => (x || '').replace(/\*\*/g, '');
        const quote = { fontFamily: CL.serif, fontSize: 13, fontStyle: 'italic', color: CL.ink6 } as const;
        return (
          <div style={{ padding: '14px 18px 16px', display: 'flex', flexDirection: 'column', gap: 8, fontFamily: CL.sans, fontSize: 13, lineHeight: 1.55 }}>
            {panel.rescore && <ClLabel>Nhận xét lần chấm trước</ClLabel>}
            {/* The next step stays in view; the analysis behind it folds after a few lines. */}
            {c.next && !panel.rescore && <span style={{ color: CL.ink, fontWeight: 600 }}>→ {plain(c.next)}</span>}
            <Clamp key={tab} height={112} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {c.bandQuote && !panel.rescore && !lifted && <span style={quote}>Band {v}: “{c.bandQuote}”</span>}
              <span style={{ color: CL.ink7 }}>{plain(c.why)}</span>
              {c.nextQuote && !panel.rescore && !lifted && v < 9 && <span style={quote}>Band {v + 1}: “{c.nextQuote}”</span>}
              {c.gap && <span style={{ color: CL.ink7 }}>{plain(c.gap)}</span>}
            </Clamp>
          </div>
        );
      })()}
      {panel.failed && panel.failed.length > 0 && (
        <p style={{ margin: 0, padding: '0 18px 14px', fontFamily: CL.sans, fontSize: 12, color: CL.redText }}>Chưa tải được nhận xét của {panel.failed.map((id) => CRIT_SHORT[id]).join(', ')}. <button type="button" className="cl-btn" onClick={retry} disabled={retrying} style={{ textDecoration: 'underline', color: CL.ink, fontSize: 12 }}>{retrying ? 'Đang tải…' : 'Thử lại'}</button></p>
      )}
    </section>
  );
}
