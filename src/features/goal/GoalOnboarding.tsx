'use client';

import { useState } from 'react';
import { GOAL_BANDS } from './bands';
import { saveGoal, useGoal } from './useGoal';

/** The bands as choices: four tiles in a row, the chosen one outlined in blue. */
export function GoalChoices({ value, onChange }: { value: number | null; onChange: (b: number) => void }) {
  return (
    <div role="radiogroup" aria-label="Band mục tiêu" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
      {GOAL_BANDS.map((b) => {
        const on = value === b;
        return (
          <button key={b} type="button" role="radio" aria-checked={on} onClick={() => onChange(b)}
            style={{ cursor: 'pointer', height: 64, borderRadius: 10, border: 'none', boxShadow: on ? '0 0 0 2px #2F62C4' : '0 0 0 1px #E5E5E5', background: on ? '#F7F9FD' : '#fff', fontFamily: 'var(--font-serif)', fontSize: 26, fontWeight: 600, color: on ? '#2F62C4' : '#171717', fontVariantNumeric: 'tabular-nums' }}>{b}</button>
        );
      })}
    </div>
  );
}

/** Asked once, the first time a signed-in student opens the app: the band they aim for. Every essay is graded toward it. */
export function GoalOnboarding() {
  const { band, known, signedIn } = useGoal();
  const [pick, setPick] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  if (!signedIn || !known || band != null) return null;
  return (
    <div className="t-modal-back" style={{ position: 'fixed', inset: 0, background: 'rgba(20,20,19,.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 60, padding: 24 }}>
      <div role="dialog" aria-modal="true" aria-labelledby="goal-title" className="t-modal" style={{ width: '100%', maxWidth: 460, background: '#fff', borderRadius: 20, padding: '28px 28px 24px', boxShadow: '0 24px 60px rgba(20,20,19,.25)', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <span style={{ alignSelf: 'center', width: 120, height: 120, borderRadius: 12, background: '#F7F9FD', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/illustrations/climbing-a-ladder-to-achieve-dreams-and-goals.svg" alt="" style={{ width: 100, height: 100, objectFit: 'contain', mixBlendMode: 'multiply' }} />
        </span>
        <div style={{ textAlign: 'center' }}>
          <p id="goal-title" style={{ margin: 0, fontFamily: 'var(--font-sans)', fontSize: 18, fontWeight: 600, color: '#171717' }}>M-m-m-mục tiêu WRITING của bạn là gì nhở.....</p>
          <p style={{ margin: '6px 0 0', fontFamily: 'var(--font-sans)', fontSize: 13.5, lineHeight: 1.55, color: '#737373' }}>Để chúng mình dựa vào đó nhận xét và giải thích cho bạn rõ hơnnnn.<br />Bạn cũng có thể đổi trong mục Tài khoản nhế.</p>
        </div>
        <GoalChoices value={pick} onChange={setPick} />
        <button type="button" className="cl-primary" disabled={pick == null || busy} onClick={async () => { if (pick == null) return; setBusy(true); await saveGoal(pick); }}
          style={{ height: 44, borderRadius: 10, border: 'none', color: '#fff', fontFamily: 'var(--font-sans)', fontSize: 13.5, fontWeight: 600, cursor: pick == null ? 'default' : 'pointer', opacity: pick == null || busy ? 0.45 : 1 }}>Bắt đầu</button>
      </div>
    </div>
  );
}

/** "Mục tiêu" in Tài khoản: the same choices, saved as soon as one is picked. */
export function GoalSetting() {
  const { band, target } = useGoal();
  return <GoalChoices value={band ?? target} onChange={(b) => { saveGoal(b); }} />;
}
