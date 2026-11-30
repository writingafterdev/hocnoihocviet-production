/**
 * ① Tổng quan → ② Mục chính → ③ Đi từng mục → ④ Chia đoạn: what each step needs, worked out from the attempt's picks.
 * The questions live in content/task1-choose (written per prompt); nothing here calls the AI.
 */
import type { T1Prompt } from '@/content/task1';
import type { ResolvedChoose, T1Opt, T1Q, T1Way } from '@/content/task1-choose';

export interface ChooseState {
  /** Every option picked, right or wrong (wrong picks stay marked so the student sees what they tried). */
  picks: string[];
  /** Mục chính: the units chosen to get their own sentences, and whether they were checked. */
  mainSel: string[];
  mainChecked: boolean;
  /** Viết thành câu: what the student typed per right option. */
  typed: Record<string, string>;
  /** Chia đoạn: walk key → body paragraph (1-based); 0 or missing = not placed. */
  paras: Record<string, number>;
  paraN: number;
}
export const EMPTY_CHOOSE: ChooseState = { picks: [], mainSel: [], mainChecked: false, typed: {}, paras: {}, paraN: 2 };
export const MAX_PARAS = 4;

const answered = (q: T1Q, picks: Set<string>) => q.opts.some((o) => o.ok && picks.has(o.id));
/** A question group is finished once every right option in it is picked. */
export const qDone = (q: T1Q, picks: Set<string>) => q.opts.filter((o) => o.ok).every((o) => picks.has(o.id));

export interface Chip { name: string; color: string }
export interface Finding { id: string; text: string; who: Chip[]; en: string }
export interface Section { key: string; title: string; colors: string[]; rows: Finding[] }

/** Everything the screens need from the picks. */
export function deriveChoose(pr: T1Prompt, set: ResolvedChoose, st: ChooseState) {
  const picks = new Set(st.picks);
  const unit = (k: string) => set.units.find((u) => u.key === k);
  const group = (k: string) => set.main?.groups.find((g) => g.key === k);
  const chip = (ref: string): Chip => {
    if (ref.includes('.')) { const [pid, id] = ref.split('.'); const it = pr.parts.find((p) => p.id === pid)?.items.find((x) => x.id === id); return { name: it?.name || id, color: it?.color || '#A3A3A3' }; }
    const u = unit(ref); return { name: u?.name || ref, color: u?.color || '#A3A3A3' };
  };
  const ovDone = set.overview.every((q) => answered(q, picks));
  const hasMain = !!set.main;
  const mainRight = !set.main || (set.main.correct.length === st.mainSel.length && set.main.correct.every((k) => st.mainSel.includes(k)));
  const mainOk = !set.main || (st.mainChecked && mainRight);
  const walkKeys = set.main ? [...set.main.correct, ...set.main.groups.map((g) => g.key)] : Object.keys(set.walk);
  const membersOf = (k: string) => group(k)?.members || [k];
  const walkName = (k: string) => group(k)?.name || unit(k)?.name || k;
  const walkColors = (k: string) => membersOf(k).map((m) => unit(m)?.color || '#A3A3A3').slice(0, 3);
  const walkCells = (k: string) => [...new Set(membersOf(k).flatMap((m) => unit(m)?.cells || []))];
  const itemDone = (k: string) => (set.walk[k] || []).every((q) => answered(q, picks));
  const allDone = ovDone && mainOk && walkKeys.every(itemDone);

  // Findings: the right picks, under where they belong (Tổng quan first, then each item or group in walk order).
  const seen = new Set<string>();
  const rowsOf = (qs: T1Q[], title: string): Finding[] => qs.flatMap((q) => q.opts).filter((o) => o.ok && picks.has(o.id) && !seen.has(o.en) && seen.add(o.en))
    .map((o) => ({ id: o.id, text: o.text, en: o.en, who: o.who.map(chip).filter((c) => c.name !== title) }));
  const tree: Section[] = [
    { key: 'overview', title: 'Tổng quan', colors: ['#2F62C4'], rows: rowsOf(set.overview, '') },
    ...walkKeys.map((k) => ({ key: k, title: walkName(k), colors: walkColors(k), rows: rowsOf(set.walk[k] || [], walkName(k)) })),
  ];

  // Chia đoạn: only the hard rules are checked; a layout that matches one of the set's ways is named.
  const n = Math.max(1, Math.min(MAX_PARAS, st.paraN || 2));
  const posOf = (k: string) => { const v = st.paras[k] || 0; return v >= 1 && v <= n ? v : 0; };
  const inPara = (i: number) => walkKeys.filter((k) => posOf(k) === i);
  const paraNums = Array.from({ length: n }, (_, i) => i + 1);
  const allPlaced = walkKeys.every((k) => posOf(k) > 0);
  const errOf = (i: number) => {
    const ks = inPara(i);
    if (!ks.length) return allPlaced ? 'Đoạn này đang trống: mỗi đoạn thân bài cần ít nhất một mục.' : '';
    if (set.chartOf && set.chartName) {
      const kinds = [...new Set(ks.map((k) => set.chartOf![k]).filter(Boolean))];
      if (kinds.length > 1) return 'Đoạn này có cả ' + kinds.map((x) => set.chartName![x]).join(' và ') + ': mỗi đoạn chỉ nói về một biểu đồ.';
    }
    return '';
  };
  const planOk = allPlaced && n >= 2 && paraNums.every((i) => !errOf(i));
  const same = (x: string[], y: string[]) => x.length === y.length && x.every((v) => y.includes(v));
  let match: T1Way | null = null, swapped = false;
  if (n === 2) for (const w of set.ways) {
    if (same(w.d1, inPara(1)) && same(w.d2, inPara(2))) { match = w; break; }
    if (same(w.d1, inPara(2)) && same(w.d2, inPara(1))) { match = w; swapped = true; break; }
  }
  const alt = planOk ? set.ways.find((w) => w !== match) || null : null;
  const verdict = !planOk ? '' : match
    ? 'Đoạn 1 ' + (swapped ? match.s2 : match.s1) + '; Đoạn 2 ' + (swapped ? match.s1 : match.s2) + '.'
    : 'Mỗi đoạn có một ý riêng. Trước khi viết, thử nói ý của từng đoạn bằng một câu.' + (n > 2 ? ' Với ' + n + ' đoạn thân bài, mỗi đoạn sẽ khá ngắn; đề này thường đủ ý cho hai đoạn.' : '');

  /** What ③ Viết bài writes from: the overview findings, then each paragraph's findings in walk order. */
  const outline = {
    overview: tree[0].rows.map((r) => r.id),
    bodies: paraNums.filter((i) => inPara(i).length).map((i, k) => ({ key: 'b' + (k + 1), opts: inPara(i).flatMap((wk) => tree.find((t) => t.key === wk)?.rows.map((r) => r.id) || []) })),
  };

  return {
    picks, chip, unit, ovDone, hasMain, mainRight, mainOk, walkKeys, membersOf, walkName, walkColors, walkCells, itemDone, allDone, tree,
    n, posOf, inPara, paraNums, allPlaced, errOf, planOk, match, swapped, alt, verdict, outline,
  };
}
export type Derived = ReturnType<typeof deriveChoose>;

/** Viết thành câu: one tile per word, the first letter until the word is typed right (as in Chép mẫu). */
const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9%.$,–'-]/g, '').replace(/[.,]$/, '');
export function tilesOf(o: T1Opt, typed: string) {
  const words = o.en.split(/\s+/).filter(Boolean), got = typed.split(/\s+/).filter(Boolean);
  const tiles = words.map((w, i) => {
    const good = !!got[i] && norm(got[i]) === norm(w), bad = !!got[i] && !good && i < got.length - 1;
    return { t: good ? w : w[0] + '·'.repeat(Math.max(0, Math.min(w.length - 1, 8))), state: good ? 'good' : bad ? 'bad' : 'todo' } as const;
  });
  return { tiles, done: words.length > 0 && words.every((w, i) => !!got[i] && norm(got[i]) === norm(w)) };
}
