'use client';

import { useEffect, useRef, useState } from 'react';
import { refreshAllowance } from '../../pro/allowance';
import { LIMIT_CARD, ProLink, ringStyle } from '../../pro/LimitCard';
import type { Prompt } from '@/content/prompts';
import type { GuidedSentence } from '@/lib/ai/guided-essay';
import { SignedOutError, type EssayState } from '../../attempts/store';
import { aiErrorText, AiRequestError, postAi } from '../../shared/ai/request';
import { CL } from '@/core/chain/constants';
import type { Chain } from '@/core/chain/types';
import { primaryBtn } from '@/features/task2/chain-coach/ui';
import type { EssaySection } from '@/features/task2/grading/scoring';
import { chunkSpans, hint, wordStates, words as splitWords } from '@/core/essay/matching';
import { Skeleton } from '@/components/ui/skeleton/skeleton';
import { ThinkingLoader } from '@/components/ui/thinking-loader';
import { trackOnce } from '@/lib/track';
import { LitArea } from './write/LitArea';

const Bone = ({ w = '100%', h = 11 }: { w?: number | string; h?: number }) => <Skeleton shape="text" style={{ width: w, height: h }} />;

/** While the sentences are being written: the shape of the first sentence card and the box under it. */
function GuidedBone({ phases = ['Đang đọc mạch ý', 'Đang soạn từng câu', 'Đang chọn từ vựng'] }: { phases?: string[] }) {
  return (
    <div style={{ padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <span style={{ alignSelf: 'flex-start' }}><ThinkingLoader phases={phases} interval={2200} /></span>
      <div className="co-skel-in" style={{ borderRadius: 12, border: '1px solid #DCE7F7', background: '#F7F9FD', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span style={{ display: 'flex', gap: 8 }}><Bone w={64} /><Bone w="45%" h={13} /></span>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 7 }}><Bone w={56} /><Bone w="88%" h={14} /><Bone w="62%" h={14} /></span>
        <span style={{ display: 'flex', gap: 6 }}><Bone w={84} h={26} /><Bone w={108} h={26} /><Bone w={72} h={26} /></span>
      </div>
      <div className="co-skel-in" style={{ height: 84, borderRadius: 12, border: '1px solid ' + CL.ink1 }} />
    </div>
  );
}

const label: React.CSSProperties = { fontFamily: CL.sans, fontSize: 12, fontWeight: 500, color: CL.ink5 };
const nowrap: React.CSSProperties = { whiteSpace: 'nowrap', flexShrink: 0 };
const ghostBtn: React.CSSProperties = { whiteSpace: 'nowrap', height: 36, padding: '0 12px', borderRadius: 10, border: '1px solid rgba(0,0,0,.12)', background: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,.05)', fontFamily: CL.sans, fontSize: 14, fontWeight: 500, color: CL.ink };
const linkBtn: React.CSSProperties = { whiteSpace: 'nowrap', height: 36, padding: '0 10px', border: 'none', background: 'none', fontFamily: CL.sans, fontSize: 14, fontWeight: 500, color: CL.ink5 };

/** The khung as written: joining words and "…". An older plan's [S]-style slots read as "…" too. */
const roughOf = (frame: string) => frame.replace(/\[[^\]]*\]/g, '…').replace(/\s+/g, ' ').trim();
const vocabChip: React.CSSProperties = { borderRadius: 8, padding: '5px 10px', background: '#fff', boxShadow: '0 0 0 1px rgba(0,0,0,.1), 0 1px 2px rgba(0,0,0,.05)', fontFamily: CL.sans, fontSize: 13, fontWeight: 500, color: CL.ink7, whiteSpace: 'nowrap' };

function VocabRow({ vocab }: { vocab: string[] }) {
  if (!vocab.length) return null;
  return (
    <span style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <span style={label}>Từ vựng chính</span>
      <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{vocab.map((v) => <span key={v} style={vocabChip}>{v}</span>)}</span>
    </span>
  );
}

/** The student's chains, sent without the drill's check data. */
const chainsOut = (chains: Chain[]) => chains.map(({ check, ...c }) => c); // eslint-disable-line @typescript-eslint/no-unused-vars

/** `sentence`: the drill's statement; the plan is then one paragraph from its chain. */
export function useGuidedPlan(prompt: Prompt, chains: Chain[], essay: EssayState, setEssay: (fn: (e: EssayState) => EssayState) => void, sentence?: string, stance = '') {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const g = essay.guided;
  const load = async () => {
    if (loading) return;
    setLoading(true); setError('');
    try {
      const ready = chains.filter((c) => c.steps.slice(1, -1).some((s) => s.trim()));
      const r = await postAi<{ sentences: GuidedSentence[] }>('guided-plan', { promptId: prompt.id, chains: chainsOut(ready), stance, ...(sentence ? { sentence } : {}) });
      if (!r.sentences?.length) throw new AiRequestError('bad_output');
      setEssay((e) => (e.guided ? { ...e, guided: { ...e.guided, plan: r.sentences, at: 0 } } : e));
      if (!sentence) refreshAllowance();
    } catch (e) {
      if (e instanceof SignedOutError) { location.href = '/login?next=' + encodeURIComponent(location.pathname); return; }
      // This month's Viết có hướng dẫn is used up: the writer shows the Pro card (see GuidedWriter).
      setError(e instanceof AiRequestError && e.code === 'limit' && e.kind === 'guided' ? LIMIT_CARD.guided.title : aiErrorText(e));
    }
    setLoading(false);
  };
  useEffect(() => { if (g && !g.done && !g.plan) load(); }, [!!g, g?.plan]); // eslint-disable-line react-hooks/exhaustive-deps
  return { error, loading, retry: load };
}

/**
 * "Viết có hướng dẫn": one sentence at a time from the sample built on the student's chains. Each sentence opens on
 * "Cấu trúc": what it says, a rough khung (joining words and "…") and the vocab; the student writes the whole sentence
 * in their own words. "Vẫn bí?"
 * steps that sentence down to "Chi tiết": the Vietnamese meaning, the first letter of each word and the vocab. Each finished sentence joins its paragraph's draft.
 */
export function GuidedWriter({ sections, essay, setEssay, plan, error, loading, retry, loadingPhases, noHandOver }: {
  sections: EssaySection[]; essay: EssayState; setEssay: (fn: (e: EssayState) => EssayState) => void;
  plan: GuidedSentence[] | null; error: string; loading: boolean; retry: () => void; loadingPhases?: string[];
  /** No "Tự viết phần còn lại": once a hint is chosen the student stays with it (Thử thách). */
  noHandOver?: boolean;
}) {
  const g = essay.guided!;
  const [typed, setTyped] = useState('');
  /** Words the student tapped to see in full (Chi tiết): one word at a time, never the whole sentence. */
  const [peek, setPeek] = useState<Set<number>>(new Set());
  const ta = useRef<HTMLTextAreaElement>(null);
  const at = g.at;
  useEffect(() => { ta.current?.focus(); }, [at]);
  // Viết có hướng dẫn: the sentence the student has reached (first, then halfway), and finishing.
  useEffect(() => {
    const n = plan?.length || 0;
    trackOnce('gstart:' + sections.map((s) => s.id).join(), 'guided_start');
    if (n && at >= n / 2) trackOnce('ghalf:' + sections.map((s) => s.id).join(), 'guided_half');
    if (g.done) trackOnce('gdone:' + sections.map((s) => s.id).join(), 'guided_done');
  }, [at, g.done]); // eslint-disable-line react-hooks/exhaustive-deps

  const handOver = () => setEssay((e) => (e.guided ? { ...e, guided: { ...e.guided, done: true } } : e));
  const setLevel = (level: 'frame' | 'detail') => setEssay((e) => (e.guided ? { ...e, guided: { ...e.guided, level } } : e));

  if (!plan) {
    return (
      <div style={error ? { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, textAlign: 'center' } : { flex: 1, display: 'flex', flexDirection: 'column' }}>
        {error === LIMIT_CARD.guided.title ? (
          <div role="status" style={{ ...ringStyle, maxWidth: 440 }}>
            <div style={{ background: '#fff', borderRadius: 10.5, padding: '18px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, fontFamily: CL.sans }}>
              <b style={{ fontSize: 14.5, fontWeight: 600, color: '#171717' }}>{LIMIT_CARD.guided.title}</b>
              <span style={{ fontSize: 13, lineHeight: 1.5, color: '#525252' }}>{LIMIT_CARD.guided.text}</span>
              <span style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <button type="button" className="cl-btn" onClick={handOver} style={ghostBtn}>Tự viết</button>
                <ProLink />
              </span>
            </div>
          </div>
        ) : error ? (
          <>
            <span role="alert" style={{ fontFamily: CL.sans, fontSize: 13, color: CL.redText }}>{error}</span>
            <span style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="cl-btn" onClick={retry} style={ghostBtn}>Thử lại</button>
              <button type="button" className="cl-btn" onClick={handOver} style={linkBtn}>Tự viết</button>
            </span>
          </>
        ) : (
          loading ? <GuidedBone phases={loadingPhases} /> : null
        )}
      </div>
    );
  }

  const s = plan[at];
  const sec = sections.find((x) => x.id === s.section);
  const last = at >= plan.length - 1;
  const detail = g.level === 'detail';
  const tokens = splitWords(s.en);
  const states = wordStates(s.en, typed);
  const ok = states.filter((x) => x.s === 'ok').length;
  // The meaning follows the typing: a chunk fades once its English words are right (or looked at); the one being written stands out.
  const spans = s.chunks ? chunkSpans(s.en, s.chunks) : null;
  const got = (i: number) => states[i]?.s === 'ok' || peek.has(i);
  const cursor = tokens.findIndex((_, i) => !got(i));
  // Chi tiết: every word typed right, or the ones still wrong were looked at.
  const canNext = detail ? ok === tokens.length || (!!typed.trim() && tokens.every((_, i) => states[i]?.s === 'ok' || peek.has(i))) : !!typed.trim();
  const next = () => {
    if (!canNext) return;
    // A sentence typed without its full stop gets one, so the paragraph doesn't run sentences together.
    const raw = typed.trim().replace(/[,;:\s]+$/, '');
    const text = /[.!?…]["”’)]?$/.test(raw) ? raw : raw + '.';
    // Cleared here, not in an effect after the render, so a key pressed right after Enter starts the new sentence.
    setTyped(''); setPeek(new Set());
    setEssay((e) => {
      if (!e.guided || e.guided.at !== at) return e;
      const prev = (e.drafts[s.section] || '').trim();
      return { ...e, drafts: { ...e.drafts, [s.section]: prev ? prev + ' ' + text : text }, guided: { ...e.guided, at: e.guided.at + 1, level: e.guided.letters ? 'detail' : 'frame', done: last ? true : e.guided.done } };
    });
  };

  // What has been written so far, paragraph by paragraph.
  // A paragraph cleared by hand keeps its box, so it can be typed in again.
  const written = sections.filter((x) => (essay.drafts[x.id] || '').trim() || (x.id in essay.drafts && plan.slice(0, at).some((q) => q.section === x.id)));

  return (
    <>
      <div className="cl-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {written.map((x) => (
          <div key={x.id} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={label}>{x.label}</span>
            {/* The sentences already written can be typed in too, like any essay in the app. */}
            <LitArea value={essay.drafts[x.id] || ''} onChange={(v) => setEssay((e) => ({ ...e, drafts: { ...e.drafts, [x.id]: v } }))} label={x.label} minHeight={26} rows={1} />
          </div>
        ))}

        <div data-tour="guided-frame" className="co-unfold" key={at} style={{ borderRadius: 12, border: '1px solid #DCE7F7', background: '#F7F9FD', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {detail ? (
            <>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={label}>{sec?.label} · nghĩa của câu · bấm một từ để xem cả từ</span>
                <span style={{ ...label, marginLeft: 'auto' }}>{ok}/{tokens.length} từ đúng</span>
              </span>
              <span style={{ fontFamily: CL.sans, fontSize: 15.5, fontWeight: 600, lineHeight: 1.6, color: CL.ink }}>
                {spans && s.chunks ? s.chunks.map((c, k) => {
                  const [a, b] = spans[k];
                  const done = Array.from({ length: b - a + 1 }, (_, j) => a + j).every(got);
                  const now = !done && cursor >= a && cursor <= b;
                  return <span key={k}>{k > 0 && ' '}<span style={{ opacity: done ? 0.3 : 1, background: now ? '#DCE7F7' : 'transparent', boxShadow: now ? '0 0 0 3px #DCE7F7' : 'none', borderRadius: 4, transition: 'opacity .25s, background-color .25s' }}>{c.vi}</span></span>;
                }) : s.vi}
              </span>
              <span style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                {tokens.map((w, i) => {
                  const st = states[i];
                  const good = st?.s === 'ok', bad = st?.s === 'bad';
                  const seen = peek.has(i);
                  return (
                    <button key={i} type="button" className="cl-btn" disabled={good || seen} aria-label={good || seen ? w : 'Xem từ thứ ' + (i + 1)}
                      onClick={() => { setPeek((p) => new Set(p).add(i)); ta.current?.focus(); }}
                      style={{ display: 'inline-block', borderRadius: 6, padding: '3px 8px', fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13, cursor: good || seen ? 'default' : 'pointer', border: '1px solid ' + (good ? '#BFE0B5' : bad ? '#F0C7BE' : '#E5E5E5'), background: good ? '#EDF7EA' : bad ? CL.redSoft : '#fff', color: good ? '#2D6E1E' : bad ? CL.redText : seen ? CL.ink8 : '#737373' }}>
                      {good || seen ? w : hint(w)}
                    </button>
                  );
                })}
              </span>
              <VocabRow vocab={s.vocab} />
            </>
          ) : (
            <>
              <span style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
                <span style={label}>{sec?.label}</span>
                <span style={{ fontFamily: CL.sans, fontSize: 14.5, fontWeight: 600, lineHeight: 1.5, color: CL.ink }}>{s.idea}</span>
              </span>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={label}>Khung câu</span>
                <span style={{ fontFamily: CL.serif, fontSize: 17, lineHeight: 1.6, color: '#2F62C4', wordSpacing: 2 }}>{roughOf(s.frame)}</span>
              </span>
              <VocabRow vocab={s.vocab} />
            </>
          )}
        </div>

        <textarea ref={ta} data-tour="guided-box" className="co-ta" value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Câu của bạn" placeholder={detail ? 'Gõ câu tiếng Anh của bạn…' : 'Viết cả câu bằng lời của bạn…'}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); next(); } }}
          style={{ flexShrink: 0, minHeight: 84, resize: 'none', border: '1px solid #77A1DD', borderRadius: 12, boxShadow: '0 0 0 3px #EEF3FC', outline: 'none', padding: '12px 14px', fontFamily: CL.serif, fontSize: 15, lineHeight: 1.6, color: CL.ink, background: '#fff', fieldSizing: 'content' } as React.CSSProperties} />
      </div>
      <div className="gd-foot" style={{ flexShrink: 0, padding: '12px 20px', borderTop: '1px solid ' + CL.ink1, background: CL.panel, display: 'flex', alignItems: 'center', gap: 8 }}>
        {!detail && <button type="button" className="cl-btn" onClick={() => setLevel('detail')} style={ghostBtn}>Vẫn bí? Gợi ý chi tiết</button>}
        {!noHandOver && <button type="button" className="cl-btn gd-own" onClick={handOver} style={linkBtn}>Tự viết phần còn lại</button>}
        <button type="button" className="cl-btn cl-primary" onClick={next} disabled={!canNext} style={{ ...primaryBtn, ...nowrap, marginLeft: 'auto', opacity: canNext ? 1 : 0.45 }}>{last ? 'Xong' : 'Câu tiếp'}</button>
      </div>
    </>
  );
}

/** Header: the mode and progress. The hint level is per sentence (Cấu trúc first, "Vẫn bí?" for Chi tiết), not a switch. */
export function GuidedHeader({ essay, setEssay, total }: { essay: EssayState; setEssay: (fn: (e: EssayState) => EssayState) => void; total: number }) {
  const g = essay.guided!;
  return (
    <>
      <span style={{ ...nowrap, borderRadius: 6, padding: '2px 8px', background: '#EEF3FC', color: '#2F62C4', fontFamily: CL.sans, fontSize: 12, fontWeight: 500 }}>Có hướng dẫn</span>
      {total > 0 && (
        <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ ...label, ...nowrap }}>Câu <b style={{ color: CL.ink }}>{Math.min(g.at + 1, total)}</b> / {total}</span>
        </span>
      )}
    </>
  );
}
