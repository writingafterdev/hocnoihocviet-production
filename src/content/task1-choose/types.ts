/**
 * ① in Task 1, "chọn thay vì ghép": each prompt has a set of formatted multiple-choice questions written by hand.
 *
 * - Tổng quan: a few question groups about the whole chart.
 * - Mục chính (optional): which items deserve their own sentences; the rest go in groups described by ranges.
 * - Đi từng mục: questions per item or group.
 * - Chia đoạn: free; only the hard rules are checked, and the layouts in `ways` can be named.
 *
 * Every right option carries the English sentence (en) and its Vietnamese meaning (vi) for "Viết thành câu"; every wrong
 * option says why, with the chart's own numbers. Cells are chart ids "part.item.index"; "*" stands for every item or index.
 */

/** Where an option points on the chart: the chips beside it (unit keys, or "part.item" for a series), the cells kept bright, the cells ringed. */
export interface T1Look { w?: string[]; s?: string[]; r?: string[] }

export interface T1Opt { id: string; text: string; ok: boolean; who: string[]; spot: string[]; ring: string[]; why: string; en: string; vi: string }
export interface T1Q { q: string; next: string; opts: T1Opt[] }
/** What "an item" is on this prompt: a line, a sport (a column of bars), a country across two tables… */
export interface T1Unit { key: string; name: string; color?: string; cells: string[]; /** The chart it belongs to, on prompts with several (Mục chính splits by it). */ sec?: string }
export interface T1Group { key: string; members: string[]; name: string; preview: string }
export interface T1Way { way: string; d1: string[]; d2: string[]; s1: string; s2: string }

export interface T1Choose {
  /** Default: the items of the first part. */
  units?: T1Unit[];
  /** Units are the axis labels of part a (sports), not its items (watching / participating). */
  byCol?: boolean;
  /** Headings for the Mục chính sections (sec → title); defaults to the part's title. */
  secTitles?: Record<string, string>;
  overview: T1Q[];
  main?: { correct: string[]; why: Record<string, [boolean, string]>; groups: T1Group[] };
  /** Questions per item (unit key) or group (group key). */
  walk: Record<string, T1Q[]>;
  walkLabel: string;
  /** The layouts Chia đoạn can name; any other layout that passes the rules is fine too. */
  ways: T1Way[];
  /** On mixed prompts: which chart each walk key belongs to (one paragraph must not hold two), and the charts' names. */
  chartOf?: Record<string, string>;
  chartName?: Record<string, string>;
  /** Numbers the texts may use beyond the chart's data (a total printed in a title). Checked by scripts/check-task1.mjs. */
  nums?: number[];
}

const look = (l: T1Look = {}) => ({ who: l.w || [], spot: l.s || [], ring: l.r || [] });
/** A right option: what it says, where it points, the English sentence and its Vietnamese meaning. */
export const R = (id: string, text: string, l: T1Look, en: string, vi: string): T1Opt => ({ id, text, ok: true, ...look(l), why: '', en, vi });
/** A wrong option: what it says, where it points, and why it is wrong (with the chart's numbers). */
export const X = (id: string, text: string, l: T1Look, why: string): T1Opt => ({ id, text, ok: false, ...look(l), why, en: '', vi: '' });
export const Q = (q: string, next: string, ...opts: T1Opt[]): T1Q => ({ q, next, opts });
/** Cell ids of one part: cells('a')('fish', 0, 5) → ['a.fish.0', 'a.fish.5']; ('fish', '*') → every column of fish. */
export const cells = (part: string) => (item: string, ...at: (number | '*')[]) => (at.length ? at : ['*']).map((i) => part + '.' + item + '.' + i);
export const W = (way: string, d1: string[], d2: string[], s1: string, s2: string): T1Way => ({ way, d1, d2, s1, s2 });
