'use client';

import Link from 'next/link';
import type { Statement } from '@/content/statements';
import { ENDS } from '@/features/task2/chain-coach/ends';
import { primaryBtn } from '@/features/task2/chain-coach/ui';
import { Tick } from './ChallengeTrack';
import './challenge.css';

/** Pieces the challenge home and the buyer's "Dùng thử cùng mình" home share: the box colours, the kaomoji, the big button and a box tile. */
export const PALETTE: [string, string][] = [['#D2401B', '#fff'], ['#FFC73C', '#2B2100'], ['#2D881A', '#fff'], ['#FFA0C1', '#3A0F22'], ['#2F62C4', '#fff'], ['#FFC73C', '#2B2100'], ['#D2401B', '#fff'], ['#FFA0C1', '#3A0F22']];
export const KAO: Record<string, string> = { box1: '(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧', box2: '(๑˃ᴗ˂)ﻭ', copy: 'φ(．．)ノ', write: '✎ (•̀ᴗ•́ )', share: '٩(◕‿◕｡)۶', wait: '(｡•́︿•̀｡)', gift: '(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧' };

export const heroBtn = { ...primaryBtn, height: 52, padding: '0 30px', borderRadius: 10, fontSize: 17, fontWeight: 800 } as const;

export function Tile({ i, s, mode, open, onFlip, tour }: { i: number; s: Statement; mode: 'done' | 'closed' | 'locked'; open: boolean; onFlip: () => void; /** The box the guide points at. */ tour?: boolean }) {
  const [bg, ink] = PALETTE[i];
  const ends = ENDS[s.kind];
  const kind = ends.start + ' → ' + ends.end;
  if (mode === 'done') {
    return (
      <div style={{ height: 150 }}>
        <div style={{ height: '100%', borderRadius: 12, border: '1px solid rgba(0,0,0,.1)', padding: 14, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#fff' }}>
          <span style={{ display: 'inline-flex', width: 26, height: 26, borderRadius: '50%', background: '#2D881A', alignItems: 'center', justifyContent: 'center' }}><Tick /></span>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
            <div style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.3 }}>{kind}</div>
            <Link href={'/drills?s=' + encodeURIComponent(s.id)} aria-label={'Xem lại mạch ý hộp ' + (i + 1)} style={{ fontSize: 13, fontWeight: 700, color: '#2F62C4' }}>Xem lại</Link>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div data-tour={tour ? 'challenge-box' : undefined} className={'ch-fl' + (open && mode === 'closed' ? ' on' : '') + (mode === 'locked' ? ' locked' : '')}>
      <div className="ch-fi">
        <button type="button" className="ch-ff" style={{ background: bg, color: ink }} disabled={mode === 'locked'} onClick={onFlip} aria-label={'Lật hộp ' + (i + 1)}>?</button>
        <div className="ch-fb" style={{ background: '#fff', border: '2px solid ' + bg, padding: '12px 14px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}>
          {open && <>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#737373' }}>{kind}</div>
            <div style={{ fontSize: 14, fontWeight: 800, lineHeight: 1.3, marginTop: 4 }}>{s.start} → {s.end}</div>
          </div>
          <Link className="cl-btn cl-primary" href={'/prove?s=' + encodeURIComponent(s.id) + '&c=1'} data-tour="challenge-go" style={{ ...primaryBtn, width: '100%', height: 36, borderRadius: 9, fontSize: 13, fontWeight: 800 }}>Làm hộp này</Link>
          </>}
        </div>
      </div>
    </div>
  );
}


/** The steps after the boxes, as cards under them: where to go for Chép sample, Viết một đoạn and Góp ý. */
export const STEP_CARDS = [
  { title: 'Chép sample', button: 'Chép sample', href: '/challenge/copy', accent: '#2F62C4' },
  { title: 'Viết một đoạn', button: 'Viết đoạn', href: '/challenge/write', accent: '#2F62C4' },
  { title: 'Góp ý', button: 'Góp ý', href: '/challenge/feedback', accent: '#2F62C4' },
];

/** The one mạch ý a buyer does first in "Dùng thử cùng mình": a plain task card (what it connects, one button), the same shape as the step cards beside it. */
export function ChainCard({ s, done }: { s: Statement; done: boolean }) {
  const ends = ENDS[s.kind];
  return (
    <div style={{ minHeight: 150, borderRadius: 12, padding: '14px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10, background: '#fff', border: done ? '1px solid rgba(0,0,0,.1)' : '2px solid #2F62C4' }}>
      {done ? <span style={{ display: 'inline-flex', width: 26, height: 26, borderRadius: '50%', background: '#2D881A', alignItems: 'center', justifyContent: 'center' }}><Tick /></span> : <span style={{ height: 26 }} />}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#737373' }}>{ends.start + ' → ' + ends.end}</div>
          <div style={{ fontSize: 14, fontWeight: 800, lineHeight: 1.3, marginTop: 4 }}>{s.start} → {s.end}</div>
        </div>
        {/* Done: the mạch ý they built, in Lịch sử (the drill itself would open empty). */}
        <Link className={'cl-btn' + (done ? '' : ' cl-primary')} href={done ? '/drills?s=' + encodeURIComponent(s.id) : '/prove?s=' + encodeURIComponent(s.id) + '&c=1'} style={done ? { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', height: 36, borderRadius: 9, fontSize: 13, fontWeight: 800, border: '1px solid rgba(0,0,0,.12)', background: '#fff', color: '#171717', fontFamily: 'var(--font-sans)' } : { ...primaryBtn, width: '100%', height: 36, borderRadius: 9, fontSize: 13, fontWeight: 800 }}>{done ? 'Xem lại' : 'Làm mạch ý'}</Link>
      </div>
    </div>
  );
}

export function StepCard({ card, state }: { card: (typeof STEP_CARDS)[number]; state: 'done' | 'cur' | 'lock' }) {
  const lock = state === 'lock', done = state === 'done';
  return (
    <div style={{ height: 150, borderRadius: 12, padding: '14px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#fff', border: lock ? '1px solid rgba(0,0,0,.08)' : done ? '1px solid rgba(0,0,0,.1)' : '2px solid ' + card.accent }}>
      {done ? <span style={{ display: 'inline-flex', width: 26, height: 26, borderRadius: '50%', background: '#2D881A', alignItems: 'center', justifyContent: 'center' }}><Tick /></span> : <span style={{ height: 26 }} />}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontSize: 14, fontWeight: 800, lineHeight: 1.3, color: lock ? '#A3A3A3' : '#171717' }}>{card.title}</div>
        {!lock && <Link className={'cl-btn' + (done ? '' : ' cl-primary')} href={card.href} style={done ? { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', height: 36, borderRadius: 9, fontSize: 13, fontWeight: 800, border: '1px solid rgba(0,0,0,.12)', background: '#fff', color: '#171717', fontFamily: 'var(--font-sans)' } : { ...primaryBtn, width: '100%', height: 36, borderRadius: 9, fontSize: 13, fontWeight: 800 }}>{done ? 'Mở lại' : card.button}</Link>}
      </div>
    </div>
  );
}
