'use client';

import { GOAL_BANDS } from './bands';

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

