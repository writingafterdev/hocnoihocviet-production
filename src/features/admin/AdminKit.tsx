'use client';

import { useState, type ReactNode } from 'react';

/* The admin page's building blocks: a soft panel with a label, a big number and a change chip; white tiles with a colour
   key; and plain-SVG charts (stacked area, bars on a track, concentric rings, a heat grid, tabbed bars). */

export const fmt = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

export function Panel({ label, value, chip, chipTone = 'up', right, children, className = '' }: { label: string; value?: ReactNode; chip?: string; chipTone?: 'up' | 'down' | 'flat'; right?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <section className={'ak-panel ' + className}>
      <div className="ak-head">
        <div className="ak-head-l">
          <p className="ak-label">{label}</p>
          {value != null && <div className="ak-value"><span>{value}</span>{chip && <em data-tone={chipTone}>{chip}</em>}</div>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

export function Segmented<T extends string | number>({ options, value, onChange, label }: { options: { v: T; t: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="ak-seg">
      {options.map((o) => <button key={String(o.v)} type="button" role="radio" aria-checked={value === o.v} onClick={() => onChange(o.v)}>{o.t}</button>)}
    </div>
  );
}

export function Tiles({ items }: { items: { label: string; value: ReactNode; color?: string }[] }) {
  return (
    <div className="ak-tiles">
      {items.map((it) => (
        <div key={it.label} className="ak-tile">
          <span className="ak-tile-l">{it.color && <i style={{ background: it.color }} />}{it.label}</span>
          <b>{it.value}</b>
        </div>
      ))}
    </div>
  );
}

const nice = (max: number) => { const p = 10 ** Math.floor(Math.log10(Math.max(1, max))); const m = max / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; };
/** A smooth path through the points that never overshoots them (monotone cubic), so stacked layers don't cross. */
const smooth = (pts: [number, number][]) => {
  const n = pts.length;
  if (n < 3) return pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join('');
  const d = pts.slice(1).map(([x, y], i) => (y - pts[i][1]) / (x - pts[i][0]));
  const m = pts.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2));
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], h = a * a + b * b;
    if (h > 9) { const t = 3 / Math.sqrt(h); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return pts.map(([x, y], i) => {
    if (!i) return `M${x},${y}`;
    const [x0, y0] = pts[i - 1], h = (x - x0) / 3;
    return `C${x0 + h},${y0 + m[i - 1] * h} ${x - h},${y - m[i] * h} ${x},${y}`;
  }).join('');
};

/** Series stacked on top of each other over the same x labels, each a soft fill under its own line. */
export function StackedArea({ labels, series, height = 220 }: { labels: string[]; series: { key: string; color: string; values: number[] }[]; height?: number }) {
  const W = 640, H = height, L = 36, B = 22, T = 8;
  const n = labels.length;
  const tops = labels.map((_, i) => series.reduce((s, x) => s + (x.values[i] || 0), 0));
  const max = nice(Math.max(4, ...tops));
  const x = (i: number) => L + (n === 1 ? 0 : (i / (n - 1)) * (W - L - 4));
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  let base = labels.map(() => 0);
  const layers = series.map((s) => {
    const lo = base, hi = base.map((b, i) => b + (s.values[i] || 0));
    base = hi;
    return { s, lo, hi };
  });
  const every = Math.ceil(n / 8);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="ak-svg" role="img" aria-label="Biểu đồ vùng">
      {[0, 0.5, 1].map((f) => <g key={f}><line x1={L} x2={W} y1={y(max * f)} y2={y(max * f)} className="ak-grid" /><text x={L - 8} y={y(max * f) + 4} textAnchor="end" className="ak-tick">{fmt(max * f)}</text></g>)}
      {layers.map(({ s, lo, hi }) => {
        const top = smooth(hi.map((v, i) => [x(i), y(v)]));
        const bottom = lo.map((v, i) => [x(i), y(v)] as [number, number]).reverse();
        return (
          <g key={s.key}>
            <path d={`${top}L${bottom.map(([a, b]) => `${a},${b}`).join('L')}Z`} fill={s.color} fillOpacity="0.16" />
            <path d={top} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" />
          </g>
        );
      })}
      {labels.map((l, i) => (i % every === 0 || i === n - 1) && <text key={i} x={x(i)} y={H - 4} textAnchor="middle" className="ak-tick">{l}</text>)}
    </svg>
  );
}

/** One rounded bar per label rising from the floor, each standing in a full-height pale track. */
export function TrackBars({ labels, values, color, height = 220 }: { labels: string[]; values: number[]; color: string; height?: number }) {
  const W = 640, H = height, L = 36, B = 22, T = 6;
  const n = labels.length;
  const max = nice(Math.max(1, ...values));
  const slot = (W - L) / n, bw = Math.max(4, Math.min(34, slot * 0.66));
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const every = Math.ceil(n / 10);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="ak-svg" role="img" aria-label="Biểu đồ cột">
      {[0, 0.5, 1].map((f) => <text key={f} x={L - 8} y={y(max * f) + 4} textAnchor="end" className="ak-tick">{fmt(max * f)}</text>)}
      {values.map((v, i) => {
        const cx = L + slot * i + (slot - bw) / 2, r = Math.min(8, bw / 2);
        return (
          <g key={i}>
            <rect x={cx} y={T} width={bw} height={H - T - B} rx={r} fill="#EBEEF4" />
            {v > 0 && <rect x={cx} y={y(v)} width={bw} height={Math.max(r * 2, H - B - y(v))} rx={r} fill={color}><title>{labels[i]}: {v}</title></rect>}
          </g>
        );
      })}
      {labels.map((l, i) => (i % every === 0 || i === n - 1) && <text key={i} x={L + slot * i + slot / 2} y={H - 4} textAnchor="middle" className="ak-tick">{l}</text>)}
    </svg>
  );
}

/** Concentric rings, outermost first, each filled to value/max over a pale track of its own colour. */
export function Rings({ rings, size = 210 }: { rings: { label: string; value: number; max: number; color: string }[]; size?: number }) {
  const c = size / 2, w = 18, gap = 6;
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} className="ak-rings" role="img" aria-label={rings.map((r) => `${r.label} ${r.value}/${r.max}`).join(', ')}>
      {rings.map((r, i) => {
        const rad = c - w / 2 - i * (w + gap), len = 2 * Math.PI * rad, f = r.max ? Math.min(1, r.value / r.max) : 0;
        return (
          <g key={r.label} transform={`rotate(-90 ${c} ${c})`}>
            <circle cx={c} cy={c} r={rad} fill="none" stroke={r.color} strokeOpacity="0.16" strokeWidth={w} />
            {f > 0 && <circle cx={c} cy={c} r={rad} fill="none" stroke={r.color} strokeWidth={w} strokeLinecap="round" strokeDasharray={`${Math.max(0.001, f * len)} ${len}`} />}
          </g>
        );
      })}
    </svg>
  );
}

/** Rows × columns of cells, each shaded by its value against the grid's highest. */
export function HeatGrid({ rows, cols, cell, color = '#2F62C4' }: { rows: string[]; cols: string[]; cell: (r: number, c: number) => number; color?: string }) {
  const all = rows.flatMap((_, r) => cols.map((__, c) => cell(r, c)));
  const max = Math.max(1, ...all);
  const every = Math.ceil(cols.length / 8);
  return (
    <div className="ak-heat" style={{ gridTemplateColumns: `auto repeat(${cols.length}, minmax(0, 1fr))` }}>
      {rows.map((rl, r) => [
        <span key={'l' + r} className="ak-heat-l">{rl}</span>,
        ...cols.map((cl, c) => { const v = cell(r, c); return <i key={r + '-' + c} title={`${rl} · ${cl}: ${v}`} style={{ background: v ? color : '#EBEEF4', opacity: v ? 0.22 + 0.78 * (v / max) : 1 }} />; }),
      ])}
      <span />
      {cols.map((cl, c) => <span key={'c' + c} className="ak-heat-c">{c % every === 0 || c === cols.length - 1 ? cl : ''}</span>)}
    </div>
  );
}

/** Tabs over lists of labelled bars: each bar's width is its share of the tab's largest value. */
export function TabBars({ tabs, aside }: { tabs: { key: string; label: string; items: { label: string; value: number; text?: string; color?: string }[]; empty?: string }[]; aside?: string }) {
  const [k, setK] = useState(tabs[0]?.key);
  const tab = tabs.find((t) => t.key === k) || tabs[0];
  const max = Math.max(1, ...tab.items.map((i) => i.value));
  return (
    <section className="ak-panel ak-tabbars">
      <div className="ak-tb-head">
        <div role="tablist" className="ak-tb-tabs">
          {tabs.map((t) => <button key={t.key} type="button" role="tab" aria-selected={t.key === tab.key} onClick={() => setK(t.key)}>{t.label}</button>)}
        </div>
        {aside && <span className="ak-tb-aside">{aside}</span>}
      </div>
      {tab.items.length ? (
        <ul>
          {tab.items.map((it) => (
            <li key={it.label}>
              <i style={{ width: `${Math.max(3, (it.value / max) * 100)}%`, background: it.color || '#DCE7F7' }} />
              <span>{it.label}</span><b>{it.text ?? fmt(it.value)}</b>
            </li>
          ))}
        </ul>
      ) : <p className="ak-muted">{tab.empty || 'Chưa có gì.'}</p>}
    </section>
  );
}
