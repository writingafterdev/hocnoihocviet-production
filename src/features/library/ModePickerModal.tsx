'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useLeft } from '../pro/allowance';
import { LIMIT_CARD, ProLink, ringStyle } from '../pro/LimitCard';
import { X } from 'lucide-react';
import { Guide } from '@/features/guide/store';
import { ProBeam } from '@/components/ui/pro-beam';
import type { Prompt } from '@/content/prompts';
import { attemptStore, modeOf, type Attempt, type WritingMode } from '../attempts/store';

export type { WritingMode };

const MODE_KEY = 'hnhv.writeMode';
export const MODE_LABEL: Record<WritingMode, string> = { free: 'Tự viết', guided: 'Viết có hướng dẫn' };

/** The mode picked last time, so the popup opens on it; someone new starts on Tự viết. */
function lastMode(): WritingMode {
  try { return localStorage.getItem(MODE_KEY) === 'guided' ? 'guided' : 'free'; } catch { return 'free'; }
}
function rememberMode(m: WritingMode) {
  try { localStorage.setItem(MODE_KEY, m); } catch { /* private window */ }
}

const bar = (w: string, bg: string, h = 5): ReactNode => <span style={{ height: h, width: w, borderRadius: h / 2 + 0.5, background: bg }} />;
const box = { boxSizing: 'border-box', borderRadius: 6, background: '#fff', border: '1px solid #EBEBEB', padding: 6, display: 'flex', flexDirection: 'column', gap: 4 } as const;

/** Tự viết: the three panels (prompt and notes, the essay, the translator). */
const SketchFree = (
  <span aria-hidden="true" style={{ height: 88, boxSizing: 'border-box', borderRadius: 10, border: '1px solid #E5E5E5', background: '#FAFAFA', padding: 10, display: 'grid', gridTemplateColumns: '1fr 2fr 1fr', gap: 6 }}>
    <span style={box}>{bar('80%', '#E5E5E5')}{bar('60%', '#E5E5E5')}{bar('70%', '#E5E5E5')}</span>
    <span style={box}>{bar('92%', '#D4D4D4')}{bar('86%', '#D4D4D4')}{bar('90%', '#D4D4D4')}{bar('50%', '#D4D4D4')}</span>
    <span style={{ ...box, alignItems: 'flex-end' }}>{bar('70%', '#EEF3FC', 8)}<span style={{ alignSelf: 'flex-start', height: 8, width: '60%', borderRadius: 4, background: '#F5F5F5' }} /></span>
  </span>
);

const dotRow = (bg: string, r = 99) => (
  <span style={{ display: 'flex', gap: 4, alignItems: 'center' }}><span style={{ width: 6, height: 6, borderRadius: r, background: bg }} /><span style={{ height: 4, flex: 1, borderRadius: 2, background: '#E5E5E5' }} /></span>
);
const link = <span style={{ width: 10, height: 1, background: '#D4D4D4', flexShrink: 0 }} />;

/** Viết có hướng dẫn: the three steps (choose the direction, build the mạch ý, write sentence by sentence). */
const SketchGuided = (
  <span aria-hidden="true" style={{ height: 88, boxSizing: 'border-box', borderRadius: 10, border: '1px solid #E5E5E5', background: '#FAFAFA', padding: '10px 12px', display: 'flex', alignItems: 'center', gap: 6 }}>
    <span style={{ flex: 1, height: 60, boxSizing: 'border-box', borderRadius: 6, background: '#fff', border: '1px solid #DCE7F7', padding: 7, display: 'flex', flexDirection: 'column', gap: 5 }}>
      {dotRow('#A3A3A3')}{dotRow('#2F62C4')}{dotRow('#B8862B', 1)}
    </span>
    {link}
    <span style={{ flex: 1, height: 60, boxSizing: 'border-box', borderRadius: 6, background: '#fff', border: '1px solid #EBEBEB', padding: '7px 7px 7px 10px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', position: 'relative' }}>
      <span style={{ position: 'absolute', left: 6, top: 10, bottom: 10, width: 1, background: '#E5E5E5' }} />
      <span style={{ height: 4, width: '70%', marginLeft: 4, borderRadius: 2, background: '#2D881A' }} />
      <span style={{ height: 4, width: '80%', marginLeft: 4, borderRadius: 2, background: '#D4D4D4' }} />
      <span style={{ height: 4, width: '60%', marginLeft: 4, borderRadius: 2, background: '#B33A1A' }} />
    </span>
    {link}
    <span style={{ flex: 1, height: 60, boxSizing: 'border-box', borderRadius: 6, background: '#F7F9FD', border: '1px solid #DCE7F7', padding: 7, display: 'flex', flexDirection: 'column', gap: 5 }}>
      <span style={{ height: 4, width: '90%', borderRadius: 2, background: '#BFD0EC' }} />
      <span style={{ height: 4, width: '70%', borderRadius: 2, background: '#BFD0EC' }} />
      <span style={{ marginTop: 'auto', height: 12, boxSizing: 'border-box', borderRadius: 3, background: '#fff', border: '1px solid #77A1DD' }} />
    </span>
  </span>
);

/** `pro`: the card wears the Pro look (moving gradient with grain, white title, the sketch on its light tile); selected shows as an outline around it. */
function ModeOption({ selected, onClick, title, sketch, pro, note }: { selected: boolean; onClick: () => void; title: string; sketch: ReactNode; pro?: boolean; note?: ReactNode }) {
  const card = (
    <button type="button" role="radio" aria-checked={selected} onClick={onClick}
      style={{ cursor: 'pointer', textAlign: 'left', font: 'inherit', color: '#171717', borderRadius: 10, border: 'none', boxShadow: selected ? '0 0 0 2px #171717' : '0 0 0 1px #E5E5E5', outline: pro && selected ? '2px solid #171717' : 'none', outlineOffset: 2, background: '#fff', padding: 16, display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
      {sketch}
      <span style={{ fontFamily: 'var(--font-sans)', fontSize: 15, fontWeight: 600 }}>{title}</span>
      {note && <span style={{ marginTop: -8, fontFamily: 'var(--font-sans)', fontSize: 12.5, color: '#737373' }}>{note}</span>}
    </button>
  );
  return pro ? <ProBeam className="pro-block">{card}</ProBeam> : card;
}

const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'vừa xong';
  if (m < 60) return m + ' phút trước';
  const h = Math.round(m / 60);
  return h < 24 ? h + ' giờ trước' : Math.round(h / 24) + ' ngày trước';
};

/** The start popup for a prompt: pick Tự viết or Viết có hướng dẫn (it opens on the last one used), or resume the latest attempt. */
export function ModePickerModal({ prompt, onClose, onStart, onResume }: { prompt: Prompt; onClose: () => void; onStart: (mode: WritingMode) => void; onResume: (attempt: Attempt) => void }) {
  const [last, setLast] = useState<Attempt | null>(null);
  useEffect(() => { attemptStore.listForPrompt(prompt.id).then((list) => setLast(list.find((a) => !a.essay.review) || null)).catch(() => {}); }, [prompt.id]);
  return <><Guide id="mode" /><ModePickerDialog text={prompt.text} capGuided onClose={onClose} onStart={onStart} last={last ? { mode: modeOf(last), updatedAt: last.updatedAt, resume: () => onResume(last) } : null} /></>;
}

/** The popup itself, shared by Task 1 and Task 2: the prompt, the two modes (each with its sketch), start, and resume when there is an attempt in progress. */
export function ModePickerDialog({ text, last, onClose, onStart, sketches, capGuided, noGuided }: { text: string; last: { mode: WritingMode; updatedAt: number; resume: () => void } | null; onClose: () => void; onStart: (mode: WritingMode) => void; sketches?: Partial<Record<WritingMode, ReactNode>>; capGuided?: boolean; /** Only Tự viết is offered. */ noGuided?: boolean }) {
  const [mode, setMode] = useState<WritingMode>('free');
  // Task 2's Viết có hướng dẫn is capped for free accounts (1 a month); Task 1's isn't.
  const left = useLeft('guided');
  const guidedLeft = capGuided ? left : null;
  const guidedOut = guidedLeft === 0;
  useEffect(() => { if (guidedOut) setMode('free'); }, [guidedOut]);
  const [starting, setStarting] = useState(false);
  const [closing, setClosing] = useState(false);
  // Closing plays the quicker scale-down before the modal unmounts.
  const close = () => { if (closing) return; setClosing(true); setTimeout(onClose, 150); };
  useEffect(() => { setMode(noGuided ? 'free' : lastMode()); }, [noGuided]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, closing]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div onClick={close} className={'t-modal-back' + (closing ? ' is-closing' : '')} style={{ position: 'fixed', inset: 0, background: 'rgba(20,20,19,.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: 24 }}>
      <div role="dialog" aria-modal="true" aria-labelledby="mode-title" className="t-modal" onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: 640, background: '#fff', borderRadius: 20, padding: '28px 28px 24px', boxShadow: '0 24px 60px rgba(20,20,19,.25)' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, marginBottom: 22 }}>
          <p style={{ flex: 1, fontFamily: 'var(--font-sans)', fontSize: 17, fontWeight: 600, lineHeight: 1.4, color: '#171717', margin: 0 }}>{text}</p>
          <button type="button" onClick={close} aria-label="Đóng" style={{ cursor: 'pointer', width: 28, height: 28, borderRadius: 999, border: '1px solid #E5E5E5', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6E6B64', flexShrink: 0, padding: 0 }}><X size={14} strokeWidth={2.5} /></button>
        </div>
        <p id="mode-title" style={{ fontFamily: 'var(--font-sans)', fontSize: 15, fontWeight: 600, color: '#171717', margin: '0 0 14px' }}>Chọn chế độ làm bài</p>
        <div role="radiogroup" data-tour="modes" aria-labelledby="mode-title" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14, marginBottom: 22 }}>
          <ModeOption selected={mode === 'free'} onClick={() => setMode('free')} title={MODE_LABEL.free} sketch={sketches?.free || SketchFree} />
          {noGuided ? null : guidedOut ? (
            <div style={{ ...ringStyle, display: 'flex' }}>
              <div style={{ flex: 1, background: '#fff', borderRadius: 10.5, padding: 16, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 8, fontFamily: 'var(--font-sans)' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, fontWeight: 600, color: '#171717' }}>{MODE_LABEL.guided}<span style={{ borderRadius: 6, padding: '2px 7px', fontSize: 10.5, fontWeight: 700, letterSpacing: '.04em', color: '#fff', background: 'linear-gradient(135deg,#2F62C4,#8B5CF6 55%,#FF5C33)' }}>PRO</span></span>
                <span style={{ fontSize: 13, lineHeight: 1.5, color: '#525252', marginBottom: 4 }}>{LIMIT_CARD.guided.title}. {LIMIT_CARD.guided.text}</span>
                <ProLink />
              </div>
            </div>
          ) : <ModeOption selected={mode === 'guided'} onClick={() => setMode('guided')} title={MODE_LABEL.guided} sketch={sketches?.guided || SketchGuided} pro />}
        </div>
        <button type="button" className="cl-primary" disabled={starting} onClick={() => { setStarting(true); rememberMode(mode); onStart(mode); }} style={{ width: '100%', height: 46, borderRadius: 10, border: 'none', color: '#fff', fontFamily: 'var(--font-sans)', fontSize: 13, fontWeight: 600, cursor: 'pointer', opacity: starting ? 0.6 : 1 }}>{last ? 'Bắt đầu bài mới' : 'Bắt đầu làm bài'}</button>
        {last && (
          <button type="button" onClick={last.resume} style={{ width: '100%', marginTop: 10, height: 42, borderRadius: 10, border: '1px solid #E5E5E5', background: '#fff', color: '#171717', fontFamily: 'var(--font-sans)', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Tiếp tục bài đang viết · {MODE_LABEL[last.mode]} · lưu {ago(last.updatedAt)}</button>
        )}
      </div>
    </div>
  );
}
