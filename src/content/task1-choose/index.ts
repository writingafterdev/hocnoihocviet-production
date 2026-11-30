import type { T1Prompt } from '../task1';
import { BARS } from './bars';
import { LINES } from './lines';
import { MIXED } from './mixed';
import { PIES } from './pies';
import { TABLES } from './tables';
import type { T1Choose, T1Opt, T1Q, T1Unit } from './types';

export type { T1Choose, T1Group, T1Opt, T1Q, T1Unit, T1Way } from './types';

export const CHOOSE: Record<string, T1Choose> = { ...LINES, ...BARS, ...PIES, ...TABLES, ...MIXED };

const GREY = '#A3A3A3';
const PALETTE = ['#2F62C4', '#D2401B', '#E9A21F', '#2D881A', '#B0306A', '#5FAF9F', '#1F3F8A', '#77A1DD'];

/** Cell patterns ("a.*.2", "b.fish.*") → the real cell ids of the prompt (cells without a figure are left out). */
export function expandCells(pr: T1Prompt, pats: string[]): string[] {
  const out: string[] = [];
  pats.forEach((pat) => {
    const [pid, item, at] = pat.split('.');
    const p = pr.parts.find((x) => x.id === pid);
    if (!p) return;
    (item === '*' ? p.items.map((x) => x.id) : [item]).forEach((id) => {
      const row = p.data[id];
      if (!row) return;
      (at === '*' ? row.map((_, i) => i) : [Number(at)]).forEach((i) => { if (row[i] !== null && row[i] !== undefined) out.push(pid + '.' + id + '.' + i); });
    });
  });
  return [...new Set(out)];
}

/** A prompt's set with everything resolved: units filled in, patterns expanded to cell ids. Null when the prompt has none. */
export interface ResolvedChoose extends Omit<T1Choose, 'units'> { units: T1Unit[]; opt: (id: string) => T1Opt | undefined; allQs: T1Q[] }

const cache = new Map<string, ResolvedChoose | null>();
export function chooseOf(pr: T1Prompt): ResolvedChoose | null {
  if (cache.has(pr.id)) return cache.get(pr.id)!;
  const set = CHOOSE[pr.id];
  if (!set) { cache.set(pr.id, null); return null; }
  const p0 = pr.parts[0];
  const units: T1Unit[] = (set.units || (set.byCol
    ? p0.axis.labels.map((lab, i) => ({ key: String(i), name: lab, color: GREY, cells: [p0.id + '.*.' + i] }))
    : p0.items.map((it) => ({ key: it.id, name: it.name, color: it.color, cells: [p0.id + '.' + it.id + '.*'] }))))
    .map((u) => ({ ...u, color: u.color || itemColor(pr, u) || GREY, cells: expandCells(pr, u.cells) }));
  // Rows of a table all share one colour on the chart; their chips still need telling apart.
  if (!set.byCol) {
    const used = new Set<string>();
    units.forEach((u) => { if (used.has(u.color)) u.color = PALETTE.find((c) => !used.has(c)) || GREY; used.add(u.color); });
  }
  const fix = (o: T1Opt): T1Opt => ({ ...o, spot: expandCells(pr, o.spot), ring: expandCells(pr, o.ring) });
  const fixQ = (q: T1Q): T1Q => ({ ...q, opts: q.opts.map(fix) });
  const overview = set.overview.map(fixQ);
  const walk = Object.fromEntries(Object.entries(set.walk).map(([k, qs]) => [k, qs.map(fixQ)]));
  const allQs = [...overview, ...Object.values(walk).flat()];
  const byId = new Map(allQs.flatMap((q) => q.opts).map((o) => [o.id, o]));
  const out: ResolvedChoose = { ...set, units, overview, walk, allQs, opt: (id) => byId.get(id) };
  cache.set(pr.id, out);
  return out;
}

/** A unit named after one item keeps that item's colour (a country across two tables). */
function itemColor(pr: T1Prompt, u: T1Unit) {
  const ids = new Set(u.cells.map((c) => c.split('.').slice(0, 2).join('.')));
  if (ids.size === 0) return '';
  const colors = new Set([...ids].map((id) => { const [pid, item] = id.split('.'); return pr.parts.find((p) => p.id === pid)?.items.find((x) => x.id === item)?.color || ''; }));
  return colors.size === 1 ? [...colors][0] : '';
}
