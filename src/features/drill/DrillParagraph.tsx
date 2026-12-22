'use client';

import { useEffect, useRef, useState } from 'react';
import type { Prompt } from '@/content/prompts';
import { plainSentence, type Statement } from '@/content/statements';
import type { EssayState } from '../attempts/store';
import { aiErrorText, postAi } from '../shared/ai/request';
import { CL } from '@/core/chain/constants';
import type { Chain } from '@/core/chain/types';
import { ClIcon, ClLabel, toolbarBtn } from '@/features/shared/chain/primitives';
import { TranslatorChat } from '@/features/task2/chain-coach/TranslatorChat';
import { primaryBtn } from '@/features/task2/chain-coach/ui';
import { wordCount } from '@/features/task2/grading/scoring';
import { checkFix, helpFix, type CheckOut, type PlanTask } from '../task2/essay/fix-api';
import { planTasks, type FixTask } from '../task2/essay/FixFlow';
import { GuidedHeader, GuidedWriter, useGuidedPlan } from '../task2/essay/GuidedWriter';
import { applyEdits, CUT, FixCard, FixParagraph, matchesFix } from '../task2/essay/InlineFix';
import { CoachGrid, SidePanel, useSheet } from '@/features/task2/chain-coach/CoachGrid';
import { PhoneFold } from '../task2/essay/PhoneFold';
import { isPhone } from '@/lib/phone';
import { ScanText } from '@/components/ui/scan-text';
import { ThinkingLoader } from '@/components/ui/thinking-loader';
import { ProBeam } from '@/components/ui/pro-beam';

const SECTIONS = [{ id: 'para', label: 'Đoạn văn', guide: '', placeholder: '' }];
const card: React.CSSProperties = { minHeight: 0, borderRadius: 12, border: '1px solid ' + CL.border, background: '#fff', overflow: 'hidden', display: 'flex', flexDirection: 'column' };
const label: React.CSSProperties = { fontFamily: CL.sans, fontSize: 12, fontWeight: 500, color: CL.ink5 };

interface Review { tasks: FixTask[]; solved: string[]; checks: Record<string, CheckOut>; edits: Record<string, string> }
/** What the paragraph screen keeps when the student goes back to the chain and returns. */
export interface ParagraphDraft { essay: EssayState; review: Review | null }

/**
 * Phát triển ý, after "Kiểm tra": the chain written as one paragraph, by the student alone ("Tự viết") or
 * sentence by sentence ("Viết có hướng dẫn"). "Nhận xét đoạn văn" gives idea/flow comments, no score; each is fixed
 * inside its comment, the old words struck through in the paragraph with the rewrite after them.
 */
export function DrillParagraph({ s, prompt, steps, guided: startGuided, onBack, onNext, saved, onSave, onReviewed, challenge }: { s: Statement; prompt: Prompt; steps: string[]; guided: boolean; onBack: () => void; onNext?: () => void; saved?: ParagraphDraft; onSave?: (d: ParagraphDraft) => void; onReviewed?: (text: string, tasks: FixTask[]) => void;
  /** Thử thách: free writing first, then a hint of the student's choice (Cấu trúc or Chữ cái đầu, no way back); "Hoàn thành" in place of "Câu tiếp". */ challenge?: boolean }) {
  const chain: Chain = { id: 'para', q: 1, title: '', tone: s.tone || null, area: '', split: null, findings: [], steps: [s.start, ...steps.map((x) => x.trim()).filter(Boolean), s.end], mine: 'start', built: true };
  const sentence = plainSentence(s.sentence);
  const [essay, setEssay] = useState<EssayState>(saved?.essay || { bodies: [], drafts: { para: '' }, seconds: 0, review: null, guided: startGuided ? { plan: null, at: 0, level: 'frame' } : null });
  const plan = useGuidedPlan(prompt, [chain], essay, setEssay, sentence);
  // On a phone the translator covers the page, so it only opens on "Dịch"; closing, it stays a drawer until it has slid out.
  const [chat, setChat] = useState(() => !startGuided && !saved?.review && !isPhone());
  const closing = useSheet(chat);
  const [review, setReview] = useState<Review | null>(saved?.review || null);
  // Kept for "Về mạch ý" and back: the draft, the guided round and the comments with their rewrites.
  useEffect(() => { onSave?.({ essay, review }); }, [essay, review]); // eslint-disable-line react-hooks/exhaustive-deps
  const [reviewing, setReviewing] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [checking, setChecking] = useState<string | null>(null);
  const [fixError, setFixError] = useState('');

  // On a phone the comment is a sheet over the bottom of the page: the words it is about scroll up above it.
  const pageRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open || !isPhone()) return;
    const t = setTimeout(() => pageRef.current?.querySelector<HTMLElement>('[data-fix-on]')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 80);
    return () => clearTimeout(t);
  }, [open]);

  const text = essay.drafts.para || '';
  const guidedOn = !!essay.guided && !essay.guided.done;
  const gNow = guidedOn && essay.guided!.plan ? essay.guided!.plan[essay.guided!.at] : null;
  const solvedN = review ? review.tasks.filter((t) => review.solved.includes(t.item.key)).length : 0;
  const allFixed = !!review && solvedN === review.tasks.length;

  /** Comments on the paragraph (with every solved rewrite put in place first, when asked again). */
  const askReview = async () => {
    if (reviewing) return;
    const body = review ? applyEdits(text, review.tasks, review.edits) : text;
    if (!body.trim()) return;
    setReviewing(true); setError(''); setOpen(null); setChat(false);
    try {
      const r = await postAi<{ tasks: PlanTask[] }>('paragraph-review', { promptId: prompt.id, chains: [chain], stance: '', sentence, text: body });
      setEssay((e) => ({ ...e, drafts: { para: body } }));
      const tasks = planTasks(r.tasks || []);
      setReview({ tasks, solved: [], checks: {}, edits: {} });
      setOpen(tasks[0]?.item.key || null);
      onReviewed?.(body, tasks);
    } catch (e) { setError(aiErrorText(e)); }
    setReviewing(false);
  };

  const check = async (t: FixTask) => {
    if (!review || !t.plan || checking) return;
    const key = t.item.key;
    // The box left blank on a struck sentence means "take it out": "Kiểm tra" still judges whether cutting it fits.
    const blank = !(review.edits[key] || '').trim();
    const edits = blank ? { ...review.edits, [key]: CUT } : review.edits;
    const after = applyEdits(text, [t], edits);
    // Typed the same as the hidden rewrite: solved at once, nothing to ask the AI.
    if (!blank && matchesFix(t, review.edits[key] || '')) {
      setReview((r) => (r ? { ...r, checks: { ...r.checks, [key]: { solved: true, reply: 'Đã sửa đúng chỗ này.', ask: '' } }, solved: [...r.solved.filter((x) => x !== key), key] } : r));
      return;
    }
    setChecking(key); setFixError('');
    try {
      const v = await checkFix(prompt, [chain], t.plan, text, after);
      setReview((r) => (r ? { ...r, ...(blank && v.solved ? { edits: { ...r.edits, [key]: CUT } } : {}), checks: { ...r.checks, [key]: v }, solved: v.solved ? [...r.solved.filter((x) => x !== key), key] : r.solved.filter((x) => x !== key) } : r));
    } catch (e) { setFixError(aiErrorText(e)); }
    setChecking(null);
  };

  // The chain as a thread: start, steps, end; the step the guided sentence is about is tinted.
  const thread = chain.steps;
  const now = gNow && gNow.step >= 0 ? gNow.step : null;

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <div className="tb-row pv-bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, minHeight: 42, paddingBottom: 12 }}>
        <div className="tb-left" style={{ display: 'flex', alignItems: 'center' }}>
          <button type="button" className="cl-btn pv-back" aria-label={challenge ? 'Thử thách' : 'Về mạch ý'} onClick={onBack} style={toolbarBtn(false)}><ClIcon name="left" size={15} /><span className="ph-hide">{challenge ? 'Thử thách' : 'Về mạch ý'}</span></button>
        </div>
        <div className="tb-right tb-stack" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {error && <span role="alert" style={{ fontFamily: CL.sans, fontSize: 12, color: CL.redText, marginRight: 4 }}>{error}</span>}
          <button type="button" className="cl-btn" onClick={() => setChat(!chat)} aria-pressed={chat} style={toolbarBtn(chat)}>Dịch</button>
          {/* Once every comment is fixed (or there were none), "Câu tiếp" leads; before that it's there to move on anyway. */}
          {review && (allFixed
            ? <button type="button" className="cl-btn" onClick={askReview} disabled={reviewing || !solvedN} style={{ ...toolbarBtn(false), opacity: reviewing || !solvedN ? 0.45 : 1 }}>{reviewing ? 'Đang đọc…' : 'Nhận xét lại'}</button>
            : <ProBeam><button type="button" className="cl-btn cl-primary" onClick={askReview} disabled={reviewing || !solvedN} style={{ ...primaryBtn, opacity: reviewing || !solvedN ? 0.45 : 1 }}>{reviewing ? 'Đang đọc…' : 'Nhận xét lại'}</button></ProBeam>)}
          {review && onNext && <button type="button" className={'cl-btn' + (allFixed ? ' cl-primary' : '')} onClick={onNext} disabled={reviewing} style={allFixed ? primaryBtn : toolbarBtn(false)}>{challenge ? 'Hoàn thành' : 'Câu tiếp'}{!challenge && <ClIcon name="right" size={13} />}</button>}
          {review ? null
            : <ProBeam><button type="button" className="cl-btn cl-primary" onClick={askReview} disabled={reviewing || guidedOn || !text.trim()} style={{ ...primaryBtn, opacity: reviewing || guidedOn || !text.trim() ? 0.45 : 1 }}>{reviewing ? 'Đang đọc…' : 'Nhận xét đoạn văn'}</button></ProBeam>}
        </div>
      </div>

      <CoachGrid
        drawer={chat || closing}
        open={chat || (!closing && (!!review || reviewing))}
        main={
        <main className="co-col dp-main" style={{ minWidth: 0 }}>
        <aside style={card}>
          <div style={{ padding: '16px 18px', borderBottom: '1px solid ' + CL.ink1, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <ClLabel>Câu chủ đề</ClLabel>
            <span style={{ fontFamily: CL.sans, fontSize: 14, lineHeight: 1.5, color: CL.ink }}>{sentence}</span>
          </div>
          <PhoneFold label="Mạch ý của bạn">
          <div className="cl-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '14px 12px' }}>
            <span className="ph-hide" style={{ ...label, display: 'block', padding: '0 6px 6px' }}>Mạch ý của bạn</span>
            <ol style={{ position: 'relative', listStyle: 'none', margin: 0, padding: 0 }}>
              <span aria-hidden="true" style={{ position: 'absolute', left: 11.5, top: 14, bottom: 14, width: 1, background: CL.ink2 }} />
              {thread.map((x, k) => {
                const isStart = k === 0, isEnd = k === thread.length - 1, on = now === k;
                return (
                  <li key={k} style={{ position: 'relative', display: 'flex', gap: 10, padding: '6px 8px', borderRadius: 8, background: on ? '#EEF3FC' : 'transparent', transition: 'background-color .2s' }}>
                    <span style={{ position: 'relative', top: 6, width: 8, height: 8, flexShrink: 0, borderRadius: isEnd ? 2 : 99, background: isStart ? '#2D881A' : isEnd ? '#B8862B' : on ? '#2F62C4' : CL.ink3, boxShadow: '0 0 0 3px ' + (on ? '#EEF3FC' : '#fff') }} />
                    <span style={{ fontFamily: CL.sans, fontSize: 13, lineHeight: 1.5, fontWeight: isEnd || on ? 600 : 400, color: isEnd ? '#B33A1A' : isStart ? '#2D6E1E' : on ? CL.ink : CL.ink7 }}>{x}</span>
                  </li>
                );
              })}
            </ol>
          </div>
          </PhoneFold>
        </aside>

        <section ref={pageRef} className="dp-page" style={card}>
          <div style={{ minHeight: 50, padding: '0 20px', borderBottom: '1px solid ' + CL.ink1, background: CL.panel, display: 'flex', alignItems: 'center', gap: 10 }}>
            <b style={{ fontFamily: CL.sans, fontSize: 13.5, fontWeight: 600, color: CL.ink }}>Đoạn văn</b>
            {guidedOn
              ? <GuidedHeader essay={essay} setEssay={setEssay} total={essay.guided?.plan?.length || 0} />
              : <>
                {review && review.tasks.length > 0 && !allFixed && <span style={label}>Bấm chỗ bị gạch để viết lại.</span>}
                <span style={{ ...label, marginLeft: 'auto', whiteSpace: 'nowrap' }}>{review && review.tasks.length > 0 ? <>Đã sửa <b style={{ color: CL.ink }}>{solvedN}</b> / {review.tasks.length}</> : wordCount(text) + ' từ'}</span>
              </>}
          </div>
          {guidedOn
            ? <GuidedWriter sections={SECTIONS} essay={essay} setEssay={setEssay} plan={essay.guided?.plan || null} error={plan.error} loading={plan.loading} retry={plan.retry} noHandOver={challenge} />
            : (
              <div className="cl-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '18px 22px' }}>
                {reviewing && text.trim()
                  // Being read by the AI: the paragraph fades and its words come into view one by one.
                  ? <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: CL.serif, fontSize: 15.5, lineHeight: 1.8, color: CL.ink8 }}><ScanText text={text} /></p>
                  : review
                  ? <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: CL.serif, fontSize: 15, lineHeight: 1.8, color: CL.ink8 }}><FixParagraph text={text} tasks={review.tasks} edits={review.edits} open={open} onOpen={setOpen} /></p>
                  : <textarea className="co-ta" autoFocus value={text} readOnly={reviewing} onChange={(e) => { const v = e.target.value; setEssay((x) => ({ ...x, drafts: { para: v } })); }} aria-label="Đoạn văn"
                    placeholder="Câu chủ đề, rồi đi theo mạch ý, lần lượt từng bước."
                    style={{ display: 'block', width: '100%', minHeight: 240, resize: 'none', border: 'none', outline: 'none', background: 'transparent', padding: 0, fontFamily: CL.serif, fontSize: 15.5, lineHeight: 1.8, color: CL.ink8, fieldSizing: 'content' } as React.CSSProperties} />}
              </div>
            )}
          {challenge && !guidedOn && !review && !reviewing && !text.trim() && (
            <div style={{ flexShrink: 0, padding: '12px 20px', borderTop: '1px solid ' + CL.ink1, background: CL.panel, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="cl-btn" onClick={() => { setChat(false); setEssay((e) => ({ ...e, guided: { plan: null, at: 0, level: 'frame' } })); }} style={toolbarBtn(false)}>Gợi ý theo cấu trúc</button>
              <button type="button" className="cl-btn" onClick={() => { setChat(false); setEssay((e) => ({ ...e, guided: { plan: null, at: 0, level: 'detail', letters: true } })); }} style={toolbarBtn(false)}>Gợi ý chữ cái đầu</button>
            </div>
          )}
        </section>

        </main>
        }
        side={
          <>
            <SidePanel on={(!!review || reviewing) && !chat}>
              <div className="cl-scroll" style={{ height: '100%', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12, padding: 2 }}>
                {reviewing ? (
                  <section style={{ ...card, flexShrink: 0, padding: '18px 20px', gap: 12, alignItems: 'flex-start' }}><ClLabel color={CL.ink}>Nhận xét</ClLabel><ThinkingLoader phases={['Đang đọc đoạn văn', 'Đang so với mạch ý', 'Đang tìm chỗ cần sửa', 'Đang viết nhận xét']} interval={2400} /></section>
                ) : review && !review.tasks.length && (
                  <section style={{ ...card, flexShrink: 0, padding: '16px 18px', gap: 6 }}>
                    <ClLabel color={CL.ink}>Nhận xét</ClLabel>
                    <span style={{ fontFamily: CL.sans, fontSize: 13.5, lineHeight: 1.55, color: CL.greenText }}>Đoạn văn đi liền theo mạch ý, không có chỗ cần sửa về ý và mạch.</span>
                  </section>
                )}
                {/* Phone: the comment being fixed is a sheet at the bottom, opened from the struck words (see .ws-notes). */}
                <div className="ws-notes" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <button type="button" className="cl-btn ws-sheet-x" onClick={() => { setOpen(null); setFixError(''); }} aria-label="Đóng nhận xét">Xong</button>
                  {!reviewing && review && review.tasks.length > 0 && <ClLabel>{review.tasks.length} nhận xét về lập luận và độ mạch lạc</ClLabel>}
                  {!reviewing && review?.tasks.map((t) => (
                    <FixCard key={t.item.key} task={t} open={open === t.item.key} onOpen={() => { setOpen(t.item.key); setFixError(''); }}
                      edit={review.edits[t.item.key] || ''} setEdit={(v) => setReview((r) => (r ? { ...r, edits: { ...r.edits, [t.item.key]: v } } : r))}
                      solved={review.solved.includes(t.item.key)} verdict={review.checks[t.item.key]}
                      checking={checking === t.item.key} error={open === t.item.key ? fixError : ''} onCheck={() => check(t)}
                      onHelp={t.plan ? () => helpFix(prompt, [chain], t.plan!, text) : undefined} onClose={() => { setOpen(null); setFixError(''); }} />
                  ))}
                </div>
              </div>
            </SidePanel>
            <SidePanel on={chat}>
              <TranslatorChat onClose={() => setChat(false)} />
            </SidePanel>
          </>
        }
      />
    </div>
  );
}
