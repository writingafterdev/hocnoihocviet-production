'use client';

import { useState } from 'react';
import type { T1Part, T1Prompt } from '@/content/task1';
import { CL } from '@/core/chain/constants';
import { fmt, num } from '@/core/task1/engine';

/** How a chart lights up: `spot` keeps those cells bright and fades the rest, `isHinted` rings a cell (and shows its number).
 * The click handlers are from the old chip flow; the choose flow draws the chart read-only. */
export interface ChartActions { interactive: boolean; isIn: (id: string) => boolean; isHinted: (id: string) => boolean; onCell: (id: string) => void; onGroup: (g: string) => void; /** The walkthrough's line: drawn thicker, the others faded. */ focus?: string; /** A picked comment's numbers after grading: kept bright, the rest faded. */ spot?: string[] }

/** A number with its unit, in English as the prompt prints it. */
const en = (p: T1Part, v: number | null) => fmt(v) + p.unitEn;

/** A chart's width: in the writing column (compact) it fills the column, else its drawing size. */
const box = (w: number, compact?: boolean) => (compact ? { width: '100%', maxWidth: 600 } : { width: w, maxWidth: '100%' });

const L = 44, R = 12, TOP = 12, BOTTOM = 30;

/** How strongly a mark shows: faded when the walkthrough points at another item, or when a picked comment is about other numbers. */
function shade(act: ChartActions, itemId: string, id: string | null, faded: number) {
  if (act.focus) return act.focus === itemId ? 1 : faded;
  if (act.spot && act.spot.length) return id ? (act.spot.includes(id) ? 1 : faded) : act.spot.some((x) => x.split('.')[1] === itemId) ? 1 : faded;
  return 1;
}

function Glyph({ shapes }: { shapes: [string, string, number, string, string?][] }) {
  return <svg width="22" height="14" viewBox="0 0 28 18" fill="none" aria-hidden="true">{shapes.map((s, i) => <path key={i} d={s[0]} stroke={s[1]} fill={s[4] || 'none'} strokeWidth={s[2]} strokeLinecap={s[3] as 'round'} strokeLinejoin="round" />)}</svg>;
}
export { Glyph };

/** The numbers of the one year (group, pie) the student clicked, in the top corner away from it, so it never runs off the chart.
 * `at` is how far across the chart the mark is, 0–1. */
function Tip({ part: p, ai, at }: { part: T1Part; ai: number; at: number }) {
  return (
    <div role="status" style={{ position: 'absolute', top: 4, ...(at > 0.5 ? { left: 0 } : { right: 0 }), maxWidth: '75%', zIndex: 5, pointerEvents: 'none', padding: '7px 10px', borderRadius: 8, background: '#fff', boxShadow: '0 0 0 1px rgba(0,0,0,.08), 0 8px 24px -8px rgba(0,0,0,.25)', display: 'flex', flexDirection: 'column', gap: 3, fontSize: 12.5, color: CL.ink7 }}>
      {p.axis.labels[ai] && <b style={{ fontWeight: 700, color: CL.ink }}>{p.axis.labels[ai]}</b>}
      {p.items.map((it) => { const v = p.data[it.id][ai]; return v === null ? null : (
        <span key={it.id} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: 2, background: it.color }} />{it.name}<b style={{ marginLeft: 'auto', paddingLeft: 10, fontWeight: 700, color: CL.ink, whiteSpace: 'nowrap' }}>{en(p, v)}</b>
        </span>
      ); })}
    </div>
  );
}

/** Which year the student clicked, on a chart that is read-only; clicking it again closes it. */
function usePicked() {
  const [sel, setSel] = useState<number | null>(null);
  return [sel, (ai: number) => setSel((x) => (x === ai ? null : ai))] as const;
}

/** A line chart drawn in our style; points that sit on top of each other open a small list to pick from. */
export function LineChart({ part: p, act, compact }: { part: T1Part; act: ChartActions; compact?: boolean }) {
  // Compact (③ Viết bài, a narrow column): a smaller drawing area, so the labels stay readable once it is scaled to the column.
  const W = compact ? 460 : 760, H = compact ? 280 : 300, fs = compact ? 12 : 10.5;
  const [picker, setPicker] = useState<{ x: number; y: number; ids: string[] } | null>(null);
  const [sel, pick] = usePicked();
  const n = p.axis.labels.length, PW = W - L - R, PH = H - TOP - BOTTOM, max = p.max || 100, step = p.step || max / 5, min = p.min || 0;
  const xs = (i: number) => L + 8 + (i * (PW - 16)) / Math.max(1, n - 1);
  const ys = (v: number) => TOP + PH - ((v - min) / (max - min)) * PH;
  const grid: number[] = []; for (let t = min; t <= max + 1e-9; t += step) grid.push(Math.round(t * 100) / 100);
  const dots = p.items.flatMap((it) => p.data[it.id].map((v, ai) => (v === null ? null : { id: p.id + '.' + it.id + '.' + ai, it, ai, v, cx: xs(ai), cy: ys(v) })).filter(Boolean)) as { id: string; it: T1Part['items'][number]; ai: number; v: number; cx: number; cy: number }[];
  const click = (d: (typeof dots)[number]) => {
    if (!act.interactive) return pick(d.ai);
    const near = dots.filter((e) => Math.abs(e.cx - d.cx) < 9 && Math.abs(e.cy - d.cy) < 9);
    if (near.length > 1) setPicker({ x: d.cx, y: d.cy, ids: near.map((e) => e.id) });
    else { setPicker(null); act.onCell(d.id); }
  };
  const link = act.interactive ? 't1-link' : '';
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, ...box(W, compact) }}>
      <div data-tour={'part:' + p.id} style={{ position: 'relative', width: '100%' }}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block', overflow: 'visible' }} role="img" aria-label={p.title}>
          {grid.map((t) => <g key={t}><line x1={L} x2={W - R} y1={ys(t)} y2={ys(t)} stroke={t > min ? CL.ink1 : CL.ink3} /><text x={L - 8} y={ys(t) + 3.5} fontSize={fs} fill={CL.ink5} textAnchor="end">{num(t)}</text></g>)}
          {p.items.map((it) => {
            const pts = p.data[it.id].map((v, ai) => (v === null ? null : xs(ai).toFixed(1) + ',' + ys(v).toFixed(1))).filter(Boolean).join(' ');
            return <polyline key={it.id} points={pts} fill="none" stroke={it.color} strokeWidth={act.focus === it.id ? 4 : 2.5} opacity={shade(act, it.id, null, 0.2) * (sel === null ? 1 : 0.35)} strokeLinejoin="round" strokeLinecap="round" />;
          })}
          {/* The whole strip above and below a year is its click target: dots this close together are hard to hit. */}
          {!act.interactive && p.axis.labels.map((lab, ai) => (
            <rect key={ai} x={xs(ai) - (PW - 16) / Math.max(1, n - 1) / 2} y={TOP} width={(PW - 16) / Math.max(1, n - 1)} height={H - TOP} fill="transparent" style={{ cursor: 'pointer' }} onClick={() => pick(ai)} />
          ))}
          {sel !== null && <line x1={xs(sel)} x2={xs(sel)} y1={TOP} y2={TOP + PH} stroke={CL.ink5} strokeDasharray="4 4" />}
          {p.axis.labels.map((lab, ai) => {
            const shown = p.axis.show ? p.axis.show.includes(ai) : ai % Math.ceil(n / 8) === 0;
            // The picked year is always written; a label too close to it makes way.
            if (sel === null ? !shown : ai !== sel && (!shown || Math.abs(xs(ai) - xs(sel)) < (compact ? 46 : 52))) return null;
            return (
              <text key={ai} x={xs(ai)} y={H - 10} fontSize={fs + 0.5} fontWeight={ai === sel ? 800 : 500} fill={ai === sel ? CL.ink : CL.ink6} textAnchor="middle" className={link} style={{ cursor: 'pointer' }} onClick={() => (act.interactive ? act.onGroup(p.id + '>col:' + ai) : pick(ai))}>
                <title>{act.interactive ? 'Chọn cả ' + lab : lab}</title>{lab}
              </text>
            );
          })}
          {dots.map((d) => {
            const on = act.isIn(d.id), hint = act.isHinted(d.id);
            return (
              <g key={d.id} onClick={() => click(d)} opacity={shade(act, d.it.id, d.id, 0.2) * (sel === null || sel === d.ai ? 1 : 0.25)} style={{ cursor: 'pointer' }}>
                <title>{d.it.name + ', ' + p.axis.labels[d.ai] + ': ' + en(p, d.v)}</title>
                {(on || hint) && <circle cx={d.cx} cy={d.cy} r={9} fill="none" stroke={on ? d.it.color : '#FFC73C'} strokeWidth={2.5} />}
                <circle cx={d.cx} cy={d.cy} r={sel === d.ai ? 6.5 : 5} fill={d.it.color} stroke="#fff" strokeWidth={2} />
                {hint && <text x={d.cx} y={d.cy - 14} fontSize={fs + 1} fontWeight={700} fill={CL.ink} textAnchor="middle" style={{ pointerEvents: 'none' }}>{fmt(d.v)}</text>}
                <circle cx={d.cx} cy={d.cy} r={11} fill="transparent" />
              </g>
            );
          })}
        </svg>
        {sel !== null && <Tip part={p} ai={sel} at={xs(sel) / W} />}
        {picker && (
          <div role="menu" style={{ position: 'absolute', left: `${((Math.min(picker.x + 10, W - 220)) / W) * 100}%`, top: `${(Math.max(0, picker.y - 14) / H) * 100}%`, zIndex: 5, width: 210, padding: 6, borderRadius: 10, background: '#fff', boxShadow: '0 0 0 1px rgba(0,0,0,.08), 0 8px 24px -8px rgba(0,0,0,.25)', display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ display: 'flex', alignItems: 'center', padding: '2px 4px 4px 6px', fontSize: 11.5, fontWeight: 500, color: CL.ink5 }}>Các điểm trùng nhau
              <button type="button" className="cl-btn" onClick={() => setPicker(null)} aria-label="Đóng" style={{ marginLeft: 'auto', width: 22, height: 22, border: 'none', background: 'none', color: CL.ink5, cursor: 'pointer' }}>×</button>
            </span>
            {picker.ids.map((id) => { const d = dots.find((e) => e.id === id)!; return (
              <button key={id} type="button" role="menuitem" className="t1-row" onClick={() => { setPicker(null); act.onCell(id); }} style={{ display: 'flex', alignItems: 'center', gap: 8, height: 30, padding: '0 8px', border: 'none', borderRadius: 7, background: 'none', fontSize: 12.5, fontWeight: 500, color: CL.ink, cursor: 'pointer', textAlign: 'left', whiteSpace: 'nowrap' }}>
                <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 99, background: d.it.color, flexShrink: 0 }} />{d.it.name + ' · ' + p.axis.labels[d.ai] + ' · ' + en(p, d.v)}
              </button>
            ); })}
          </div>
        )}
      </div>
      <Legend part={p} act={act} compact={compact} />
    </div>
  );
}

/** The chart's key: a name adds every value of that item (a whole line, or every bar of one colour). */
function Legend({ part: p, act, compact, values }: { part: T1Part; act: ChartActions; compact?: boolean; values?: boolean }) {
  const link = act.interactive ? 't1-link' : '';
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: compact ? '6px 12px' : 14, justifyContent: 'center' }}>
      {p.items.map((it) => (
        <span key={it.id} data-tour={'item:' + it.id} className={link} title={act.interactive ? 'Chọn cả ' + it.name : ''} onClick={() => act.interactive && act.onGroup(p.id + '>item:' + it.id)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: compact ? 11.5 : 12.5, color: CL.ink7 }}>
          <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 2, background: it.color }} />{it.name}{values && <b style={{ fontWeight: 600, color: CL.ink }}>{en(p, p.data[it.id][0])}</b>}
        </span>
      ))}
    </div>
  );
}

/** A label cut in two at the space nearest its middle (one line when it has no space). */
function splitMiddle(lab: string) {
  const mid = lab.length / 2; let at = -1;
  for (let i = 0; i < lab.length; i++) if (lab[i] === ' ' && (at < 0 || Math.abs(i - mid) < Math.abs(at - mid))) at = i;
  return at < 0 ? [lab] : [lab.slice(0, at), lab.slice(at + 1)];
}

/** A grouped bar chart in the same style: one group per axis label, one bar per item; a bar adds its number, a label below adds the whole group. */
export function BarChart({ part: p, act, compact }: { part: T1Part; act: ChartActions; compact?: boolean }) {
  const W = compact ? 460 : 760, H = compact ? 280 : 300, fs = compact ? 12 : 10.5;
  const n = p.axis.labels.length, PW = W - L - R, PH = H - TOP - BOTTOM, max = p.max || 100, step = p.step || max / 5, min = p.min || 0;
  const ys = (v: number) => TOP + PH - ((v - min) / (max - min)) * PH;
  const grid: number[] = []; for (let t = min; t <= max + 1e-9; t += step) grid.push(Math.round(t * 100) / 100);
  const [sel, pick] = usePicked();
  const gw = PW / n, bw = Math.max(4, Math.min(compact ? 18 : 26, (gw - (compact ? 6 : 12)) / p.items.length));
  const link = act.interactive ? 't1-link' : '';
  // Long labels under narrow groups go on two lines.
  const lines = (lab: string) => (lab.length * fs * 0.55 > gw - 4 ? splitMiddle(lab) : [lab]);
  // One label size for the whole axis, small enough that the longest line fits its group.
  const longest = Math.max(...p.axis.labels.map((l) => Math.max(...lines(l).map((x) => x.length))));
  const lfs = Math.max(8, Math.min(fs + 0.5, (gw - 4) / (longest * 0.56)));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, ...box(W, compact) }}>
      <div data-tour={'part:' + p.id} style={{ position: 'relative', width: '100%' }}>
        <svg viewBox={`0 0 ${W} ${H + 12}`} width="100%" style={{ display: 'block', overflow: 'visible' }} role="img" aria-label={p.title}>
          {grid.map((t) => <g key={t}><line x1={L} x2={W - R} y1={ys(t)} y2={ys(t)} stroke={t > min ? CL.ink1 : CL.ink3} /><text x={L - 8} y={ys(t) + 3.5} fontSize={fs} fill={CL.ink5} textAnchor="end">{num(t)}</text></g>)}
          {p.axis.labels.map((lab, ai) => {
            const gx = L + ai * gw + (gw - bw * p.items.length) / 2;
            return (
              <g key={ai} opacity={sel === null || sel === ai ? 1 : 0.3}>
                {!act.interactive && <rect x={L + ai * gw} y={TOP} width={gw} height={H - TOP} fill="transparent" style={{ cursor: 'pointer' }} onClick={() => pick(ai)} />}
                {p.items.map((it, k) => {
                  const v = p.data[it.id][ai]; if (v === null) return null;
                  const id = p.id + '.' + it.id + '.' + ai, on = act.isIn(id), hint = act.isHinted(id), x = gx + k * bw, y = ys(v), h = Math.max(1, TOP + PH - y);
                  return (
                    <g key={it.id} onClick={() => (act.interactive ? act.onCell(id) : pick(ai))} opacity={shade(act, it.id, id, 0.2)} style={{ cursor: 'pointer' }}>
                      <title>{it.name + ', ' + lab + ': ' + en(p, v)}</title>
                      {(on || hint) && <rect x={x - 2.5} y={y - 3} width={bw + 3} height={h + 3} rx={4} fill="none" stroke={on ? it.color : '#FFC73C'} strokeWidth={2.5} />}
                      <rect x={x} y={y} width={bw - 2} height={h} rx={2} fill={it.color} />
                      {hint && <text x={x + (bw - 2) / 2} y={y - 8} fontSize={fs} fontWeight={700} fill={CL.ink} textAnchor="middle" style={{ pointerEvents: 'none' }}>{fmt(v)}</text>}
                    </g>
                  );
                })}
                <text x={L + ai * gw + gw / 2} y={H - 10} fontSize={lfs} fontWeight={ai === sel ? 800 : 500} fill={ai === sel ? CL.ink : CL.ink6} textAnchor="middle" className={link} style={{ cursor: 'pointer' }} onClick={() => (act.interactive ? act.onGroup(p.id + '>col:' + ai) : pick(ai))}>
                  <title>{act.interactive ? 'Chọn cả ' + lab : lab}</title>
                  {lines(lab).map((t, i) => <tspan key={i} x={L + ai * gw + gw / 2} dy={i ? lfs + 2 : 0}>{t}</tspan>)}
                </text>
              </g>
            );
          })}
        </svg>
        {sel !== null && <Tip part={p} ai={sel} at={(L + sel * gw + gw / 2) / W} />}
      </div>
      <Legend part={p} act={act} compact={compact} />
    </div>
  );
}

/** Pie charts, one per axis label (a year), side by side: a slice adds its number, the label under a pie adds the whole pie. */
export function PieChart({ part: p, act, compact }: { part: T1Part; act: ChartActions; compact?: boolean }) {
  // A single pie (no years) is drawn smaller so two can sit side by side; its key carries the numbers.
  const n = p.axis.labels.length, single = n === 1, W = compact ? 400 : single ? 320 : 760;
  const R = Math.min(compact ? 70 : 96, (W / n - 24) / 2), gap = W / n, hasLab = p.axis.labels.some((l) => l);
  const H = R * 2 + 16 + (hasLab ? 34 : 8), fs = compact ? 12 : 11.5;
  const link = act.interactive ? 't1-link' : '';
  const [sel, pick] = usePicked();
  const pt = (cx: number, cy: number, r: number, a: number) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, ...box(W, compact) }}>
      <div data-tour={'part:' + p.id} style={{ position: 'relative', width: '100%' }}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block', overflow: 'visible' }} role="img" aria-label={p.title}>
          {p.axis.labels.map((lab, ai) => {
            const cx = gap * ai + gap / 2, cy = R + 8;
            const vals = p.items.map((it) => p.data[it.id][ai] ?? 0), tot = vals.reduce((a, b) => a + b, 0) || 1;
            let acc = 0;
            const slices = p.items.map((it, k) => {
              const v = vals[k], a0 = (acc / tot) * Math.PI * 2, a1 = ((acc + v) / tot) * Math.PI * 2; acc += v;
              return { it, v, a0, a1, id: p.id + '.' + it.id + '.' + ai };
            }).filter((x) => x.v > 0);
            return (
              <g key={ai} opacity={sel === null || sel === ai ? 1 : 0.3}>
                {slices.map(({ it, v, a0, a1, id }) => {
                  const on = act.isIn(id), hint = act.isHinted(id), full = a1 - a0 > Math.PI * 2 - 1e-6;
                  const [x0, y0] = pt(cx, cy, R, a0), [x1, y1] = pt(cx, cy, R, a1), large = a1 - a0 > Math.PI ? 1 : 0;
                  const d = full ? `M${cx} ${cy - R}A${R} ${R} 0 1 1 ${cx - 0.01} ${cy - R}Z` : `M${cx} ${cy}L${x0} ${y0}A${R} ${R} 0 ${large} 1 ${x1} ${y1}Z`;
                  const mid = (a0 + a1) / 2, small = v / tot < 0.08, [lx, ly] = pt(cx, cy, small ? R + 16 : R * 0.62, mid), tiny = v / tot < 0.03;
                  return (
                    <g key={it.id} onClick={() => (act.interactive ? act.onCell(id) : pick(ai))} opacity={shade(act, it.id, id, 0.25)} style={{ cursor: 'pointer' }}>
                      <title>{it.name + (lab ? ', ' + lab : '') + ': ' + en(p, v)}</title>
                      <path d={d} fill={it.color} stroke={on ? CL.ink : hint ? '#FFC73C' : '#fff'} strokeWidth={on || hint ? 3 : 1.5} strokeLinejoin="round" />
                      {!tiny && <text x={lx} y={ly + 4} fontSize={fs} fontWeight={700} textAnchor="middle" fill={small ? CL.ink7 : '#fff'} style={{ pointerEvents: 'none' }}>{en(p, v)}</text>}
                    </g>
                  );
                })}
                {hasLab && (
                  <text x={cx} y={cy + R + 26} fontSize={fs + 1} fontWeight={600} fill={CL.ink} textAnchor="middle" className={link} style={{ cursor: 'pointer' }} onClick={() => (act.interactive ? act.onGroup(p.id + '>col:' + ai) : pick(ai))}>
                    <title>{act.interactive ? 'Chọn cả ' + lab : lab}</title>{lab}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        {sel !== null && <Tip part={p} ai={sel} at={(gap * sel + gap / 2) / W} />}
      </div>
      <Legend part={p} act={act} compact={compact} values={single} />
    </div>
  );
}

/** A table: a cell adds its number; a row or column name adds the whole row or column (an item, or one label of the axis). */
export function TableChart({ part: p, act, compact }: { part: T1Part; act: ChartActions; compact?: boolean }) {
  const A = p.axis, link = act.interactive ? 't1-link' : '';
  const cols = p.rowsAreAxis ? p.items.length : A.labels.length;
  const W = compact ? 400 : Math.min(760, 150 + 120 * cols);
  const fs = compact ? 12.5 : 13.5;
  // Tables show every figure in full (1,064,000, not 1.06 million), as the prompt's table does.
  const show = (v: number | null) => (v === null ? '—' : num(v) + (p.unit.trim() === '%' ? '%' : ''));
  const cell = (itemId: string, ai: number) => {
    const id = p.id + '.' + itemId + '.' + ai, on = act.isIn(id), hint = act.isHinted(id), v = p.data[itemId][ai], it = p.items.find((x) => x.id === itemId)!;
    return (
      <td key={id} onClick={() => act.interactive && v !== null && act.onCell(id)} title={it.name + (A.labels[ai] ? ', ' + A.labels[ai] : '') + ': ' + en(p, v)}
        style={{ padding: compact ? '6px 5px' : '8px 12px', textAlign: 'right', fontSize: fs, fontWeight: 500, fontVariantNumeric: 'tabular-nums', color: CL.ink, cursor: act.interactive && v !== null ? 'pointer' : 'default', borderBottom: '1px solid ' + CL.ink1, background: on ? '#EEF3FC' : hint ? '#FFF7E0' : 'transparent', boxShadow: on ? 'inset 0 0 0 2px #77A1DD' : hint ? 'inset 0 0 0 2px #FFC73C' : 'none', opacity: shade(act, itemId, id, 0.3) }}>
        {show(v)}
      </td>
    );
  };
  const th = (key: string, label: string, group: string, align: 'left' | 'right', tour?: string) => (
    <th key={key} data-tour={tour} scope="col" style={{ padding: compact ? '6px 5px' : '8px 12px', textAlign: align, fontSize: fs - 1, fontWeight: 600, color: CL.ink7, background: '#F5F5F5', borderBottom: '1px solid ' + CL.ink2 }}>
      {label && <span className={link} title={act.interactive ? 'Chọn cả ' + label : ''} onClick={() => act.interactive && act.onGroup(group)}>{label}</span>}
    </th>
  );
  const rowHead = (key: string, label: string, group: string, tour?: string) => (
    <th key={key} data-tour={tour} scope="row" style={{ padding: compact ? '6px 5px' : '8px 12px', textAlign: 'left', fontSize: fs, fontWeight: 600, color: CL.ink, borderBottom: '1px solid ' + CL.ink1, whiteSpace: compact ? 'normal' : 'nowrap' }}>
      <span className={link} title={act.interactive ? 'Chọn cả ' + label : ''} onClick={() => act.interactive && act.onGroup(group)}>{label}</span>
    </th>
  );
  return (
    <div data-tour={'part:' + p.id} style={{ ...box(W, compact), overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', borderRadius: 10, overflow: 'hidden', boxShadow: '0 0 0 1px ' + CL.ink2 }}>
        <thead>
          <tr>
            {th('corner', '', '', 'left')}
            {p.rowsAreAxis
              ? p.items.map((it) => th(it.id, it.name, p.id + '>item:' + it.id, 'right', 'item:' + it.id))
              : A.labels.map((lab, ai) => th('c' + ai, lab, p.id + '>col:' + ai, 'right'))}
          </tr>
        </thead>
        <tbody>
          {p.rowsAreAxis
            ? A.labels.map((lab, ai) => <tr key={ai}>{rowHead('r' + ai, lab, p.id + '>col:' + ai)}{p.items.map((it) => cell(it.id, ai))}</tr>)
            : p.items.map((it) => <tr key={it.id}>{rowHead('r' + it.id, it.name, p.id + '>item:' + it.id, 'item:' + it.id)}{A.labels.map((_, ai) => cell(it.id, ai))}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

/** Our wordmark, faint and tilted across a chart, so a shared screenshot says where it came from. Clicks pass through; a clicked number's box sits above it. */
function Signature() {
  return (
    <span aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', pointerEvents: 'none' }}>
      <img src="/assets/brand/wordmark.svg" alt="" draggable={false} style={{ width: '80%', maxWidth: 420, maxHeight: '80%', objectFit: 'contain', transform: 'rotate(-18deg)', filter: 'grayscale(1)', opacity: 0.035, mixBlendMode: 'multiply', userSelect: 'none' }} />
    </span>
  );
}

/** The prompt's charts, centred, with space between them: line, bar and pie charts and tables. */
export function Charts({ prompt, act, compact }: { prompt: T1Prompt; act: ChartActions; compact?: boolean }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: compact ? 24 : 44 }}>
      {/* A table already prints every number: only the drawn charts are clicked, and the guide rings those. */}
      {prompt.parts.map((p) => (
        <div key={p.id} data-tour={p.kind === 'line' || p.kind === 'bars' || p.kind === 'pies' ? 't1-chart' : undefined} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: compact ? 10 : 16, width: compact ? '100%' : undefined, position: 'relative' }}>
          <span className={prompt.parts.length > 1 && act.interactive ? 't1-link' : ''} onClick={() => prompt.parts.length > 1 && act.interactive && act.onGroup(p.id)} style={{ fontSize: compact ? 12.5 : 13.5, fontWeight: 600, color: CL.ink, textAlign: 'center' }}>{p.title}</span>
          {p.kind === 'line' ? <LineChart part={p} act={act} compact={compact} /> : p.kind === 'bars' ? <BarChart part={p} act={act} compact={compact} /> : p.kind === 'pies' ? <PieChart part={p} act={act} compact={compact} /> : p.kind === 'table' ? <TableChart part={p} act={act} compact={compact} /> : <span style={{ fontSize: 13, color: CL.ink5 }}>Dạng biểu đồ này sẽ có ở bước sau.</span>}
          <Signature />
        </div>
      ))}
    </div>
  );
}
