/** Finds a sentence that stands in the essay twice (word for word, or with only a word or two changed). Plain code, no AI. */

export const sentencesOf = (t: string) => t.split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter(Boolean);
const wordsOf = (t: string): string[] => t.toLowerCase().replace(/[’]/g, "'").match(/[a-z0-9']+/g) || [];

/** The same sentence: at least 6 words, and 85% of the words of both shared. Two sentences on one topic share far less, so an example is never taken for a repeat. */
export function sameSentence(a: string, b: string): boolean {
  const x = new Set(wordsOf(a)), y = new Set(wordsOf(b));
  if (Math.min(x.size, y.size) < 6) return false;
  let hit = 0;
  x.forEach((w) => { if (y.has(w)) hit++; });
  return hit / (x.size + y.size - hit) >= 0.85;
}

/** The first sentence of `text` that already stands in `rest` (or twice in `text` itself); null when every sentence is new. */
export function repeatedIn(text: string, rest: string): string | null {
  const mine = sentencesOf(text), others = sentencesOf(rest);
  for (let i = 0; i < mine.length; i++) {
    if (others.some((o) => sameSentence(mine[i], o)) || mine.slice(0, i).some((o) => sameSentence(mine[i], o))) return mine[i];
  }
  return null;
}

/** Every body sentence that repeats an earlier body sentence. The conclusion may say the introduction again, so only the bodies are read. */
export function repeatsInBodies(sections: { id: string; text: string }[]): { sectionId: string; quote: string; of: string }[] {
  const seen: string[] = [];
  const out: { sectionId: string; quote: string; of: string }[] = [];
  for (const s of sections) {
    if (!/^body/.test(s.id)) continue;
    for (const q of sentencesOf(s.text)) {
      const of = seen.find((x) => sameSentence(x, q));
      if (of) out.push({ sectionId: s.id, quote: q, of });
      else seen.push(q);
    }
  }
  return out;
}

/** Where a comment's words stand in the text. When the same sentence is there twice and the comment says to cut it, the later copy is the one that goes. */
export const quoteAt = (text: string, item: { quote?: string; cut?: boolean }) => (!item.quote ? -1 : item.cut ? text.lastIndexOf(item.quote) : text.indexOf(item.quote));

const SMALL = new Set(['that', 'this', 'with', 'from', 'their', 'them', 'they', 'have', 'more', 'than', 'when', 'which', 'these', 'those', 'also', 'very', 'many', 'some', 'into']);
/**
 * Would these words, put between `before` and `after`, say something twice in one sentence? Seen 22/12/2026: a rewrite of the whole sentence came
 * with only a part of it quoted, and the essay read "Firstly, Firstly, many employees … bring work home in the company and then bring work home".
 * The same goes for a new word beside itself: "work overtime in the company" with "in the company" turned into "at work".
 */
export function doubles(before: string, fix: string, after: string, quote = ''): boolean {
  const left = wordsOf(before.split(/[.!?]\s+/).pop() || ''), right = wordsOf(after.split(/[.!?](?:\s|$)/)[0] || ''), mid = wordsOf(fix);
  if (!mid.length) return false;
  // A fix that ends its sentence has nothing after it in that sentence.
  const next = /[.!?]\s*$/.test(fix) ? [] : right;
  if (left.at(-1) === mid[0] || next[0] === mid.at(-1)) return true;
  const had = new Set(wordsOf(quote)), near = new Set([...left.slice(-3), ...next.slice(0, 3)]);
  if (quote && mid.length <= 6 && mid.some((w) => w.length >= 4 && !had.has(w) && near.has(w) && !SMALL.has(w))) return true;
  // "work overtime in the company" turned into "work overtime at work": the fix says its own word twice, the student's words did not.
  const times = (w: string, list: string[]) => list.filter((x) => x === w).length;
  if (mid.length <= 8 && mid.some((w) => w.length >= 4 && !SMALL.has(w) && times(w, mid) > 1 && times(w, wordsOf(quote)) < 2)) return true;
  const runs = (w: string[]) => w.slice(2).map((_, i) => w.slice(i, i + 3).join(' '));
  const around = new Set([...runs(left), ...runs(next)]);
  return runs(mid).some((r) => around.has(r));
}
