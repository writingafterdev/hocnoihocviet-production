'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { CL } from '@/core/chain/constants';
import { ProBeam } from '@/components/ui/pro-beam';
import { backLinkStyle, ClIcon, ClLabel, PromptText, toolbarBtn } from '@/features/shared/chain/primitives';
import { primaryBtn } from '@/features/task2/chain-coach/ui';
import { GW_MARK_STYLE, GW_SAMPLES, GW_VOCAB_STYLE, moveChip, stepChip, type GuidedSample, type Segment } from '@/core/essay/guided-data';
import { hint, hintLetters, mask, norm, partial, wordStates, words as splitWords } from '@/core/essay/matching';
import { phraseColor, PhrasePicker, phraseRanges } from '@/features/task2/sample-copy/PhrasePicker';
import { trackOnce } from '@/lib/track';
import { Guide } from '@/features/guide/store';

const vStyle = (seg: Segment, k: number) => (seg.vocabStyle && seg.vocabStyle[k]) || GW_VOCAB_STYLE;

function ToolChip({ tool, ctx, small }: { tool: string; ctx?: string; small?: boolean }) {
  const m = moveChip(tool);
  return (
    <span style={{ display: 'inline-block', maxWidth: '100%', borderRadius: 6, padding: small ? '2px 7px' : '4px 9px', background: m.bg, color: m.fg, fontFamily: CL.sans, fontSize: small ? 11 : 12, fontWeight: 500, lineHeight: 1.35, whiteSpace: ctx ? 'normal' : 'nowrap', verticalAlign: 'middle' }}>
      <b style={{ fontWeight: 600 }}>{m.label}</b>{ctx ? <span style={{ opacity: 0.85 }}>{' · '}{ctx}</span> : null}
    </span>
  );
}

/** A stakeholder step (Sự việc, Hệ quả…); `full` adds who it is about and what changes for them. */
function StepTag({ seg, full }: { seg: Segment; full?: boolean }) {
  const m = stepChip(seg.step || '');
  // A sentence with its own role reads like the intro's labels: what it does · its gist, in the step's colour.
  if (seg.role) {
    const ctx = full ? '' : seg.ctx;
    return (
      <span style={{ display: 'inline-block', maxWidth: '100%', borderRadius: 6, padding: full ? '4px 9px' : '2px 7px', background: m.bg, color: m.fg, fontFamily: CL.sans, fontSize: full ? 12 : 11, fontWeight: 500, lineHeight: 1.35, whiteSpace: ctx ? 'normal' : 'nowrap', verticalAlign: 'middle' }}>
        <b style={{ fontWeight: 600 }}>{seg.role}</b>{ctx ? <span style={{ opacity: 0.85 }}>{' · '}{ctx}</span> : null}
      </span>
    );
  }
  const tag = <span style={{ display: 'inline-block', borderRadius: 6, padding: full ? '2px 8px' : '1px 7px', background: m.bg, color: m.fg, fontFamily: CL.sans, fontSize: full ? 12 : 11, fontWeight: 600, lineHeight: 1.45, whiteSpace: 'nowrap', verticalAlign: 'middle' }}>{m.label}</span>;
  // Small (the essay on the left, the preview): the step and who it is about, as the intro labels show their summary.
  // The sentence being written shows only its step: the Vietnamese below says the rest.
  if (full || !seg.who) return tag;
  return <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap', verticalAlign: 'middle' }}>{tag}<span style={{ fontFamily: CL.sans, fontSize: 12, fontWeight: 600, color: '#1E3F80' }}>{seg.who}</span></span>;
}

/** A sentence's chip(s): the tool it uses (essays) or the vocab items it practises (vocab mode). `hidden` shows the Vietnamese instead of the answer. */
function SegChips({ seg, small, hidden }: { seg: Segment; small?: boolean; hidden?: boolean }) {
  if (seg.step) return <StepTag seg={seg} full={!small} />;
  if (!seg.vocab) return <ToolChip tool={seg.tool} ctx={seg.ctx} small={small} />;
  const list = hidden ? seg.vocab.map((v, k) => (seg.vocabVi && seg.vocabVi[k]) || mask(v)) : seg.vocab;
  return (
    <span style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 4, verticalAlign: 'middle' }}>
      {list.map((v, k) => <span key={v} style={{ borderRadius: 5, padding: small ? '1px 6px' : '3px 8px', background: vStyle(seg, k).bg, color: vStyle(seg, k).fg, fontFamily: CL.sans, fontSize: small ? 10.5 : 11.5, fontWeight: 600, whiteSpace: 'nowrap' }}>{v}</span>)}
    </span>
  );
}

function barColor(seg: Segment) {
  if (seg.vocab) {
    // A linking sentence in a practice paragraph may use none of the ticked phrases.
    if (!seg.vocab.length) return '#F0F0F0';
    const c = seg.vocab.map((_, k) => vStyle(seg, k).hl);
    return c.length > 1 ? 'linear-gradient(90deg,' + c.map((x, k) => x + ' ' + (k * 100 / c.length) + '%,' + x + ' ' + ((k + 1) * 100 / c.length) + '%').join(',') + ')' : c[0];
  }
  return seg.step ? stepChip(seg.step).bar : moveChip(seg.tool || '').bar;
}

/** A sample sentence with its cool phrases in colour, one colour each (as in the vocab practice paragraphs). */
function WithPhrases({ seg }: { seg: Segment }) {
  const out: React.ReactNode[] = [];
  let at = 0;
  phraseRanges(seg).sort((x, y) => x.a - y.a).forEach((r, i) => {
    if (r.a < at) return;
    if (r.a > at) out.push(<Fragment key={'t' + i}>{seg.en.slice(at, r.a)}</Fragment>);
    out.push(<span key={'p' + i} style={{ background: phraseColor(r.k).hl, borderRadius: 3, padding: '0 2px', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}>{seg.en.slice(r.a, r.b)}</span>);
    at = r.b;
  });
  out.push(<Fragment key="end">{seg.en.slice(at)}</Fragment>);
  return <>{out}</>;
}

/** A finished sentence in the left column. Essays: the text under its label, cool phrases in colour. Vocab paragraphs: the practised phrases highlighted. */
function Revealed({ seg, bare }: { seg: Segment; bare?: boolean }) {
  if (!seg.vocab) return bare ? <span><WithPhrases seg={seg} /></span> : <span style={{ display: 'block' }}><span style={{ display: 'block', marginBottom: 4, lineHeight: 1.4 }}><SegChips seg={seg} small /></span><WithPhrases seg={seg} /></span>;
  const kinds = seg.marks ? (Object.entries(seg.marks) as ['w' | 't' | 'l', string][]).filter(([, v]) => v) : [];
  const marks = kinds.length ? kinds.map(([, v]) => v) : seg.hl || seg.vocab || (seg.mark ? [seg.mark] : []);
  const hlFor = (m: string) => (seg.vocab ? vStyle(seg, Math.max(0, marks.indexOf(m))).hl : barColor(seg));
  const styleFor = (m: string): React.CSSProperties => {
    const k = kinds.find(([, v]) => v === m);
    if (!k) return { background: hlFor(m), borderRadius: 3, padding: '0 2px' };
    return k[0] === 'l' ? GW_MARK_STYLE.l : { ...GW_MARK_STYLE[k[0]], borderRadius: 3, padding: '0 2px' };
  };
  const parts: [string, string | false][] = [];
  let rest = seg.en;
  while (rest) {
    let best: { i: number; m: string } | null = null;
    marks.forEach((m) => { const i = rest.toLowerCase().indexOf(m.toLowerCase()); if (i >= 0 && (!best || i < best.i)) best = { i, m }; });
    if (!best) { parts.push([rest, false]); break; }
    if (best.i) parts.push([rest.slice(0, best.i), false]);
    parts.push([rest.slice(best.i, best.i + best.m.length), best.m]);
    rest = rest.slice(best.i + best.m.length);
  }
  const chip = <SegChips seg={seg} small />;
  const text = parts.map(([t, on], k) => on ? <span key={k} style={{ ...styleFor(on), boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}>{t}</span> : <Fragment key={k}>{t}</Fragment>);
  // Vocab paragraphs read as running text, each sentence followed by the phrases it practises.
  return <span>{text}{' '}{seg.vocab && !bare && <>{chip}{' '}</>}</span>;
}

export interface GuidedWritingProps {
  sample?: GuidedSample;
  onBack: () => void;
  backLabel?: string;
  label?: string;
  textLabel?: string;
  taskLabel?: string;
  onNext?: () => void;
  nextLabel?: string;
  onFinish?: () => void;
  /** Keep progress in this browser under this key, so going back or reloading loses nothing. */
  saveKey?: string;
  /** Copy only this paragraph (its index): the ones before it are shown in full from the start, the ones after stay hidden. */
  onlyParagraph?: number;
  /** Thử thách: copying through the end of this paragraph (0 = intro, 1 = first body) is enough to pass: `onFinish` fires then, and the student may carry on to the end. */
  passAfter?: number;
}

/**
 * Chép sample: rebuild a sample essay one sentence at a time from the Vietnamese meaning,
 * the first letter of every word and the tool chip. Wrong words turn red; no score.
 */
export function GuidedWriting({ sample = GW_SAMPLES.charity, onBack, backLabel = 'Thư viện đề', label = 'Chép sample', textLabel = 'Bài mẫu', onNext, nextLabel, onFinish, saveKey, taskLabel = 'Writing Task 2', onlyParagraph, passAfter }: GuidedWritingProps) {
  const flat = useMemo(() => sample.paragraphs.flatMap((p, pi) => p.map((s, si) => ({ ...s, pi, si }))), [sample]);
  const start = onlyParagraph == null ? 0 : Math.max(0, flat.findIndex((x) => x.pi === onlyParagraph));
  const end = onlyParagraph == null ? flat.length : start + (sample.paragraphs[onlyParagraph]?.length || 0);
  const [cur, setCur] = useState(start);
  const [typed, setTyped] = useState('');
  const [peek, setPeek] = useState<number[]>([]);
  const [showAll, setShowAll] = useState(false);
  const [shown, setShown] = useState<number[]>([]); // sentences finished by revealing the answer
  const [shake, setShake] = useState(false);
  const [look, setLook] = useState<number | null>(null); // an earlier sentence opened again to reread
  const [loaded, setLoaded] = useState(!saveKey);
  const [saved, setSaved] = useState(false);
  const pendingTyped = useRef<string | null>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const done = cur >= end;
  const passAt = passAfter == null ? -1 : (() => { const k = flat.findIndex((x) => x.pi > passAfter); return k < 0 ? flat.length : k; })();
  const passed = passAt >= 0 && cur >= passAt;
  const storeKey = saveKey ? 'hnhv:chepmau:' + saveKey : '';
  const sig = flat.length + ':' + (flat[0]?.en || '');
  const seg = flat[cur];
  const words = seg ? splitWords(seg.en) : [];
  const states = seg ? wordStates(seg.en, typed) : [];
  // In vocab practice the phrases being learned get a stronger hint: the phrase's first word is shown in full and its other words with two letters.
  const roles = useMemo(() => {
    const out: ({ k: number; first: boolean } | null)[] = words.map(() => null);
    if (!seg?.vocab) return out;
    const T = words.map(norm);
    seg.vocab.forEach((phrase, k) => {
      const P = splitWords(phrase).map(norm);
      for (let i = 0; i + P.length <= T.length; i++) {
        if (P.every((w, j) => T[i + j] === w)) { P.forEach((_, j) => { out[i + j] = { k, first: j === 0 }; }); break; }
      }
    });
    return out;
  }, [seg]); // eslint-disable-line react-hooks/exhaustive-deps
  const nOk = states.filter((x) => x.s === 'ok').length;
  const all = seg && nOk === words.length;

  useEffect(() => { setTyped(pendingTyped.current ?? ''); pendingTyped.current = null; setPeek([]); setShowAll(false); setLook(null); if (taRef.current) taRef.current.focus(); }, [cur]);
  // Pick up where the student left off (same essay only), then save every change straight away.
  useEffect(() => {
    if (!storeKey) return;
    try {
      const v = JSON.parse(localStorage.getItem(storeKey) || 'null');
      if (v && v.sig === sig && v.cur > start && v.cur < end) {
        pendingTyped.current = v.typed || '';
        setCur(v.cur); setShown(Array.isArray(v.shown) ? v.shown : []);
      } else if (v && v.sig === sig && v.typed) setTyped(v.typed);
    } catch { /* storage blocked: start fresh */ }
    setLoaded(true);
  }, [storeKey, sig]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!storeKey || !loaded) return;
    try {
      if (done) localStorage.removeItem(storeKey);
      else localStorage.setItem(storeKey, JSON.stringify({ sig, cur, shown, typed, at: Date.now() }));
      setSaved(cur > start || !!typed);
    } catch { setSaved(false); }
  }, [storeKey, loaded, sig, cur, shown, typed, done]);
  useEffect(() => { if ((done || passed) && onFinish) onFinish(); }, [done, passed]); // eslint-disable-line react-hooks/exhaustive-deps
  // Where the sentence-by-sentence writing is left: started, halfway, finished (Chép sample and the Từ vựng paragraphs).
  const kind = saveKey ? 'copy' : 'vocab';
  useEffect(() => {
    trackOnce(kind + ':' + sample.id + ':start', kind + '_start');
    if (flat.length && cur >= flat.length / 2) trackOnce(kind + ':' + sample.id + ':half', kind + '_half');
    if (done) trackOnce(kind + ':' + sample.id + ':done', kind + '_done');
  }, [cur, done]); // eslint-disable-line react-hooks/exhaustive-deps
  const next = (revealed: boolean) => { if (revealed) setShown((s) => [...s, cur]); setCur((c) => c + 1); };
  const submit = () => { if (all) next(false); else { setShake(true); setTimeout(() => setShake(false), 300); } };
  const restart = () => { setCur(start); setShown([]); setLook(null); };
  const viewed = look !== null ? flat[look] : null;
  const card = { borderRadius: 12, border: '1px solid ' + CL.border, background: '#fff' };
  // What comes next: the rest of this paragraph; after its last sentence, the whole next paragraph.
  const upcoming = (() => {
    if (!seg) return { next: false, list: [] as typeof flat };
    const rest = flat.filter((x, k) => k > cur && x.pi === seg.pi);
    return rest.length ? { next: false, list: rest } : onlyParagraph != null ? { next: false, list: [] as typeof flat } : { next: true, list: flat.filter((x) => x.pi === seg.pi + 1) };
  })();
  const ghostBtn: React.CSSProperties = { height: 36, display: 'inline-flex', alignItems: 'center', gap: 6, padding: '0 12px', borderRadius: 8, border: '1px solid ' + CL.ink2, background: '#fff', fontFamily: CL.sans, fontSize: 14, fontWeight: 500, color: CL.ink8 };

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', maxWidth: 1560, margin: '0 auto', padding: '24px 32px 24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 42, paddingBottom: 12 }}>
        <button type="button" className="cl-btn cl-link" onClick={onBack} style={backLinkStyle}><ClIcon name="left" size={14} />{backLabel}</button>
        <span style={{ display: 'flex', alignItems: 'center', gap: 14, fontFamily: CL.sans, fontSize: 12, color: CL.ink5 }}>{saved && !done && <span>Đã lưu</span>}<span>Câu <b style={{ color: CL.ink, fontWeight: 600 }}>{Math.min(cur + 1, flat.length)}</b> / {flat.length}</span></span>
      </div>
      {/* One segment per paragraph, filled as its sentences are done: how far there is to go. */}
      <div aria-hidden="true" style={{ display: 'flex', gap: 4, marginBottom: 16 }}>
        {sample.paragraphs.map((p, pi) => {
          const doneHere = flat.filter((x, k) => x.pi === pi && k < cur).length;
          return <span key={pi} style={{ flex: p.length, height: 4, borderRadius: 999, background: CL.ink1, overflow: 'hidden' }}><span style={{ display: 'block', width: (doneHere / p.length) * 100 + '%', height: '100%', background: CL.mint, transition: 'width .2s' }} /></span>;
        })}
      </div>
      <div className="gw-grid" style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 26 }}>
        {/* Left: prompt + the essay, revealed as the student finishes each sentence */}
        <aside className="cl-scroll" style={{ ...card, minHeight: 0, overflowY: 'auto', padding: '26px 26px 30px' }}>
          <div className="gw-prompt"><PromptText text={sample.prompt} /></div>
          <div className="gw-essay">
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 28, marginBottom: 14 }}>
            <ClLabel color={CL.ink}>{textLabel}</ClLabel>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
            {sample.paragraphs.map((p, pi) => !p.some((x) => x.vocab) && !flat.some((x, k) => k < cur && x.pi === pi) ? null : (
              <div key={pi} style={{ margin: 0, fontFamily: CL.serif, fontSize: 15, lineHeight: 1.8, color: CL.ink8, ...(p.some((x) => x.vocab) ? {} : { display: 'flex', flexDirection: 'column', gap: 12, paddingLeft: 14, borderLeft: '2px solid ' + CL.ink1 }) }}>
                {p.map((s, si) => {
                  const k = flat.findIndex((x) => x.pi === pi && x.si === si);
                  if (k < cur) return <span key={si} role="button" tabIndex={0} title="Xem lại câu này" onClick={() => setLook(k)} onKeyDown={(e) => { if (e.key === 'Enter') setLook(k); }} style={{ opacity: shown.includes(k) ? 0.7 : 1, cursor: 'pointer', borderRadius: 4, background: look === k ? '#F5F5F5' : 'transparent' }}><Revealed seg={s} /></span>;
                  if (!s.vocab) return null;
                  const w = Math.max(30, Math.min(100, s.en.length / 2.2));
                  return (
                    <span key={si} title={k === cur ? 'Câu đang viết' : ''} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, width: w + '%', margin: '0 8px 6px 0', verticalAlign: 'middle' }}>
                      <span style={{ flex: 1, minWidth: 24, height: 10, borderRadius: 999, background: barColor(s), boxShadow: k === cur ? '0 0 0 2px ' + CL.ink : 'none' }} />
                      <SegChips seg={s} small hidden />
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
          </div>
        </aside>

        {/* Right: meaning, the sentence being written, what comes next */}
        <main className="cl-scroll" style={{ minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 16, padding: 2 }}>
          {viewed ? (
            <section style={{ ...card, padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div><SegChips seg={viewed} /></div>
              <p style={{ margin: 0, fontFamily: CL.sans, fontSize: 19, fontWeight: 600, lineHeight: 1.5, color: CL.ink, textWrap: 'pretty' }}>{viewed.vi}</p>
              {viewed.vocab ? <p style={{ margin: 0, fontFamily: CL.serif, fontSize: 15.5, lineHeight: 1.75, color: CL.ink8 }}><Revealed seg={viewed} bare /></p> : <PhrasePicker seg={viewed} topic={sample.topic} />}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                <button type="button" className="cl-btn" disabled={look === 0} onClick={() => setLook((l) => Math.max(0, (l ?? 1) - 1))} style={{ ...ghostBtn, opacity: look === 0 ? 0.4 : 1 }}><ClIcon name="left" size={14} />Câu trước</button>
                <button type="button" className="cl-btn" onClick={() => setLook((l) => (l === null || l + 1 >= cur ? null : l + 1))} style={ghostBtn}>Câu sau</button>
                <button type="button" className="cl-btn cl-primary" onClick={() => setLook(null)} style={{ marginLeft: 'auto', height: 36, borderRadius: 8, color: '#fff', fontFamily: CL.sans, fontSize: 14, fontWeight: 500, padding: '0 14px' }}>{done ? 'Đóng' : 'Về câu đang viết'}</button>
              </div>
            </section>
          ) : done ? (
            <section className="co-rise" style={{ ...card, padding: '32px 26px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18, textAlign: 'center' }}>
              <div style={{ width: 120, height: 120, borderRadius: 16, background: '#EEF3FC', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <img src="/illustrations/man-jumping-out-of-congratulation-or-invitation-letter.svg" alt="" style={{ width: 104, height: 104, objectFit: 'contain', mixBlendMode: 'multiply' }} />
              </div>
              <h2 style={{ margin: 0, fontFamily: CL.sans, fontSize: 24, fontWeight: 600, letterSpacing: '-0.01em', color: CL.ink }}>Chúc mừng bạn nhóoo!!!!</h2>
              <p style={{ margin: 0, fontFamily: CL.sans, fontSize: 15, lineHeight: 1.6, color: CL.ink7, textWrap: 'pretty' }}>{flat.some((x) => x.vocab) ? 'Bạn đã viết xong cả ' + flat.length + ' câu, dùng đủ các cụm từ của đoạn này.' : 'Bạn đã tự viết lại cả ' + flat.length + ' câu của bài mẫu. Đọc lại bài bên trái một lượt để nhớ mỗi câu làm việc gì nhé.'}</p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                <button type="button" className="cl-btn" onClick={restart} style={toolbarBtn(false)}>Làm lại từ đầu</button>
                <ProBeam><button type="button" className="cl-btn cl-primary" onClick={onNext || onBack} style={primaryBtn}>{onNext ? nextLabel || 'Tiếp' : 'Chép bài mẫu khác'}<ClIcon name="right" size={13} /></button></ProBeam>
              </div>
            </section>
          ) : (
            <Fragment>
              {passed && !done && onNext && (
                <section style={{ ...card, padding: '16px 20px', background: '#EDF7EA', borderColor: '#CFE8C8', display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                  <span style={{ flex: 1, minWidth: 200, fontFamily: CL.sans, fontSize: 14.5, fontWeight: 600, lineHeight: 1.5, color: '#2D6E1E' }}>Bạn chép đủ {passAfter === 0 ? 'mở bài' : 'mở bài và thân bài 1'} rồi nè (๑˃ᴗ˂)ﻭ Qua bước sau luôn hay chép tiếp cả bài đều được nha.</span>
                  <ProBeam always><button type="button" className="cl-btn cl-primary" onClick={onNext} style={{ ...primaryBtn, height: 40, padding: '0 20px', fontSize: 15 }}>{nextLabel || 'Tiếp'}</button></ProBeam>
                </section>
              )}
              <Guide id="copy" />
              <section data-tour="copy-vi" style={{ ...card, padding: '22px 24px' }}>
                <div style={{ marginBottom: 12 }}><SegChips seg={seg} hidden /></div>
                <p style={{ margin: 0, fontFamily: CL.sans, fontSize: 19, fontWeight: 600, lineHeight: 1.5, color: CL.ink, textWrap: 'pretty' }}>{seg.vi}</p>
              </section>

              <section className={shake ? 't-shake' : undefined} style={{ ...card, padding: '22px 24px' }}>
                <div style={{ height: 4, borderRadius: 999, background: CL.ink1, overflow: 'hidden', marginBottom: 14 }}><div style={{ width: (words.length ? nOk / words.length * 100 : 0) + '%', height: '100%', background: CL.mint, transition: 'width .2s' }} /></div>
                <div data-tour="copy-words" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {words.map((w, i) => {
                    const st = states[i] || { s: null, n: 0 };
                    const peeked = showAll || peek.includes(i);
                    const role = roles[i];
                    const text = st.s === 'ok' || peeked ? w : st.s === 'part' ? partial(w, st.n) : role ? (role.first ? w : partial(w, Math.max(2, hintLetters(w)))) : hint(w);
                    const look = st.s === 'ok' ? { bd: CL.mint, bg: CL.mintSoft, fg: CL.greenText }
                      : st.s === 'bad' ? { bd: '#F0C7BE', bg: CL.redSoft, fg: CL.redText }
                      : st.s === 'part' ? { bd: CL.ink4, bg: '#fff', fg: CL.ink8 }
                      : role && seg ? { bd: vStyle(seg, role.k).hl, bg: vStyle(seg, role.k).bg, fg: vStyle(seg, role.k).fg }
                      : { bd: CL.ink2, bg: '#fff', fg: peeked ? CL.ink8 : CL.ink4 };
                    return (
                      <button key={i} type="button" className="cl-btn" title={st.s === 'ok' ? '' : peeked ? 'Bấm để ẩn lại' : 'Bấm để xem từ này'} onClick={() => { if (st.s !== 'ok') setPeek((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i])); }} style={{ borderRadius: 7, border: '1px solid ' + look.bd, background: look.bg, padding: '5px 9px', fontFamily: CL.serif, fontSize: 14, color: look.fg, cursor: st.s === 'ok' ? 'default' : 'pointer', transition: 'background .15s, border-color .15s' }}>{text}</button>
                    );
                  })}
                </div>
                <textarea ref={taRef} data-tour="copy-box" className="cl-ta cl-field" value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }} placeholder="Gõ câu tiếng Anh của bạn ở đây…" aria-label="Câu tiếng Anh của bạn" rows={3} style={{ display: 'block', width: '100%', marginTop: 16, minHeight: 96, resize: 'none', borderRadius: 12, border: '1px solid ' + CL.ink2, outline: 'none', background: 'transparent', fontFamily: CL.serif, fontSize: 15.5, lineHeight: 1.7, color: CL.ink8, padding: '12px 16px', fieldSizing: 'content' } as React.CSSProperties} />
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                  {cur > 0 && <button type="button" className="cl-btn" onClick={() => setLook(cur - 1)} style={ghostBtn}><ClIcon name="left" size={14} />Câu trước</button>}
                  <button type="button" className="cl-btn cl-link" onClick={() => setShowAll(!showAll)} style={{ fontFamily: CL.sans, fontSize: 12, fontWeight: 600, color: CL.ink5, padding: '6px 4px' }}>{showAll ? 'Ẩn đáp án' : 'Hiện đáp án'}</button>
                  {showAll && !all && <button type="button" className="cl-btn cl-link" onClick={() => next(true)} style={{ fontFamily: CL.sans, fontSize: 12, fontWeight: 600, color: CL.ink5, padding: '6px 4px' }}>Bỏ qua câu này</button>}
                  <button type="button" className="cl-btn cl-primary" onClick={submit} style={{ marginLeft: 'auto', height: 36, borderRadius: 8, color: '#fff', fontFamily: CL.sans, fontSize: 14, fontWeight: 500, padding: '0 14px', opacity: all ? 1 : 0.4 }}>Câu tiếp</button>
                </div>
              </section>

              <section style={{ ...card, padding: '20px 24px' }}>
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 6 }}>
                  <ClLabel>{upcoming.next ? 'Đoạn tiếp theo' : 'Còn lại trong đoạn này'}</ClLabel>
                  <span style={{ fontFamily: CL.sans, fontSize: 11, color: CL.ink4 }}>Đoạn {seg.pi + 1} / {sample.paragraphs.length}</span>
                </div>
                {upcoming.list.map((s, k) => (
                  <div key={k} style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '12px 0', borderTop: k ? '1px solid ' + CL.ink1 : 'none' }}>
                    <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {s.step && <span><StepTag seg={s} /></span>}
                      <span style={{ fontFamily: CL.sans, fontSize: 13, lineHeight: 1.55, color: CL.ink5 }}>{s.vi}</span>
                    </span>
                  </div>
                ))}
                {cur + 1 >= end && <p style={{ margin: '8px 0 0', fontFamily: CL.sans, fontSize: 13, color: CL.ink4 }}>{onlyParagraph != null ? 'Đây là câu cuối của đoạn.' : 'Đây là câu cuối của bài.'}</p>}
              </section>
            </Fragment>
          )}
        </main>
      </div>
    </div>
  );
}
