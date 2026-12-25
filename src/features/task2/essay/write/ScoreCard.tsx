import { useLayoutEffect, useRef, useState } from 'react';
import { CL } from '@/core/chain/constants';
import { ClLabel } from '@/features/shared/chain/primitives';
import { bandText, CRITERION_STYLE, type EssayReview } from '@/features/task2/grading/scoring';
import { Clamp } from '../Clamp';
import Link from 'next/link';
import { ProBeam } from '@/components/ui/pro-beam';
import { primaryBtn } from '@/features/task2/chain-coach/ui';
import { LayerSteps } from './LayerSteps';

export const CRIT_SHORT: Record<string, string> = { tr: 'Task Response', cc: 'Coherence', lr: 'Lexical Resource', gra: 'Grammar' };

type Scores = EssayReview['scores'];

/** The tabs of the feedback panel: the overall comment first, then Task Response, Coherence, and Lexical Resource with Grammar together. */
const TABS: { id: string; crits: string[]; flex: number }[] = [
  { id: 'sum', crits: [], flex: 1.1 }, { id: 'tr', crits: ['tr'], flex: 1 }, { id: 'cc', crits: ['cc'], flex: 1 }, { id: 'lg', crits: ['lr', 'gra'], flex: 1.3 },
];

/** The top of the feedback panel: the band, the target, the four criteria as tabs, and the open criterion's reasons. */
export function ScoreCard({ panel, scores, prevScores, tab, onTab, retry, retrying, pro, onBetter, making, top, onRescore, busy, personal, listed }: {
  panel: EssayReview; scores: Scores; prevScores?: Scores | null; tab: string; onTab: (id: string) => void; retry: () => void; retrying: boolean;
  /** Chấm theo 5 tầng: whether the account is Pro, the "Sửa bài cùng mình" button (missing while its comments are on screen), and whether they are being written. */
  pro?: boolean; onBetter?: () => void; making?: boolean; /** The comments on screen came all at once: every tab is open, and the overall one names the biggest things to change. */ top?: string[]; /** "Chấm lại bây giờ" between two layers. */ onRescore?: () => void; busy?: boolean;
  /** Sentences that tell a story from the student's own life: a gentle preference, not a mistake. */
  personal?: string[];
  /** This tab's changes are shown in the essay and explained below: not listed again here. */
  listed?: boolean;
}) {
  const cas = panel.cascade;
  // Once the first layer is done the prompt is answered: the warnings about a misread prompt are gone.
  const answered = !!cas?.done.includes(1);
  // The tabs come one by one: Task Response with the first layer, Coherence with the fourth, Lexical Resource and Grammar with the fifth.
  const all = !!top || (cas?.layer === 0 && !!cas.notes);
  const shown = (id: string) => !cas || all || id === 'sum' || (id === 'tr' && cas.layer >= 1) || (id === 'cc' && cas.layer >= 4) || (id === 'lg' && cas.layer >= 5);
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
  const hasSummary = !panel.rescore && !!(panel.summary || panel.praise || top?.length);
  const reached = panel.source === 'ai' && !!panel.target && scores.band >= panel.target;

  return (
    <section style={{ flexShrink: 0, borderRadius: 12, border: '1px solid ' + CL.border, background: '#fff', overflow: 'hidden' }}>
      {/* The band, and beside it the target line and the summary. The band wears the Pro look only once the
          target chosen at onboarding is reached; below it, it is plain blue. */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, padding: '14px 18px' }}>
        <span className={reached ? 'pro-text' : undefined} style={{ flexShrink: 0, fontFamily: CL.serif, fontSize: 58, fontWeight: 600, lineHeight: 1, color: reached ? undefined : CL.yellowText }}>{bandText(scores.band, true)}</span>
        {panel.rescore && <div style={{ flex: 1, minWidth: 0, fontFamily: CL.sans, fontSize: 12.5, lineHeight: 1.5, color: CL.ink6, alignSelf: 'center' }}>Đã chấm lại sau vòng sửa.</div>}
        {/* Before the criterion tabs have all opened, the four scores still show: one chip each. */}
        {cas && cas.layer < 5 && !all && !panel.rescore && (
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexWrap: 'wrap', gap: 6, alignSelf: 'center', justifyContent: 'flex-end' }}>
            {(['tr', 'cc', 'lr', 'gra'] as const).map((id) => {
              const st = CRITERION_STYLE[id];
              return <span key={id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, borderRadius: 8, background: st.soft, padding: '4px 9px', fontFamily: CL.sans, fontSize: 12.5, fontWeight: 600, color: st.fg }}>{st.short}<b style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{bandText(scores[id])}</b></span>;
            })}
          </div>
        )}
      </div>
      {/* Answered a different question: said once, plainly, with what the prompt asks and which ideas still work. The
          other criteria are graded as usual; Task Response has no sentence rewrites, since the student rewrites it. */}
      {panel.misread && !answered && (
        <div style={{ margin: '0 18px 14px', borderRadius: 10, background: '#FDF0EB', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 6, fontFamily: CL.sans, fontSize: 13, lineHeight: 1.55, color: CL.ink7 }}>
          <b style={{ fontWeight: 600, color: '#D2401B' }}>Ơ, bài mình đang trả lời hơi lệch đề rồi nè :(</b>
          <span>{panel.misread.asks}</span>
          {panel.misread.reuse && <span>{panel.misread.reuse}</span>}
          <span style={{ color: CL.ink6 }}>Nên Task Response lần này tối đa 5 thôi. Mấy tiêu chí kia vẫn chấm bình thường nha, bạn viết lại cho trúng câu hỏi là ổn liền :D</span>
        </div>
      )}
      {!panel.misread && !answered && panel.missed && (
        <div style={{ margin: '0 18px 14px', borderRadius: 10, background: '#FDF0EB', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 6, fontFamily: CL.sans, fontSize: 13, lineHeight: 1.55, color: CL.ink7 }}>
          <b style={{ fontWeight: 600, color: '#D2401B' }}>Bài mình còn sót chữ khoá của đề nè</b>
          <span>{panel.missed}</span>
        </div>
      )}
      {/* A criterion lower than last time always names the place that made it so (holdScores). */}
      {!busy && (['tr', 'cc', 'lr', 'gra'] as const).map((id) => { const f = cas?.real ? panel.criteria?.[id]?.fell : undefined; return f && (
        <div key={id} style={{ margin: '0 18px 14px', borderRadius: 10, background: '#FDF0EB', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 6, fontFamily: CL.sans, fontSize: 13, lineHeight: 1.55, color: CL.ink7 }}>
          <b style={{ fontWeight: 600, color: '#D2401B' }}>{CRIT_SHORT[id]} thấp hơn lần trước vì chỗ này nè</b>
          <span><i>“{f.quote}”</i></span>
          <span>{f.why.replace(/\*\*/g, '')}</span>
        </div>
      ); })}
      {/* Between two layers the band is still the one of the text before the fixes: said once, with a way to get the new one now. */}
      {cas && !cas.real && cas.layer >= 1 && cas.layer <= 5 && !busy && onRescore && pro && (
        <div style={{ margin: '0 18px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, fontFamily: CL.sans, fontSize: 13, lineHeight: 1.5, color: CL.ink7 }}>
          <span>Điểm này là của bản trước khi sửa. Sửa hết các bước mình sẽ chấm lại cả bài nha.</span>
          <button type="button" className="cl-btn" onClick={onRescore} style={{ flexShrink: 0, height: 32, padding: '0 12px', borderRadius: 8, border: '1px solid #DCE7F7', background: '#fff', fontFamily: CL.sans, fontSize: 13, fontWeight: 500, color: '#2F62C4' }}>Chấm lại bây giờ</button>
        </div>
      )}
      {onBetter && !reached && (!busy || making) && (
              pro
                ? <ProBeam className="pro-block"><button type="button" className="cl-btn cl-primary" onClick={onBetter} disabled={busy} style={{ ...primaryBtn, margin: '0 18px 14px', width: 'calc(100% - 36px)', opacity: busy ? 0.45 : 1 }}>{making ? 'Đang đọc bài…' : 'Sửa bài cùng mình'}</button></ProBeam>
                : <Link href="/pricing" className="cl-btn cl-primary" style={{ ...primaryBtn, margin: '0 18px 14px', width: 'calc(100% - 36px)', textAlign: 'center', justifyContent: 'center' }}>Sửa bài cùng mình · Pro</Link>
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
        {TABS.filter((t) => (t.id !== 'sum' || hasSummary) && shown(t.id)).map((t) => {
          const on = tab === t.id;
          return (
            <button key={t.id} type="button" role="tab" aria-selected={on} className="cl-btn" onClick={() => onTab(t.id)}
              style={{ position: 'relative', zIndex: 1, flex: t.flex, borderRadius: '12px 12px 0 0', background: 'transparent', padding: '10px 4px 11px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontFamily: CL.sans, fontSize: 13, fontWeight: on ? 600 : 500, color: on ? CL.ink : CL.ink6, cursor: 'pointer', transition: 'background-color .2s' }}>
              {t.crits.length === 0 ? 'Tổng kết' : (() => {
                // Lexical Resource and Grammar share one tab and one chip (the lower of the two; the tab's body shows each).
                const id = t.crits[0], st = CRITERION_STYLE[id];
                const v = Math.min(...t.crits.map((c) => scores[c as 'tr'])), was = prevScores ? Math.min(...t.crits.map((c) => prevScores[c as 'tr'])) : null;
                return (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    {t.crits.length > 1 ? 'LR & GRA' : st.short}
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, borderRadius: 6, background: st.soft, padding: '2px 9px', fontSize: 12.5, fontWeight: 700, color: st.fg, fontVariantNumeric: 'tabular-nums' }}>
                      {bandText(v)}{was != null && v > was && <span style={{ fontSize: 10.5 }} title={'Trước: ' + bandText(was)}>↑</span>}
                    </span>
                  </span>
                );
              })()}
            </button>
          );
        })}
      </div>
      {tab === 'sum'
        ? hasSummary && (
          <div style={{ padding: '14px 18px 16px', display: 'flex', flexDirection: 'column', gap: 8, fontFamily: CL.sans, fontSize: 13, lineHeight: 1.55, color: CL.ink7 }}>
            {!!top?.length && top.map((x, i) => (
              <span key={i} style={{ display: 'flex', gap: 10 }}>
                <b style={{ flexShrink: 0, width: 20, height: 20, borderRadius: 6, background: '#EEF3FC', color: '#2F62C4', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700 }}>{i + 1}</b>
                <span style={{ color: CL.ink }}>{x}</span>
              </span>
            ))}
            {!top?.length && panel.summary && <span>{panel.summary.replace(/\*\*/g, '')}</span>}
            {!top?.length && panel.praise && <span style={{ color: CL.greenText }}>{panel.praise.replace(/\*\*/g, '')}</span>}
            {!top && !!personal?.length && (
              <span>
                Lời khuyên nhỏ, không phải lỗi nha: bạn đang kể ví dụ của riêng mình (<i>“{personal[0].length > 70 ? personal[0].slice(0, 67) + '…' : personal[0]}”</i>{personal.length > 1 ? ' và một chỗ nữa' : ''}). Mình khuyên dùng ví dụ chung hơn, như một nhóm người, một nơi hay một tình huống ai cũng gặp, thay vì chuyện cá nhân. Đây chỉ là sở thích của mình, bạn không cần làm theo. Mình nói vậy vì đi thi thật tốn 5 triệu đồng, nên mình chọn cách an toàn nhất cho bạn :)
              </span>
            )}
          </div>
        )
        : cas && !all ? <LayerSteps key={cas.done.join() + (cas.pass || 1)} cascade={cas} tab={tab as 'tr' | 'cc' | 'lg'} listed={listed} />
        : (tab === 'lg' ? ['lr', 'gra'] : [tab]).map((id, k) => {
          const c = panel.criteria?.[id], v = scores[id as 'tr'], plain = (x?: string) => (x || '').replace(/\*\*/g, '');
          if (!c?.why) return null;
          const quote = { fontFamily: CL.serif, fontSize: 13, fontStyle: 'italic', color: CL.ink6 } as const;
          return (
            <div key={id} style={{ padding: '14px 18px 16px', display: 'flex', flexDirection: 'column', gap: 8, fontFamily: CL.sans, fontSize: 13, lineHeight: 1.55, borderTop: k > 0 ? '1px solid ' + CL.ink1 : 'none' }}>
              {tab === 'lg' && <b style={{ fontSize: 12, fontWeight: 700, color: CRITERION_STYLE[id].fg }}>{CRITERION_STYLE[id].short} {bandText(v)}</b>}
              {panel.rescore && <ClLabel>Nhận xét lần chấm trước</ClLabel>}
              {/* The next step stays in view; the analysis behind it folds after a few lines. */}
              {c.next && !panel.rescore && <span style={{ color: CL.ink, fontWeight: 600 }}>→ {plain(c.next)}</span>}
              <Clamp key={tab + id} height={112} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {c.bandQuote && !panel.rescore && <span style={quote}>Band {v}: “{c.bandQuote}”</span>}
                <span style={{ color: CL.ink7 }}>{plain(c.why)}</span>
                {c.nextQuote && !panel.rescore && v < 9 && <span style={quote}>Band {v + 1}: “{c.nextQuote}”</span>}
                {c.gap && <span style={{ color: CL.ink7 }}>{plain(c.gap)}</span>}
              </Clamp>
            </div>
          );
        })}
      {panel.failed && panel.failed.length > 0 && (
        <p style={{ margin: 0, padding: '0 18px 14px', fontFamily: CL.sans, fontSize: 12, color: CL.redText }}>Chưa tải được nhận xét của {panel.failed.map((id) => CRIT_SHORT[id]).join(', ')}. <button type="button" className="cl-btn" onClick={retry} disabled={retrying} style={{ textDecoration: 'underline', color: CL.ink, fontSize: 12 }}>{retrying ? 'Đang tải…' : 'Thử lại'}</button></p>
      )}
      {panel.source === 'ai' && !busy && <p style={{ margin: 0, padding: '10px 18px 12px', borderTop: '1px solid ' + CL.ink1, fontFamily: CL.sans, fontSize: 12.5, lineHeight: 1.5, color: '#5C5C5C' }}>AI cũng có lúc chấm sai, đừng tin điểm 100% nha.</p>}
    </section>
  );
}
