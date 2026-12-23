/**
 * Where each comment's words stand in the essay while the student types in it. A comment holds the exact words it is about; once those words
 * (or the paragraphs around them) change, looking the old words up finds nothing and the comment loses its place. So the place moves with every
 * change instead: each one is a single splice (what was typed, pasted or deleted), and the words around it shift along.
 */
export interface Anchor { id: string; quote: string }
/** By comment key. Null: the comment's words were taken out. A sentence a comment added has its own place, under `addedKey`. */
export type Anchors = Record<string, Anchor | null>;
export type Texts = Record<string, string>;
export const addedKey = (key: string) => key + '+';

const letter = (c: string | undefined) => !!c && /[\p{L}\p{N}'’-]/u.test(c);
const isBody = (id: string) => /^body\d+$/.test(id);
const bodiesOf = (t: Texts) => Object.keys(t).filter(isBody).sort((a, b) => +a.slice(4) - +b.slice(4));

/** Where a stretch of text ends up after the one change between `before` and `after`; null when it is gone. `follow`: words that replace the whole stretch take its place (a fix put in), instead of ending it (the student cleared it). */
export function moveSpan(before: string, after: string, from: number, to: number, follow = false): [number, number] | null {
  let p = 0;
  const max = Math.min(before.length, after.length);
  while (p < max && before[p] === after[p]) p++;
  let s = 0;
  while (s < max - p && before[before.length - 1 - s] === after[after.length - 1 - s]) s++;
  const end = before.length - s, newEnd = after.length - s, by = after.length - before.length;
  if (to <= p) return [from, to];
  if (from >= end) return [from + by, to + by];
  if (p <= from && end >= to) return follow && newEnd > p ? [p, newEnd] : null;
  // The change is inside, or runs over one of the two ends: what is left of the words stays marked, with what was typed inside them.
  const a = p < from ? newEnd : from, b = end > to ? p : to + by;
  return b > a ? [a, b] : null;
}

/** Without the spaces and line breaks at its ends; of words now standing in two paragraphs, the longer part. */
function tidy(text: string, from: number, to: number): [number, number] | null {
  let best: [number, number] | null = null, at = from;
  for (const part of text.slice(from, to).split('\n')) {
    const a = at + (part.length - part.trimStart().length), b = a + part.trim().length;
    if (b > a && (!best || b - a > best[1] - best[0])) best = [a, b];
    at += part.length + 1;
  }
  return best;
}

/** Every place after the essay changed from `before` to `after`. The bodies are one text (a new line makes a new paragraph), so a place can move to another paragraph. */
export function moveAnchors(anchors: Anchors, before: Texts, after: Texts, follow = false): Anchors {
  const oldIds = bodiesOf(before), newIds = bodiesOf(after);
  const oldBody = oldIds.map((id) => before[id]).join('\n'), newBody = newIds.map((id) => after[id]).join('\n');
  const start = (ids: string[], t: Texts, id: string) => ids.slice(0, ids.indexOf(id)).reduce((n, x) => n + t[x].length + 1, 0);
  const out: Anchors = {};
  for (const [key, a] of Object.entries(anchors)) {
    out[key] = a;
    if (!a) continue;
    const body = isBody(a.id), was = body ? oldBody : before[a.id] ?? '', now = body ? newBody : after[a.id] ?? '';
    if (was === now && (!body || after[a.id] === before[a.id])) continue;
    const inside = (before[a.id] ?? '').indexOf(a.quote);
    if (inside < 0) continue;
    const from = (body ? start(oldIds, before, a.id) : 0) + inside;
    const moved = moveSpan(was, now, from, from + a.quote.length, follow);
    let at = moved && tidy(now, moved[0], moved[1]);
    // Several places changed at once (a writing tool that puts the whole paragraph back): words still there to the letter are the place.
    if (!at || now.slice(at[0], at[1]) !== a.quote) { const same = now.indexOf(a.quote); if (same >= 0) at = [same, same + a.quote.length]; }
    if (!at) { out[key] = null; continue; }
    // Letters typed right at the edge of the marked words belong to them (lead → leads), when the marks began or ended with a whole word.
    if (!(letter(was[from + a.quote.length - 1]) && letter(was[from + a.quote.length]))) while (letter(now[at[1] - 1]) && letter(now[at[1]])) at[1]++;
    if (!(letter(was[from - 1]) && letter(was[from]))) while (letter(now[at[0]]) && letter(now[at[0] - 1])) at[0]--;
    let id = a.id;
    if (body) id = newIds.find((x) => at[0] >= start(newIds, after, x) && at[1] <= start(newIds, after, x) + after[x].length) ?? a.id;
    out[key] = { id, quote: now.slice(at[0], at[1]) };
  }
  return out;
}

/** Where a comment's words stand when no place was kept for it (essays from before places were kept): its own paragraph, another one that has them (the paragraphs were renumbered), or the fix that took their place. */
export function anchorIn(texts: Texts, id: string, quote: string, fixes: { quote: string; edit: string }[] = []): Anchor {
  const find = (q: string) => (texts[id]?.includes(q) ? id : Object.keys(texts).find((x) => texts[x].includes(q)));
  const own = find(quote);
  if (own) return { id: own, quote };
  for (const f of fixes) if (f.edit && (f.quote.includes(quote) || quote.includes(f.quote))) { const at = find(f.edit); if (at) return { id: at, quote: f.edit }; }
  return { id, quote };
}

/** A small touch by hand (a typo, a word or two): the comment about the sentence still stands. More than that and the student rewrote it. */
export function smallTouch(was: string, now: string): boolean {
  const split = (t: string) => t.toLowerCase().match(/[\p{L}\p{N}'’-]+/gu) || [];
  const a = split(was), left = [...split(now)];
  let gone = 0;
  for (const w of a) { const i = left.indexOf(w); if (i >= 0) left.splice(i, 1); else gone++; }
  return gone + left.length <= Math.min(4, Math.max(2, a.length / 2));
}
