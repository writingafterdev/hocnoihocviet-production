/** What was changed in an essay, put back at its place in the text as it is now: the old words struck through and the new ones after them. Pure. */
import type { NotePath } from '@/core/chain/types';

export interface ChangeNote { label: string; text: string; before?: string; after?: string; why?: string; path?: NotePath }
export interface Change { key: string; /** The words before; '' for a sentence that was added. */ before: string; /** The words standing in the essay now; '' for a sentence that was taken out. */ after: string; notes: ChangeNote[]; /** Where `after` stands, missing for a sentence taken out. */ at?: { section: string; from: number; to: number } }

/**
 * The changes of one tab. A sentence changed again later (the student's rewrite, then polished) shows its first words and its latest ones, and two comments
 * whose sentences ended up in one place are one change. A place typed over since is left out.
 */
export function changesOf(texts: Record<string, string>, notes: Record<number, ChangeNote[]>, layers: number[]): Change[] {
  const order = Object.keys(notes).map(Number).sort((a, b) => a - b);
  const all = order.flatMap((layer) => notes[layer].map((note) => ({ layer, note })));
  const mine = all.map((x, i) => ({ ...x, i })).filter((x) => layers.includes(x.layer));
  const out: Change[] = [], gone: Change[] = [];
  for (const { note, i } of mine) {
    const key = 'c' + i, was = (note.before || '').trim(), now = (note.after || '').trim();
    if (!now) { if (was) gone.push({ key, before: was, after: '', notes: [note] }); continue; }
    // Forward: what the later changes made of it.
    let last = now;
    for (const { note: later } of all.slice(i + 1)) {
      if (!later.before || !later.after) continue;
      if (later.before.includes(last)) last = later.after.trim();
      // A rewrite of two sentences, polished one sentence at a time.
      else if (last.includes(later.before.trim())) last = last.replace(later.before.trim(), () => later.after!.trim());
    }
    const section = Object.keys(texts).find((id) => texts[id].includes(last));
    if (!section) continue;
    // Back: the first words, when this tab changed the same sentence more than once.
    let first = was;
    for (const x of mine.filter((m) => m.i < i).reverse()) if (x.note.before && x.note.after && first.includes(x.note.after)) first = first.replace(x.note.after, () => x.note.before!);
    if (first === last) continue;
    const from = texts[section].indexOf(last), to = from + last.length;
    const same = out.find((c) => c.at!.section === section && c.at!.from < to && from < c.at!.to);
    if (!same) { out.push({ key, before: first, after: last, notes: [note], at: { section, from, to } }); continue; }
    if (first && !same.before.includes(first)) same.before = first.includes(same.before) ? first : (same.before + ' ' + first).trim();
    same.notes.push(note);
    if (to - from > same.at!.to - same.at!.from) { same.at = { section, from, to }; same.after = last; }
  }
  const at = Object.keys(texts);
  return [...out.sort((a, b) => at.indexOf(a.at!.section) - at.indexOf(b.at!.section) || a.at!.from - b.at!.from), ...gone];
}

export interface Piece { kind: 'same' | 'old' | 'new'; text: string }
/**
 * The two wordings as one line of kept, struck and new words. Kept words shorter than three in a row between two changes go with the changes, and a sentence
 * that kept less than half of its words is struck whole: single words left standing between changes can't be read.
 */
export function pieces(before: string, after: string): Piece[] {
  const whole: Piece[] = [...(before ? [{ kind: 'old' as const, text: before }] : []), ...(after ? [{ kind: 'new' as const, text: after }] : [])];
  if (!before || !after) return whole;
  const a = before.split(/\s+/), b = after.split(/\s+/);
  const L = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const runs: { same: string[]; old: string[]; now: string[] }[] = [];
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    const r = { same: [] as string[], old: [] as string[], now: [] as string[] };
    while (i < a.length && j < b.length && a[i] === b[j]) { r.same.push(a[i]); i++; j++; }
    while ((i < a.length || j < b.length) && !(i < a.length && j < b.length && a[i] === b[j])) { if (j >= b.length || (i < a.length && L[i + 1][j] >= L[i][j + 1])) r.old.push(a[i++]); else r.now.push(b[j++]); }
    const prev = runs[runs.length - 1];
    if (prev && r.same.length < 3 && (r.old.length || r.now.length)) { prev.old.push(...r.same, ...r.old); prev.now.push(...r.same, ...r.now); } else runs.push(r);
  }
  if (runs.reduce((n, r) => n + r.same.length, 0) * 2 < Math.max(a.length, b.length)) return whole;
  return runs.flatMap((r) => [{ kind: 'same' as const, text: r.same.join(' ') }, { kind: 'old' as const, text: r.old.join(' ') }, { kind: 'new' as const, text: r.now.join(' ') }]).filter((p) => p.text);
}
