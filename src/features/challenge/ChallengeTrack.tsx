'use client';

import type { Progress, TrialProgress } from './progress';
import './challenge.css';

export const STEP_NAMES = ['Mở 4 hộp', 'Chép mẫu', 'Mở 4 hộp còn lại', 'Viết một đoạn', 'Tải recap, đăng Threads'];

export const Tick = ({ size = 16, anim = false }: { size?: number; anim?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={anim ? 'ch-tick' : undefined}><path d="M5 12l5 5 9-10" pathLength={1} /></svg>
);

export function Dot({ state, n, size = 32 }: { state: 'done' | 'cur' | 'lock'; n: number; size?: number }) {
  const base = { width: size, height: size, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 } as const;
  if (state === 'done') return <span style={{ ...base, background: '#2D881A' }}><Tick /></span>;
  if (state === 'cur') return <span style={{ ...base, border: '2.5px solid #2F62C4', background: '#fff', boxShadow: '0 0 0 5px #DCE7F7' }}><span style={{ fontSize: size > 36 ? 20 : 14, fontWeight: 800, color: '#2F62C4' }}>{n}</span></span>;
  return <span style={{ ...base, border: '2.5px solid #D4D4D4', background: '#fff' }}><span style={{ fontSize: 14, fontWeight: 800, color: '#A3A3A3' }}>{n}</span></span>;
}

const Step = ({ state, n, extra, onGo }: { state: 'done' | 'cur' | 'lock'; n: number; extra?: string; onGo?: () => void }) => (
  <div role="button" tabIndex={0} onClick={onGo} onKeyDown={(e) => { if (e.key === 'Enter') onGo?.(); }} style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, textAlign: 'center' }}>
    <div style={{ height: 56, display: 'flex', alignItems: 'center' }}><Dot state={state} n={n} /></div>
    <div style={{ fontSize: 13, fontWeight: state === 'lock' ? 700 : 800, lineHeight: 1.3, color: state === 'lock' ? '#A3A3A3' : '#171717' }}>{STEP_NAMES[n - 1]}</div>
    {extra && <div style={{ fontSize: 13, fontWeight: 800, color: '#2F62C4' }}>{extra}</div>}
  </div>
);

const Reward = ({ src, name, on, onGo }: { src: string; name: string; on: boolean; onGo?: () => void }) => (
  <div role="button" tabIndex={0} onClick={onGo} onKeyDown={(e) => { if (e.key === 'Enter') onGo?.(); }} style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, textAlign: 'center' }}>
    <div style={{ height: 56, display: 'flex', alignItems: 'center' }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" draggable={false} style={{ height: 56, width: 'auto', ...(on ? {} : { filter: 'grayscale(1)', opacity: 0.4 }) }} />
    </div>
    <div style={{ fontSize: 13, fontWeight: 800, lineHeight: 1.3, color: on ? '#171717' : '#A3A3A3' }}>{name}</div>
  </div>
);


/** The progress line of Thử thách: five steps and the two rewards. A click on one is `go(target)`. */
export type TrackKey = 1 | 2 | 3 | 4 | 5 | 'doc' | 'gift';
export const STEP_OF: Record<TrackKey, number> = { 1: 1, 2: 2, doc: 3, 3: 3, 4: 4, 5: 5, gift: 7 };
export function ChallengeTrack({ P, go }: { P: Progress; go?: (key: TrackKey) => void }) {
  const st = P.dots;
  return (
    <div style={{ position: 'relative' }}>
      <div style={{ position: 'absolute', left: 'calc(100%/14)', right: 'calc(100%/14)', top: 27, height: 3, background: '#DCE7F7', borderRadius: 2 }} />
      <div className="ch-fill" style={{ position: 'absolute', left: 'calc(100%/14)', top: 27, height: 3, background: '#2D881A', borderRadius: 2, width: `calc(100% * ${P.p} / 7)`, maxWidth: 'calc(100% - 100%/7)' }} />
      <div className="ch-track" style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
        <Step state={st[0]} n={1} extra={P.step === 1 ? P.firstDone + '/4' : undefined} onGo={go && (() => go(1))} />
        <Step state={st[1]} n={2} onGo={go && (() => go(2))} />
        <Reward src="/illustrations/person-typing-essay-on-laptop-digital-writing-or-blogging.svg" name="Mở Tài liệu" on={P.copyDone} onGo={go && (() => go('doc'))} />
        <Step state={st[2]} n={3} extra={P.step === 3 ? P.secondDone + '/4' : undefined} onGo={go && (() => go(3))} />
        <Step state={st[3]} n={4} onGo={go && (() => go(4))} />
        <Step state={st[4]} n={5} onGo={go && (() => go(5))} />
        <Reward src="/illustrations/person-in-a-star-costume-running-happily-success-outstanding-employee-reward.svg" name="Hộp quà Pro" on={P.step === 7} onGo={go && (() => go('gift'))} />
      </div>
    </div>
  );
}

export const TRIAL_STEP_NAMES = ['Làm 1 hộp', 'Chép mẫu', 'Viết một đoạn', 'Góp ý'];
/** The progress line of "Dùng thử cùng mình": four steps and the gift. `go` (admin only) passes the steps before the one clicked. */
export function TrialTrack({ P, go, visit }: { P: TrialProgress; go?: (step: number) => void; visit?: (step: number) => void }) {
  const st = P.dots;
  /** A step reached (done, or the one in progress) opens its page for anyone (`visit`); the admin's `go` passes the steps before one not reached yet. */
  const act = (n: number) => (st[n - 1] !== 'lock' && visit ? () => visit(n) : go ? () => go(n) : undefined);
  return (
    <div style={{ position: 'relative' }}>
      <div style={{ position: 'absolute', left: 'calc(100%/10)', right: 'calc(100%/10)', top: 27, height: 3, background: '#DCE7F7', borderRadius: 2 }} />
      <div className="ch-fill" style={{ position: 'absolute', left: 'calc(100%/10)', top: 27, height: 3, background: '#2D881A', borderRadius: 2, width: `calc(100% * ${P.p} / 5)`, maxWidth: 'calc(100% - 100%/5)' }} />
      <div className="ch-track" style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' }}>
        {st.map((state, i) => (
          <div key={i} role={act(i + 1) ? 'button' : undefined} tabIndex={act(i + 1) ? 0 : undefined} title={st[i] !== 'lock' && visit ? 'Mở bước này' : undefined} onClick={act(i + 1)} onKeyDown={act(i + 1) && ((e) => { if (e.key === 'Enter') act(i + 1)!(); })} style={{ cursor: act(i + 1) ? 'pointer' : 'default', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, textAlign: 'center' }}>
            <div style={{ height: 56, display: 'flex', alignItems: 'center' }}><Dot state={state} n={i + 1} /></div>
            <div style={{ fontSize: 13, fontWeight: state === 'lock' ? 700 : 800, lineHeight: 1.3, color: state === 'lock' ? '#A3A3A3' : '#171717' }}>{TRIAL_STEP_NAMES[i]}</div>
            {i === 0 && P.step === 1 && <div style={{ fontSize: 13, fontWeight: 800, color: '#2F62C4' }}>{P.boxesDone}/1</div>}
          </div>
        ))}
        <Reward src="/illustrations/person-in-a-star-costume-running-happily-success-outstanding-employee-reward.svg" name="Hộp quà Pro" on={P.step === 5} onGo={go && (() => go(5))} />
      </div>
    </div>
  );
}

/** Where each step of "Dùng thử cùng mình" lives. */
export const TRIAL_PAGES = ['/challenge', '/challenge/copy', '/challenge/write', '/challenge/feedback'];
