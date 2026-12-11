'use client';

import { useState, type ReactNode } from 'react';
import type { Prompt } from '@/content/prompts';
import { CL, CL_CIRC } from '../chainlab/constants';
import type { Chain } from '../chainlab/types';
import { ClIcon, ClLabel, PromptText, toolbarBtn } from '../chainlab/ui/primitives';
import { ChainEditor, miniBtn } from '../coach/ChainEditor';
import { CoachGrid, SidePanel } from '../coach/CoachGrid';
import { isPhone } from '@/lib/phone';
import { TranslatorChat } from '../coach/TranslatorChat';
import { primaryBtn } from '../coach/ui';
import { useCoach, type CheckResult } from '../coach/useCoach';
import { useStepHelp } from '../../drill/StepHelp';
import { MAX_BODIES, MOVE, REBUT_HOW } from './direction';
import { chainIn, endOf, KIND_ASK, kindOf, middleOf, newBody, questionOf, startOf, withEnds, withMiddle } from './model';
import { Chip } from '@/components/base/badges/chip';
import { ProBeam } from '@/components/ui/pro-beam';
import { ThinkingLoader } from '@/components/ui/thinking-loader';
import { refreshAllowance, useLeft } from '../../pro/allowance';
import { LimitCard } from '../../pro/LimitCard';
import { aiErrorText, postAi } from '../../shared/ai/request';
import { ENDS } from '../coach/ends';

export interface BuildProps {
  prompt: Prompt;
  chains: Chain[];
  setChains: (fn: (cs: Chain[]) => Chain[]) => void;
  checks: Record<string, CheckResult>;
  setCheck: (id: string, r: CheckResult | null) => void;
  toolbarLeft: ReactNode;
  /** The essay already has text, a review or a guided round: "Viết bài" goes straight there. */
  started: boolean;
  /** To ② Viết bài; a first visit says how the student wants to write. */
  onNext: (mode?: 'free' | 'guided') => void;
  /** Started as "Viết có hướng dẫn": "Viết bài" goes straight to guided writing, no choice to make. */
  guidedOnly?: boolean;
  /** Chains from ① Chọn hướng bài: "Thêm mạch ý" adds one more to the verdict question (missing on directions built before it). */
  addExtra?: () => void;
}

const addBtn = { ...miniBtn, height: 36, borderRadius: 10, border: '1px solid var(--color-border-button-default)', boxShadow: 'var(--shadow-xs)', padding: '0 12px', fontSize: 14, fontWeight: 500 } as const;

/** A chain is ready for writing when both ends and at least one middle step are there. */
export const isReady = (c: Chain) => (c.built !== false || !!c.role) && !!startOf(c).trim() && !!endOf(c).trim() && middleOf(c).some((s) => s.trim());
export const NEED = 2;

/** Tiny pictures on the two choices: lines of text, and a sentence half typed over first-letter hints. */
const picFree = (
  <span aria-hidden="true" style={{ height: 72, borderRadius: 10, background: '#F7F6F2', border: '1px solid #E5E5E5', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 6, padding: '0 12px' }}>
    {[86, 70, 78].map((w) => <span key={w} style={{ height: 7, borderRadius: 4, background: '#E3E1D8', width: w + '%' }} />)}
  </span>
);
const tok = (t: string, ok: boolean) => <span key={t} style={{ border: '1px solid ' + (ok ? '#BFE0B5' : '#E5E5E5'), background: ok ? '#EDF7EA' : '#fff', borderRadius: 5, fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12, color: ok ? '#2D6E1E' : '#737373', padding: '2px 6px' }}>{t}</span>;
const picGuided = (
  <span aria-hidden="true" style={{ height: 72, borderRadius: 10, background: '#F7F9FD', border: '1px solid #DCE7F7', display: 'flex', alignItems: 'center', alignContent: 'center', flexWrap: 'wrap', gap: 5, padding: '0 12px' }}>
    {tok('Many', true)}{tok('new', true)}{tok('p******', false)}{tok('h***', false)}{tok('n****', false)}
  </span>
);

function ModeDialog({ onPick, onClose }: { onPick: (m: 'free' | 'guided') => void; onClose: () => void }) {
  const [mode, setMode] = useState<'free' | 'guided'>('guided');
  const opt = (m: 'free' | 'guided', pic: ReactNode, title: string, text: string) => (
    <button type="button" className="cl-btn" onClick={() => setMode(m)} aria-pressed={mode === m}
      style={{ flex: 1, textAlign: 'left', borderRadius: 14, border: '1px solid ' + (mode === m ? '#2F62C4' : '#E5E5E5'), boxShadow: mode === m ? '0 0 0 3px #EEF3FC' : 'none', background: '#fff', padding: 14, display: 'flex', flexDirection: 'column', gap: 6, transition: 'border-color .15s, box-shadow .15s' }}>
      {pic}
      <b style={{ marginTop: 6, fontFamily: CL.sans, fontSize: 15, fontWeight: 600, color: CL.ink }}>{title}</b>
      <span style={{ fontFamily: CL.sans, fontSize: 12.5, lineHeight: 1.55, color: CL.ink5 }}>{text}</span>
    </button>
  );
  return (
    <div role="dialog" aria-modal="true" aria-label="Chọn cách viết" onClick={onClose} onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}
      style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(20,20,19,.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: 640, maxWidth: '100%', boxSizing: 'border-box', background: '#fff', borderRadius: 20, padding: '28px 28px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <p style={{ margin: 0, fontFamily: CL.sans, fontSize: 17, fontWeight: 600, lineHeight: 1.4, color: CL.ink }}>Mạch ý đã xong. Bạn muốn viết thế nào?</p>
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          {opt('free', picFree, 'Tự viết', 'Viết cả bài với mạch ý nằm cạnh, rồi nộp để chấm theo bốn tiêu chí.')}
          {opt('guided', picGuided, 'Viết có hướng dẫn', 'Viết từng câu theo mạch ý của bạn. Mỗi câu có gợi ý cấu trúc và từ vựng; vẫn bí thì bật gợi ý chi tiết.')}
        </div>
        <button type="button" autoFocus className="cl-btn cl-primary" onClick={() => onPick(mode)} style={{ ...primaryBtn, height: 46, justifyContent: 'center' }}>Bắt đầu viết</button>
      </div>
    </div>
  );
}

const arrow = (
  <svg aria-hidden="true" viewBox="0 0 36 12" style={{ width: 36, height: 12, alignSelf: 'center', overflow: 'visible' }}>
    <line x1="1" y1="6" x2="29" y2="6" stroke={CL.ink6} strokeWidth="1.5" />
    <path d="M27 1.5 L35 6 L27 10.5 Z" fill={CL.ink6} />
  </svg>
);

const box = (dashed: boolean, filled: boolean): React.CSSProperties => ({
  minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6, padding: '12px 14px', borderRadius: 10,
  ...(dashed ? { border: '1px solid ' + (filled ? 'var(--color-border-button-hover)' : 'var(--color-border-button-default)'), background: '#fff', boxShadow: 'var(--shadow-xs)' } : { border: '1px solid ' + CL.ink1, background: CL.panel }),
});

/** The end box's "Gợi ý": a question to think with, and the answer behind "Xem đáp án". `given`: the other end it was asked for (a new one makes it stale). */
type EndHint = { given: string } & ({ state: 'loading' } | { state: 'error'; error: string } | { state: 'done'; q: string; answer: string; shown?: boolean });
const END_PHASES = ['Đang đọc đề', 'Đang nghĩ câu hỏi'];
const hintBtn: React.CSSProperties = { ...miniBtn, boxShadow: 'none', background: '#EEF3FC', color: '#2F62C4' };
const answerLink: React.CSSProperties = { border: 'none', background: 'none', padding: '2px 0', cursor: 'pointer', fontFamily: CL.sans, fontSize: 12.5, fontWeight: 500, color: '#2F62C4' };
const smallTag = (bg: string, fg: string): React.CSSProperties => ({ borderRadius: 5, padding: '2px 6px', background: bg, color: fg, fontFamily: CL.sans, fontSize: 12, fontWeight: 500 });

const fieldStyle: React.CSSProperties = { display: 'block', width: '100%', resize: 'none', border: 'none', outline: 'none', background: 'transparent', padding: 0, fontFamily: CL.serif, fontSize: 15, lineHeight: 1.55, color: CL.ink8 };

/** One body paragraph's chain: two boxes until built, then the line with its middle. */
/** A job that has an opposite (Làm được ⇄ Không làm được…): both shown, the current one lit; picking the other switches it. */
function BodyCard({ prompt, chain, num, canDelete, onChange, onDelete, check, onCheck, focused, onFocus, active, onPick, nav }: {
  nav?: { onPrev?: () => void; onNext: () => void; label: string; off?: boolean };
  prompt: Prompt; chain: Chain; num: number; canDelete: boolean; onChange: (c: Chain) => void; onDelete: () => void;
  check: CheckResult | null; onCheck: (r: CheckResult | null) => void; focused: boolean; onFocus: () => void; active: number | null; onPick: (k: number | null) => void;
}) {
  const kind = kindOf(prompt, chain), q = questionOf(prompt, chain), info = KIND_ASK[kind];
  const coach = useCoach(prompt.id, chainIn(prompt, chain), check, onCheck, (split) => onChange(withMiddle(chain, split)));
  // The first Kiểm tra of a mạch ý takes one of the week's new mạch ý; a recheck doesn't.
  const chainOut = useLeft('chain') === 0 && !coach.result;
  const { steps: _steps, ...base } = chainIn(prompt, chain); // eslint-disable-line @typescript-eslint/no-unused-vars
  /** Same per-step help as Phát triển ý: "Gợi ý" (a guiding question as the placeholder + phrases), then rewording after Enter. */
  const help = useStepHelp(prompt.id, base, middleOf(chain).length ? middleOf(chain) : [''], '');
  const mine = chain.mine || 'start';
  const isWay = chain.role?.id === 'way';
  const start = startOf(chain), end = endOf(chain);
  const ready = !!(start.trim() && end.trim());
  const middle = middleOf(chain);
  const filled = middle.filter((s) => s.trim()).length;
  /** Built in this visit: the editor opens with the cursor in the first step. */
  const [justBuilt, setJustBuilt] = useState(false);
  const build = () => { if (ready) { setJustBuilt(true); onChange({ ...withMiddle(chain, middle.length ? middle : ['']), built: true }); } };
  const setEnd = (which: 'start' | 'end', v: string) => onChange(withEnds(chain, which === 'start' ? v : start, which === 'end' ? v : end));
  const notes = coach.fresh && coach.result ? coach.result.placed : [];
  const multi = prompt.questions.length > 1;
  /** Viết có hướng dẫn: the job ① Chọn hướng bài gave this mạch ý, in place of the generic question. */
  const role = chain.role ? MOVE[chain.role.id as keyof typeof MOVE] || MOVE.reason : null;
  /** Under a direction, the box asks for the side the mạch ý is on (benefit / drawback), in the prompt's words when the wording has them. */
  const toneAsk = chain.role && !isWay && chain.role.id !== 'rebut' ? chain.role.ph || (chain.tone === 'benefit' ? 'Lợi ích này tác động tới ai, cụ thể là gì?' : chain.tone === 'cost' ? 'Tác hại này ảnh hưởng tới ai, cụ thể là gì?' : '') : '';
  const [endHint, setEndHint] = useState<EndHint | null>(null);
  /** Phản bác: which way the other side's point can be wrong the student picked; it only changes the question in the box. */
  const [how, setHow] = useState(-1);
  const clean = !!coach.result && ((coach.fresh && coach.result.placed.length === 0) || coach.allFixed);
  const askEnd = async (which: 'start' | 'end') => {
    const given = which === 'start' ? end : start;
    setEndHint({ given, state: 'loading' });
    try {
      const r = await postAi<{ q: string; answer: string }>('end-hint', { promptId: prompt.id, chain: chainIn(prompt, chain), which, role: chain.role?.text || '' });
      setEndHint({ given, state: 'done', q: r.q, answer: r.answer });
      refreshAllowance();
    } catch (e) {
      setEndHint({ given, state: 'error', error: aiErrorText(e) });
    }
  };

  const endBox = (which: 'start' | 'end', inline = false) => {
    const isMine = which === mine;
    const value = which === 'start' ? start : end;
    const h = isMine && endHint && endHint.given === (which === 'start' ? end : start) ? endHint : null;
    const hintQ = h?.state === 'done' && !h.shown ? h.q : '';
    /** The answer is in the box, untouched: tagged like the end that came from the prompt. */
    const isAnswer = h?.state === 'done' && !!h.shown && value.trim() === h.answer;
    return (
      <div className={isMine && !inline ? 'cl-field' : undefined} style={inline ? { display: 'flex', flexDirection: 'column', gap: 6 } : box(isMine, !!value.trim())}>
        {(!inline || isAnswer || (!isMine && !isWay)) && <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {!inline && <ClLabel color={isMine ? CL.ink : CL.ink5}>{ENDS[kind][which]}</ClLabel>}
          {!isMine && !isWay && <span style={smallTag('#E4F5FA', '#17667A')}>Gợi ý từ đề</span>}
          {isAnswer && <span style={smallTag('#EEF3FC', '#2F62C4')}>Đáp án gợi ý</span>}
        </span>}
        <textarea className="co-ta" value={value} rows={1} autoFocus={isMine && !value} aria-label={ENDS[kind][which]} placeholder={isMine || isWay ? hintQ || (chain.role?.id === 'rebut' && how >= 0 ? REBUT_HOW[how].ph : which === 'end' && isWay ? 'Vấn đề mà giải pháp này giải quyết là gì?' : toneAsk || info.ph) : ''}
          onChange={(e) => setEnd(which, e.target.value)} onFocus={onFocus}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (inline) { if (ready) document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Bước 1"]')?.focus(); } else build(); } }}
          style={inline ? { ...fieldStyle, padding: '8px 10px', borderRadius: 8, border: '1px solid ' + (isMine ? CL.ink2 : CL.ink1), background: isMine ? '#fff' : CL.panel } : fieldStyle} />
        {isMine && (h?.state === 'loading' ? <ThinkingLoader size="sm" phases={END_PHASES} interval={1800} />
          : h?.state === 'done' && !h.shown ? (
            <span className="co-unfold" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {value.trim() && <span style={{ fontFamily: CL.sans, fontSize: 13, lineHeight: 1.5, color: CL.ink5 }}>{h.q}</span>}
              <button type="button" className="cl-btn" style={{ ...answerLink, alignSelf: 'flex-start' }} onClick={() => { setEndHint({ ...h, shown: true }); setEnd(which, h.answer); }}>Xem đáp án</button>
            </span>
          ) : !isAnswer && (
            <span style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 2 }}>
              <ProBeam><button type="button" className="cl-btn" onClick={() => askEnd(which)} style={hintBtn}>Gợi ý</button></ProBeam>
              {h?.state === 'error' && h.error && <span style={{ fontFamily: CL.sans, fontSize: 12, fontWeight: 500, color: CL.redText }}>{h.error}</span>}
            </span>
          ))}
        {isMine && h?.state === 'error' && !h.error && <LimitCard kind="hint" style={{ marginTop: 8 }} />}
      </div>
    );
  };

  const rebutChips = chain.role?.id === 'rebut' ? (
              <div style={{ marginBottom: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <ClLabel>Bạn muốn chỉ ra điều gì?</ClLabel>
                <span style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {REBUT_HOW.map((h, k) => (
                    <button key={h.name} type="button" className="cl-btn" aria-pressed={how === k} onClick={() => setHow(how === k ? -1 : k)}
                      style={{ height: 30, padding: '0 11px', borderRadius: 8, border: '1px solid ' + (how === k ? '#2F62C4' : CL.ink2), background: how === k ? '#EEF3FC' : '#fff', color: how === k ? '#2F62C4' : CL.ink7, fontFamily: CL.sans, fontSize: 13, fontWeight: 500, cursor: 'pointer' }}>{h.name}</button>
                  ))}
                </span>
              </div>
            ) : null;

  /** Viết có hướng dẫn: one screen. Both ends and the steps are on the chain; the steps open once both ends are written. */
  const single = !!chain.role;
  return (
    <section onFocusCapture={onFocus} style={{ flexShrink: 0, borderRadius: 12, border: '1px solid ' + CL.border, background: '#fff', overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 56, padding: '0 14px 0 22px', borderBottom: '1px solid ' + CL.ink1 }}>
        <span style={{ flexShrink: 0, fontFamily: CL.sans, fontSize: 14.5, fontWeight: 600, color: CL.ink }}>Mạch ý {num}</span>
        {role ? <>
          <span style={{ flexShrink: 0, borderRadius: 6, padding: '2px 8px', background: role.soft, color: role.fg, fontFamily: CL.sans, fontSize: 12, fontWeight: 500 }}>{chain.role!.tag}</span>
          <span title={chain.role!.text} style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: CL.sans, fontSize: 13.5, color: CL.ink7 }}>{chain.role!.text}</span>
        </> : <Chip variant="caption" color="gray">{multi ? CL_CIRC[q.n - 1] + ' ' : ''}{info.chip}</Chip>}
        {canDelete && <button type="button" className="cl-btn cl-del" onClick={onDelete} aria-label={'Xoá mạch ý ' + num} style={{ marginLeft: 'auto', flexShrink: 0, width: 30, height: 30, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: CL.ink3 }}><ClIcon name="trash" size={14} /></button>}
      </div>

      {!chain.built && !single ? (
        <>
          <div style={{ padding: '20px 24px 18px' }}>
            {!role && <p style={{ margin: '0 0 14px', fontFamily: CL.sans, fontSize: 14, lineHeight: 1.55, color: CL.ink7 }}>{info.ask}{q.q && prompt.questions.length > 1 ? <span style={{ color: CL.ink4 }}> · {q.q}</span> : null}</p>}
            {rebutChips}
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 36px minmax(0,1fr)', alignItems: 'stretch' }}>
              {endBox('start')}
              {arrow}
              {endBox('end')}
            </div>
          </div>
          <div style={{ borderTop: '1px solid ' + CL.ink1, background: CL.panel, padding: '12px 22px', display: 'flex', alignItems: 'center', gap: 10 }}>
            {nav?.onPrev && <button type="button" className="cl-btn cl-link" onClick={nav.onPrev} style={{ ...miniBtn, border: 'none', background: 'transparent', color: CL.ink5 }}><ClIcon name="left" size={12} />Mạch ý trước</button>}
            <button type="button" className="cl-btn cl-primary" onClick={build} disabled={!ready} style={{ ...miniBtn, background: undefined, boxShadow: undefined, marginLeft: 'auto', border: 'none', color: '#fff', opacity: ready ? 1 : 0.3 }}>Dựng mạch ↵</button>
          </div>
        </>
      ) : (
        <>
          <div style={{ padding: '18px 26px 12px 26px' }}>
            {single && rebutChips && <div style={{ margin: '0 0 12px' }}>{rebutChips}</div>}
            <ChainEditor autoFocusFirst={justBuilt}
              start={start} end={end}
              {...(single ? { firstQuestion: chain.role?.q, startNode: endBox('start', true), endNode: endBox('end', true), locked: ready ? undefined : 'Điền hai đầu của mạch ý trước' } : {})}
              startLabel={ENDS[kind].start}
              endLabel={ENDS[kind].end}
              steps={middle.length ? middle : ['']} setSteps={(m) => onChange(withMiddle(chain, m))}
              notes={notes} active={focused ? active : null} onPick={(k) => { onFocus(); onPick(k); }}
              hint={coach.hint} asking={coach.asking} onHint={coach.askHint} onCloseHint={coach.closeHint} hideHint
              stepQuestion={help.stepQuestion} onSubmitStep={help.onSubmitStep} belowStep={single && !ready ? undefined : help.belowStep}
              helper={coach.error}
              check={{ result: coach.result, fresh: coach.fresh, checking: coach.checking, busy: coach.noteBusy, miss: coach.noteMiss, onStepEnter: (k, now) => coach.checkStep(k, now) }}
              checking={coach.checking} clean={clean}
            />
            {coach.locked === 'hint' && <LimitCard kind="hint" style={{ marginTop: 12 }} />}
            {chainOut && <LimitCard kind="chain" style={{ marginTop: 12 }} />}
          </div>
          <div style={{ borderTop: '1px solid ' + CL.ink1, background: CL.panel, padding: '10px 22px', display: 'flex', alignItems: 'center', gap: 8 }}>
            {nav?.onPrev && <button type="button" className="cl-btn cl-link" onClick={nav.onPrev} style={{ ...miniBtn, border: 'none', background: 'transparent', color: CL.ink5 }}><ClIcon name="left" size={12} />Mạch ý trước</button>}
            {!single && <button type="button" className="cl-btn cl-link" onClick={() => onChange({ ...chain, built: false })} style={{ ...miniBtn, border: 'none', background: 'transparent', color: CL.ink5 }}>Đổi hai đầu</button>}
            {coach.result && !coach.fresh && <span style={{ fontFamily: CL.sans, fontSize: 11.5, color: CL.ink4 }}>Bạn đã sửa mạch ý sau lần kiểm tra trước.</span>}
            <ProBeam className="ml-auto"><button type="button" className="cl-btn cl-add" onClick={() => { onFocus(); onPick(null); coach.runCheck(); }} disabled={!filled || coach.checking || coach.fresh || chainOut}
              style={{ ...miniBtn, marginLeft: 'auto', color: CL.ink, opacity: !filled || coach.checking || coach.fresh || chainOut ? 0.4 : 1 }}>{coach.checking ? 'Đang kiểm tra…' : coach.result ? 'Kiểm tra lại' : 'Kiểm tra mạch'}</button></ProBeam>
            {nav && (() => {
              const off = !isReady(chain) || !!nav.off;
              return <button type="button" className={'cl-btn ' + (clean ? 'cl-primary' : 'cl-add')} onClick={nav.onNext} disabled={off}
                style={clean ? { ...primaryBtn, opacity: off ? 0.4 : 1 } : { ...addBtn, opacity: off ? 0.4 : 1 }}>{nav.label}<ClIcon name="right" size={13} /></button>;
            })()}
          </div>
        </>
      )}
    </section>
  );
}

/** One body in the frame beside the mạch ý being built: done ones show their line, the one in hand is blue, the rest only their job. */
function FrameCard({ chain, num, state, locked, onOpen }: { chain: Chain; num: number; state: 'done' | 'now' | 'later'; locked?: boolean; onOpen: () => void }) {
  const role = chain.role ? MOVE[chain.role.id as keyof typeof MOVE] || MOVE.reason : null;
  const filled = [startOf(chain), ...middleOf(chain), endOf(chain)].some((x) => x.trim());
  const items = state === 'later' || (state === 'now' && !filled) ? [{ t: chain.role?.text || '', dot: CL.ink3, sq: false, strong: false }]
    : [startOf(chain), ...middleOf(chain).filter((x) => x.trim()), endOf(chain)].map((t, k, a) => ({ t, dot: k === 0 ? CL.green : k === a.length - 1 ? '#B8862B' : '#D4D4D4', sq: k === a.length - 1 && k > 0, strong: k === a.length - 1 && k > 0 })).filter((x) => x.t.trim());
  const now = state === 'now';
  return (
    <button type="button" className="cl-btn" onClick={onOpen} disabled={locked} aria-disabled={locked || undefined} style={{ flexShrink: 0, textAlign: 'left', padding: 0, borderRadius: 12, border: (now ? '1.5px solid #2F62C4' : state === 'later' ? '1px dashed ' + CL.ink2 : '1px solid ' + CL.ink2), background: now ? '#F7F9FD' : '#fff', opacity: locked ? 0.55 : state === 'later' ? 0.75 : 1, overflow: 'hidden', cursor: locked ? 'not-allowed' : 'pointer' }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px 10px 14px', borderBottom: '1px solid ' + (now ? '#DCE7F7' : CL.ink1) }}>
        <span style={{ fontFamily: CL.sans, fontSize: 13, fontWeight: 600, color: CL.ink }}>Thân bài {num}</span>
        {role && <span style={{ borderRadius: 6, padding: '2px 8px', background: role.soft, color: role.fg, fontFamily: CL.sans, fontSize: 12, fontWeight: 500 }}>{chain.role!.tag}</span>}
        {state === 'done' && <span aria-label="Đã dựng xong" style={{ marginLeft: 'auto', display: 'inline-flex', color: CL.green }}><ClIcon name="check" size={15} /></span>}
        {now && <span style={{ marginLeft: 'auto', fontFamily: CL.sans, fontSize: 12, fontWeight: 600, color: '#2F62C4' }}>Đang dựng</span>}
      </span>
      <span style={{ display: 'flex', flexDirection: 'column', padding: '10px 10px 12px' }}>
        {items.map((it, k) => (
          <span key={k} style={{ display: 'flex', gap: 10, alignItems: 'baseline', padding: '4px 6px' }}>
            <span style={{ width: 9, height: 9, flexShrink: 0, borderRadius: it.sq ? 2 : 99, background: it.dot }} />
            <span style={{ fontFamily: CL.sans, fontSize: 13, lineHeight: 1.5, fontWeight: it.strong ? 600 : 400, color: it.strong ? '#B33A1A' : state === 'later' ? CL.ink5 : CL.ink7 }}>{it.t}</span>
          </span>
        ))}
      </span>
    </button>
  );
}

/** ① Dựng mạch: the prompt, then one chain card per body paragraph. Right: the chosen chain's notes and the translator. */
export function BuildScreen({ prompt, chains, setChains, checks, setCheck, toolbarLeft, started, onNext, guidedOnly, addExtra }: BuildProps) {
  // Viết có hướng dẫn keeps the translator shut until asked for; the older build screen opens it on a desktop.
  const [chat, setChat] = useState(() => !isPhone() && !chains.some((c) => !!c.role));
  const [picking, setPicking] = useState(false);
  /** Chains built from ① Chọn hướng bài: their number is set by the direction, and every one of them is needed. */
  const fromDirection = chains.some((c) => !!c.role);
  /** From ① Chọn hướng bài the guided essay is written from every mạch ý, so all of them are needed (at least two). */
  const need = fromDirection ? Math.max(NEED, chains.length) : NEED;
  const ready = chains.filter(isReady).length;
  const canWrite = started || ready >= need;
  const [focus, setFocus] = useState<string | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const update = (c: Chain) => setChains((cs) => cs.map((x) => (x.id === c.id ? c : x)));
  const remove = (id: string) => setChains((cs) => cs.filter((x) => x.id !== id));
  const add = (n: number) => setChains((cs) => [...cs, newBody(prompt, prompt.questions.find((q) => q.n === n) || prompt.questions[0], cs)]);
  const focused = chains.find((c) => c.id === focus) || null;
  const multi = prompt.questions.length > 1;
  /** Viết có hướng dẫn: one mạch ý at a time, the whole frame beside it. */
  const [at, setAt] = useState(0);
  const idx = Math.min(at, chains.length - 1);
  /** One mạch ý at a time: a later one opens only when every one before it is built. */
  const firstOpen = chains.findIndex((c) => !isReady(c));
  const lockedAt = (i: number) => firstOpen >= 0 && i > firstOpen;
  const go = () => (started ? onNext() : guidedOnly ? onNext('guided') : setPicking(true));


  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: 1560, margin: '0 auto', padding: '24px 32px 24px' }}>
      <div className="tb-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, minHeight: 42, paddingBottom: 12 }}>
        {toolbarLeft}
        <div className="tb-right tb-split" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button type="button" className="cl-btn" onClick={() => setChat(!chat)} aria-pressed={chat} style={toolbarBtn(chat)}>Dịch</button>
          <button type="button" className="cl-btn cl-primary" onClick={() => (started ? onNext() : guidedOnly ? onNext('guided') : setPicking(true))} disabled={!canWrite}
            title={canWrite ? '' : (fromDirection ? 'Dựng xong cả ' + need : 'Dựng xong ít nhất ' + need) + ' mạch ý (đủ hai đầu và ít nhất một bước ở giữa) để viết bài.'}
            style={{ ...primaryBtn, opacity: canWrite ? 1 : 0.4 }}>Viết bài<ClIcon name="right" size={13} /></button>
        </div>
      </div>
      {picking && <ModeDialog onClose={() => setPicking(false)} onPick={(m) => { setPicking(false); onNext(m); }} />}

      <CoachGrid
        drawer
        open={chat}
        wide={fromDirection}
        main={fromDirection ? (
        <main className="co-col co-write3" style={{ minWidth: 0 }}>
          <aside aria-label="Đề bài và khung bài" style={{ minHeight: 0, display: 'flex', flexDirection: 'column', borderRadius: 12, border: '1px solid ' + CL.border, background: '#fff', overflow: 'hidden' }}>
            <PromptText text={prompt.text} reqs={prompt.reqs} style={{ padding: '18px 20px 16px', borderBottom: '1px solid ' + CL.ink1 }} />
            <div className="cl-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '14px 16px 18px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <ClLabel>Khung bài của bạn</ClLabel>
              <div style={{ flexShrink: 0, borderRadius: 10, border: '1px dashed ' + CL.ink2, padding: '9px 12px', fontFamily: CL.sans, fontSize: 12, color: CL.ink4 }}>Mở bài · không cần mạch ý</div>
              {chains.map((c, i) => <FrameCard key={c.id} chain={c} num={i + 1} state={i === idx ? 'now' : isReady(c) ? 'done' : 'later'} locked={lockedAt(i)} onOpen={() => { if (!lockedAt(i)) setAt(i); }} />)}
              <div style={{ flexShrink: 0, borderRadius: 10, border: '1px dashed ' + CL.ink2, padding: '9px 12px', fontFamily: CL.sans, fontSize: 12, color: CL.ink4 }}>Kết bài · không cần mạch ý</div>
              {addExtra && chains.length < MAX_BODIES && <button type="button" className="cl-btn cl-add" onClick={() => { addExtra(); setAt(chains.length); }} style={{ ...addBtn, alignSelf: 'flex-start' }}><ClIcon name="plus" size={11} />Thêm mạch ý</button>}
            </div>
          </aside>
          <div className="cl-scroll" style={{ minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12, paddingBottom: 24 }}>
            <div role="group" aria-label="Tiến độ" style={{ flexShrink: 0, display: 'flex', gap: 6 }}>
              {chains.map((c, i) => <button key={c.id} type="button" className="cl-btn" onClick={() => setAt(i)} disabled={lockedAt(i)} aria-label={'Mạch ý ' + (i + 1) + (lockedAt(i) ? ', chưa mở' : isReady(c) ? ', đã dựng' : '')} aria-current={i === idx || undefined}
                style={{ flex: 1, height: 22, padding: 0, border: 'none', background: 'none', cursor: lockedAt(i) ? 'default' : 'pointer', display: 'flex', alignItems: 'center' }}><span style={{ width: '100%', height: 6, borderRadius: 3, background: i === idx ? '#2F62C4' : isReady(c) ? '#2D881A' : CL.ink2 }} /></button>)}
            </div>
            {chains.slice(idx, idx + 1).map((c) => (
              <BodyCard key={c.id} prompt={prompt} chain={c} num={idx + 1} canDelete={chains.length > 1}
                onChange={update} onDelete={() => { remove(c.id); setAt(Math.max(0, idx - 1)); }}
                check={checks[c.id] || null} onCheck={(r) => { setCheck(c.id, r); setFocus(c.id); setActive(null); }}
                focused={focus === c.id} onFocus={() => { if (focus !== c.id) { setFocus(c.id); setActive(null); } }}
                active={active} onPick={(k) => { setActive(k); }}
                nav={{ onPrev: idx > 0 ? () => setAt(idx - 1) : undefined, onNext: idx < chains.length - 1 ? () => setAt(idx + 1) : go, label: idx < chains.length - 1 ? 'Mạch ý tiếp theo' : 'Viết bài', off: idx === chains.length - 1 && !canWrite }} />
            ))}
          </div>
        </main>
        ) : (
        <main className="co-col cl-scroll" style={{ minWidth: 0, overflowY: 'auto', gap: 16, paddingBottom: 24 }}>
          <PromptText text={prompt.text} reqs={prompt.reqs} style={{ flexShrink: 0, background: '#fff' }} />
          {chains.map((c, i) => (
            <BodyCard key={c.id} prompt={prompt} chain={c} num={i + 1} canDelete={chains.length > 1}
              onChange={update} onDelete={() => remove(c.id)}
              check={checks[c.id] || null} onCheck={(r) => { setCheck(c.id, r); setFocus(c.id); setActive(null); }}
              focused={focus === c.id} onFocus={() => { if (focus !== c.id) { setFocus(c.id); setActive(null); } }}
              active={active} onPick={(k) => { setActive(k); }} />
          ))}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {prompt.questions.map((q) => (
              <button key={q.n} type="button" className="cl-btn cl-add" onClick={() => add(q.n)} style={addBtn}>
                <ClIcon name="plus" size={11} />Thêm mạch ý{multi ? ' · ' + CL_CIRC[q.n - 1] + ' ' + KIND_ASK[kindOf(prompt, { q: q.n } as Chain)].chip.toLowerCase() : ''}
              </button>
            ))}
          </div>
        </main>
        )}
        side={
          <>
            <SidePanel on={chat} grow={2}>
              <TranslatorChat onClose={() => setChat(false)} />
            </SidePanel>
          </>
        }
      />
    </div>
  );
}
