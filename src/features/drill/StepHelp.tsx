'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { CL } from '@/core/chain/constants';
import { miniBtn } from '@/features/task2/chain-coach/ChainEditor';
import type { ChainIn } from '@/features/task2/chain-coach/useCoach';
import { aiErrorText, postAi } from '../shared/ai/request';
import { findPrompt } from '@/content/prompts';
import { ProBeam } from '@/components/ui/pro-beam';
import { ThinkingLoader } from '@/components/ui/thinking-loader';

/** The width globals.css treats as a phone. */
const PHONE = '(max-width: 700px)';
const VOCAB_PHASES = ['Đang đọc bước này', 'Đang nghĩ câu hỏi', 'Đang chọn từ vựng'];
const SCAN_PHASES = ['Đang đọc bước này', 'Đang tìm cách diễn đạt hay hơn', 'Đang chọn từ vựng'];

interface Phrase { en: string; vi: string }
interface Scan { used: string[]; parts: { text: string; phrases: Phrase[] }[] }
type Load<T> = { state: 'loading' } | { state: 'error'; error: string } | { state: 'done'; data: T };
/** A submitted step's rewording: 'idle' until the student opens the card (only then is the AI asked); 'sample' = the step is the app's own sample sentence, so there is nothing to reword. */
type ScanLoad = Load<Scan> | { state: 'idle' } | { state: 'sample' };

/** Two texts say the same thing in nearly the same words (a sample sentence retyped by hand, small slips allowed). */
const words = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
export function sameSentence(a: string, b: string) {
  const x = words(a), y = words(b);
  if (!x.length || !y.length) return false;
  const pool = new Map<string, number>(); y.forEach((w) => pool.set(w, (pool.get(w) || 0) + 1));
  let common = 0; x.forEach((w) => { const k = pool.get(w) || 0; if (k) { common++; pool.set(w, k - 1); } });
  return common / Math.max(x.length, y.length) >= 0.85;
}

const errText = (e: unknown) => (aiErrorText(e));
const card: React.CSSProperties = { borderRadius: 10, border: '1px solid #E5E5E5', background: '#fff', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 7 };
const panel: React.CSSProperties = { borderRadius: 12, border: '1px solid #DCE7F7', background: '#F7F9FD', padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 8 };
const label: React.CSSProperties = { fontFamily: CL.sans, fontSize: 12, fontWeight: 500, color: CL.ink5 };
const linkBtn: React.CSSProperties = { marginLeft: 'auto', border: 'none', background: 'none', padding: '2px 4px', cursor: 'pointer', fontFamily: CL.sans, fontSize: 12, fontWeight: 500, color: CL.ink5 };

type SaveState = 'saving' | 'saved' | 'full' | 'error';
const SAVE_LABEL: Record<SaveState, string> = { saving: 'Đang lưu…', saved: 'Đã lưu', full: 'Sổ từ đã đầy', error: 'Thử lại' };

/** A phrase with its meaning, and "Lưu" to file it under Từ vựng › Đã lưu. */
function PhraseRow({ p, used, save, state }: { p: Phrase; used?: boolean; save?: () => void; state?: SaveState }) {
  return (
    <span style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
      <b style={{ borderRadius: 6, padding: '3px 8px', fontFamily: CL.sans, fontSize: 13.5, fontWeight: 500, background: used ? CL.mintSoft : '#EEF3FC', color: used ? CL.greenText : '#2F62C4' }}>{p.en}</b>
      <span style={{ fontFamily: CL.sans, fontSize: 12.5, color: CL.ink5 }}>{used ? 'bạn đã dùng' : p.vi}</span>
      {save && (
        <button type="button" className="cl-btn" onClick={save} disabled={state === 'saving' || state === 'saved' || state === 'full'}
          style={{ ...linkBtn, color: state === 'saved' ? CL.greenText : state === 'full' || state === 'error' ? CL.redText : CL.ink5 }}>
          {state ? SAVE_LABEL[state] : 'Lưu'}
        </button>
      )}
    </span>
  );
}

/** The step's words in one row (swiped sideways), so they take no room from the question above. Tapping one shows its meaning and "Lưu". */
function WordStrip({ phrases, saved, save }: { phrases: Phrase[]; saved: Record<string, SaveState>; save: (p: Phrase) => void }) {
  const [on, setOn] = useState('');
  const p = phrases.find((x) => x.en === on);
  return (
    <span style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
      {p && <span className="co-unfold"><PhraseRow p={p} save={() => save(p)} state={saved[p.en]} /></span>}
      <span style={{ display: 'flex', gap: 8, overflowX: 'auto', overscrollBehaviorX: 'contain', scrollbarWidth: 'none' }}>
        {phrases.map((x) => (
          // The mouse-down is held back so the box keeps its cursor and the keyboard stays up.
          <button key={x.en} type="button" className="cl-btn" aria-pressed={on === x.en} onMouseDown={(e) => e.preventDefault()} onClick={() => setOn(on === x.en ? '' : x.en)}
            style={{ flexShrink: 0, border: 0, borderRadius: 8, padding: '6px 10px', cursor: 'pointer', fontFamily: CL.sans, fontSize: 13.5, fontWeight: 500, color: '#2F62C4', background: on === x.en ? '#DCE7F7' : '#EEF3FC' }}>
            {x.en}
          </button>
        ))}
      </span>
    </span>
  );
}

/**
 * Per-step help in the quick drill. "Gợi ý" on a step gives a guiding question (shown as the step's placeholder) and vocabulary; after
 * Enter, the AI reads the step: which suggested phrases were used, and better wording for every rough part (the next
 * step's question comes only from "Gợi ý"). Students always type the phrases themselves; nothing is inserted on click.
 */
interface Vocab { question: string; phrases: Phrase[]; sample?: string; sampleVi?: string }

/**
 * `limit`: how many times "Gợi ý" can be used per statement (the drill: 2), after which the button goes away; none =
 * unlimited. Each use also carries a sample sentence behind "Xem câu mẫu", for when the question doesn't help.
 */
export function useStepHelp(promptId: string, base: Omit<ChainIn, 'steps'>, steps: string[], firstQuestion: string, limit?: number) {
  const [vocab, setVocab] = useState<Record<number, Load<Vocab>>>({});
  /** "Gợi ý" uses so far for this statement, and the steps whose sample sentence is open. */
  const [uses, setUses] = useState(0);
  const [sampleOpen, setSampleOpen] = useState<Record<number, boolean>>({});
  const [hidden, setHidden] = useState<Record<number, boolean>>({});
  /**
   * One card per submitted step, keyed by the step's own text (not its position: a step opened above it by Kiểm tra must
   * not move the card onto another step). `at`: where it was submitted (to keep the card while the student rewrites it);
   * `phrases`: the step's "Gợi ý" vocabulary at that moment.
   */
  const [scans, setScans] = useState<Record<string, { at: number; phrases: Phrase[]; load: ScanLoad }>>({});
  /** Cards the student opened (every card starts closed). */
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const key = promptId + '|' + base.start + '|' + base.end;
  // Saving a phrase to Từ vựng › Đã lưu, filed under the essay question's topic (kept across statements).
  const [saved, setSaved] = useState<Record<string, SaveState>>({});
  const topic = findPrompt(promptId)?.topic;
  const savePhrase = async (p: Phrase) => {
    if (saved[p.en] === 'saving' || saved[p.en] === 'saved') return;
    setSaved((s) => ({ ...s, [p.en]: 'saving' }));
    let state: SaveState = 'error';
    try {
      const r = await fetch('/api/vocab/mine', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ en: p.en, vi: p.vi, skill: 'task2', topic }) });
      state = r.ok ? 'saved' : r.status === 409 ? 'full' : 'error';
    } catch { /* stays "error": the button offers to try again */ }
    setSaved((s) => ({ ...s, [p.en]: state }));
  };
  const saveAll = async (list: Phrase[]) => { for (const p of list) { if (saved[p.en] !== 'saved') await savePhrase(p); } };
  const row = (p: Phrase, used?: boolean) => <PhraseRow key={p.en} p={p} used={used} save={() => savePhrase(p)} state={saved[p.en]} />;
  useEffect(() => { setVocab({}); setHidden({}); setScans({}); setOpened({}); setUses(0); setSampleOpen({}); }, [key]);
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const m = window.matchMedia(PHONE);
    const read = () => setPhone(m.matches);
    read();
    m.addEventListener('change', read);
    return () => m.removeEventListener('change', read);
  }, []);
  // On a phone an open wording card is a sheet over the page: going back to typing a step closes it, so it covers neither the box nor "Gợi ý".
  useEffect(() => {
    const close = (e: FocusEvent) => {
      const el = e.target;
      if (el instanceof HTMLTextAreaElement && !el.closest('.pv-card, .pv-sheet') && window.matchMedia(PHONE).matches) setOpened((o) => (Object.values(o).some(Boolean) ? {} : o));
    };
    document.addEventListener('focusin', close);
    return () => document.removeEventListener('focusin', close);
  }, []);
  /** The whole chain goes to the AI with the step's index, so it sees the step between its neighbours and the end. */
  const chainAll = (): ChainIn => ({ ...base, steps: steps.map((x) => x.trim()) });
  /** The sample sentences given so far (behind "Xem câu mẫu"). */
  const samples = () => Object.values(vocab).flatMap((v) => (v.state === 'done' && v.data.sample ? [v.data.sample] : []));
  const isSample = (text: string) => samples().some((x) => sameSentence(text, x));
  /** Positions (1 = first middle step, empty steps skipped) whose step is an app sample retyped: Kiểm tra takes them as right. */
  const trustedSteps = (now: string[]) => now.map((x) => x.trim()).filter(Boolean).map((x, k) => (isSample(x) ? k + 1 : 0)).filter(Boolean);
  /** The step's question: the one from "Gợi ý" once asked, else the drill's question for the first step. */
  const question = (i: number) => {
    const v = vocab[i];
    if (v && v.state === 'done' && v.data.question) return v.data.question;
    return i === 0 && firstQuestion ? firstQuestion : undefined;
  };

  const askVocab = async (i: number) => {
    if (vocab[i]?.state === 'loading' || (limit != null && uses >= limit)) return;
    setVocab((v) => ({ ...v, [i]: { state: 'loading' } })); setHidden((h) => ({ ...h, [i]: false })); setSampleOpen((o) => ({ ...o, [i]: false }));
    try {
      const r = await postAi<Vocab>('step-vocab', { promptId, chain: chainAll(), index: i, question: question(i) || '', last: limit != null && uses + 1 >= limit });
      setVocab((v) => ({ ...v, [i]: { state: 'done', data: { question: r.question || '', phrases: r.phrases || [], sample: r.sample || '', sampleVi: r.sampleVi || '' } } }));
      // Only an answered request counts against the limit; a failed one can be tried again.
      setUses((n) => n + 1);
    } catch (e) { setVocab((v) => ({ ...v, [i]: { state: 'error', error: errText(e) } })); }
  };

  /**
   * Enter on a step: nothing is asked yet, the step just gets one closed card. A retyped sample sentence gets its "Gợi ý"
   * vocabulary back; any other step gets "Cách diễn đạt hay hơn", where that vocabulary and the AI's better wording sit
   * together, and the AI reads the step only when the card is opened.
   */
  const onSubmitStep = (i: number, text: string) => {
    const v = vocab[i], phrases = v && v.state === 'done' ? v.data.phrases : [];
    setScans((s) => (s[text] ? { ...s, [text]: { ...s[text], at: i } } : { ...s, [text]: { at: i, phrases, load: isSample(text) ? { state: 'sample' } : { state: 'idle' } } }));
  };
  const runScan = async (text: string, i: number) => {
    const sc = scans[text];
    if (!sc || (sc.load.state !== 'idle' && sc.load.state !== 'error')) return;
    setScans((s) => ({ ...s, [text]: { ...s[text], load: { state: 'loading' } } }));
    try {
      const r = await postAi<Scan>('step-scan', { promptId, chain: chainAll(), index: i, step: text, suggested: sc.phrases.map((p) => p.en) });
      setScans((s) => (s[text] ? { ...s, [text]: { ...s[text], load: { state: 'done', data: r } } } : s));
    } catch (e) { setScans((s) => (s[text] ? { ...s, [text]: { ...s[text], load: { state: 'error', error: errText(e) } } } : s)); }
  };

  const belowStep = (i: number): ReactNode => {
    // The card of this step's text; while the student rewrites a submitted step, the card submitted at this place stays.
    const t = steps[i]?.trim() || '';
    let cardKey = t && scans[t] ? t : '';
    if (!cardKey && t) cardKey = Object.keys(scans).find((k) => scans[k].at === i && !steps.some((x) => x.trim() === k)) || '';
    const sc = cardKey ? scans[cardKey] : null;
    if (sc) {
      const open = !!opened[cardKey];
      const toggle = (on: boolean) => setOpened((o) => ({ ...o, [cardKey]: on }));
      // The rewording card leads with a light bulb (the app's idea icon).
      const head = (title: string, btn: ReactNode) => <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>{title.startsWith('Cách diễn đạt') && <img src="/icons/idea.png" alt="" width={16} height={16} draggable={false} style={{ flexShrink: 0 }} />}<span style={label}>{title}</span>{btn}</span>; // eslint-disable-line @next/next/no-img-element
      const openBtn = (onClick: () => void, text = 'Mở') => <button type="button" className="cl-btn" style={linkBtn} aria-expanded={false} onClick={onClick}>{text}</button>;
      const closeBtn = <button type="button" className="cl-btn" style={linkBtn} aria-expanded onClick={() => toggle(false)}>Thu gọn</button>;
      // The app's own sample, retyped: only its vocabulary, nothing to reword.
      if (sc.load.state === 'sample') {
        if (!sc.phrases.length) return null;
        return (
          <div className="co-unfold pv-card" style={{ ...panel, gap: 0 }}>
            {head('Từ vựng cho bước này', open ? closeBtn : openBtn(() => toggle(true)))}
            {/* Always mounted: the body slides open and closed (height and fade), like the rewording card. */}
            <div className="co-fold" data-open={open || undefined}>
              <div style={{ minHeight: 0, overflow: 'hidden' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 8 }}>{sc.phrases.map((p) => row(p))}</div>
              </div>
            </div>
          </div>
        );
      }
      // Closed until opened; opening it the first time asks the AI.
      if (sc.load.state !== 'done') {
        const load = sc.load;
        return (
          <div className="co-unfold pv-card" style={{ ...panel, gap: 8 }}>
            {head('Cách diễn đạt hay hơn', load.state === 'loading' ? null : openBtn(() => { toggle(true); runScan(cardKey, i); }, load.state === 'error' ? 'Thử lại' : 'Mở'))}
            {load.state === 'loading' && <ThinkingLoader size="sm" phases={SCAN_PHASES} interval={1800} />}
            {load.state === 'error' && <span style={{ ...label, color: CL.redText }}>{load.error}</span>}
          </div>
        );
      }
      const d = sc.load.data;
      const isUsed = (p: Phrase) => d.used.some((u) => u.toLowerCase() === p.en.toLowerCase());
      const usedPhrases = sc.phrases.filter(isUsed), restPhrases = sc.phrases.filter((p) => !isUsed(p));
      return (
        <div className="co-unfold pv-card" style={{ ...panel, gap: 0 }}>
          {head('Cách diễn đạt hay hơn' + (!open && d.parts.length ? ' · ' + d.parts.length + ' chỗ' : ''), open ? closeBtn : openBtn(() => toggle(true)))}
          <div className="co-fold" data-open={open || undefined}>
          <div style={{ minHeight: 0, overflow: 'hidden' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 8 }}>
          {usedPhrases.map((p) => row(p, true))}
          {usedPhrases.length > 0 && d.parts.length > 0 && <span style={{ height: 1, background: '#DCE7F7' }} />}
          {d.parts.map((part) => (
            <span key={part.text} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={label}>Cho phần “{part.text}”:</span>
              {part.phrases.map((p) => row(p))}
            </span>
          ))}
          {/* The step's "Gợi ý" vocabulary it didn't use: in the same card, so there is one place for wording. */}
          {restPhrases.length > 0 && <>
            {(usedPhrases.length > 0 || d.parts.length > 0) && <span style={{ height: 1, background: '#DCE7F7' }} />}
            <span style={label}>Từ vựng cho bước này</span>
            {restPhrases.map((p) => row(p))}
          </>}
          {d.parts.length === 0 && usedPhrases.length === 0 && restPhrases.length === 0 && <span style={{ fontFamily: CL.sans, fontSize: 13, color: CL.greenText }}>Bước này đã viết tốt.</span>}
          </div>
          </div>
          </div>
        </div>
      );
    }
    // The step being written gets the vocabulary button: the last one, or an empty one (e.g. opened at a missing step).
    if (i !== steps.length - 1 && steps[i]?.trim()) return null;
    const v = vocab[i];
    // Reopening a hidden card costs nothing; a new "Gợi ý" counts against the limit, and once it's used up the button goes.
    const left = limit == null ? null : limit - uses;
    if (v && v.state === 'done' && hidden[i]) return (
      <ProBeam><button type="button" className="cl-btn" onClick={() => setHidden((h) => ({ ...h, [i]: false }))} style={{ ...miniBtn, boxShadow: 'none', background: '#EEF3FC', color: '#2F62C4' }}>Gợi ý</button></ProBeam>
    );
    if (!v || v.state === 'error' && left === 0) {
      if (left === 0) return <span style={label}>Đã dùng hết {limit} lượt gợi ý cho câu này</span>;
      return (
        <span style={{ display: 'flex' }}>
          {/* One longer button: "Gợi ý" and what is left of its uses, so it is as present as the start and end points. */}
          <ProBeam><button type="button" data-tour="chain-hint" className="cl-btn" onClick={() => askVocab(i)} style={{ ...miniBtn, boxShadow: 'none', background: '#EEF3FC', color: '#2F62C4', padding: '0 16px', gap: 10 }}>
            Gợi ý{left != null && <span style={{ fontWeight: 400, opacity: 0.85 }}>còn {left} lượt cho câu này</span>}
          </button></ProBeam>
        </span>
      );
    }
    // While the AI works: a small chip whose label walks through what it is doing.
    if (v.state === 'loading') return <ThinkingLoader phases={VOCAB_PHASES} interval={1800} />;
    if (v.state === 'error') return <div style={card}><span style={{ ...label, color: CL.redText }}>{v.error}</span></div>;
    // Phone: the idea (the guiding question) is the main thing and the words are a row under it, next to the keyboard.
    if (phone) return (
      <div className="co-unfold pv-sheet" style={card}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <img src="/icons/idea.png" alt="" width={16} height={16} draggable={false} style={{ flexShrink: 0 }} />{/* eslint-disable-line @next/next/no-img-element */}
          <span style={label}>Gợi ý ý tưởng</span>
          {v.data.sample && !sampleOpen[i] && <button type="button" className="cl-btn" style={{ ...linkBtn, color: '#2F62C4' }} onMouseDown={(e) => e.preventDefault()} onClick={() => setSampleOpen((o) => ({ ...o, [i]: true }))}>Xem câu mẫu</button>}
          <button type="button" className="cl-btn" style={{ ...linkBtn, marginLeft: v.data.sample && !sampleOpen[i] ? 6 : 'auto' }} onClick={() => setHidden((h) => ({ ...h, [i]: true }))}>Ẩn</button>
        </span>
        {v.data.question && <span style={{ fontFamily: CL.sans, fontSize: 16, fontWeight: 500, lineHeight: 1.5, color: CL.ink8 }}>{v.data.question}</span>}
        {v.data.sample && sampleOpen[i] && (
          <span className="co-unfold" style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <span style={label}>Câu mẫu · gõ lại bằng tay</span>
            {/* Not selectable and not copyable: the student retypes it (a paste of it into the step is refused too). */}
            <span onCopy={(e) => e.preventDefault()} style={{ fontFamily: CL.serif, fontSize: 15, lineHeight: 1.55, color: CL.ink8, userSelect: 'none', WebkitUserSelect: 'none' }}>{v.data.sample}</span>
            {v.data.sampleVi && <span style={{ fontFamily: CL.sans, fontSize: 12.5, lineHeight: 1.5, color: CL.ink5 }}>{v.data.sampleVi}</span>}
          </span>
        )}
        {v.data.phrases.length > 0 && <WordStrip phrases={v.data.phrases} saved={saved} save={savePhrase} />}
      </div>
    );
    // Laptop: the words first, then the sample; the question is the box's placeholder.
    return (
      <div className="co-unfold pv-sheet" style={card}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={label}>Từ vựng cho bước này</span>
          {v.data.phrases.some((p) => saved[p.en] !== 'saved') && <button type="button" className="cl-btn" style={linkBtn} onClick={() => saveAll(v.data.phrases)}>Lưu cả</button>}
          <button type="button" className="cl-btn" style={{ ...linkBtn, marginLeft: 0 }} onClick={() => setHidden((h) => ({ ...h, [i]: true }))}>Ẩn</button>
        </span>
        {v.data.phrases.map((p) => row(p))}
        {v.data.sample && <>
          <span style={{ height: 1, background: CL.ink1, margin: '2px 0' }} />
          {sampleOpen[i] ? (
            <span className="co-unfold" style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <span style={label}>Câu mẫu · gõ lại bằng tay</span>
              {/* Not selectable and not copyable: the student retypes it (a paste of it into the step is refused too). */}
              <span onCopy={(e) => e.preventDefault()} style={{ fontFamily: CL.serif, fontSize: 15, lineHeight: 1.55, color: CL.ink8, userSelect: 'none', WebkitUserSelect: 'none' }}>{v.data.sample}</span>
              {v.data.sampleVi && <span style={{ fontFamily: CL.sans, fontSize: 12.5, lineHeight: 1.5, color: CL.ink5 }}>{v.data.sampleVi}</span>}
            </span>
          ) : (
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={label}>Vẫn chưa biết viết gì?</span>
              <button type="button" className="cl-btn" style={{ ...linkBtn, color: '#2F62C4' }} onClick={() => setSampleOpen((o) => ({ ...o, [i]: true }))}>Xem câu mẫu</button>
            </span>
          )}
        </>}
      </div>
    );
  };

  /** A paste of a sample sentence shown here (or most of one) is refused: the sample is there to be retyped. */
  const isSamplePaste = (text: string) => {
    const t = text.trim().toLowerCase().replace(/\s+/g, ' ');
    if (t.length < 12) return false;
    return Object.values(vocab).some((v) => v.state === 'done' && !!v.data.sample && v.data.sample.toLowerCase().replace(/\s+/g, ' ').includes(t));
  };

  // On a phone, while the card shows the question, the box keeps its own placeholder instead of saying it twice.
  const placeholder = (i: number) => (phone && vocab[i]?.state === 'done' && !hidden[i] ? undefined : question(i));

  return { belowStep, stepQuestion: placeholder, onSubmitStep, isSamplePaste, trustedSteps };
}
