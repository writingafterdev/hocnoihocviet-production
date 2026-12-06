/**
 * The words in an essay question that decide what it really asks: limits (all, only, mostly, regularly), comparisons
 * (more… than, outweigh, rather than) and what kind of action it is (entitled to, compulsory). Missing one means the
 * whole essay argues a slightly different question, so they are marked in the question box. A phrase a prompt's own
 * notes point at ('Chữ "all fathers": …' in its reqs) is marked whole.
 */
export interface KeyTerm { from: number; to: number }

const GENERAL: RegExp[] = [
  /\bentitled to\b/gi,
  /\b(compulsory|mandatory)\b/gi,
  /\b(all|every|everyone|everybody)\b/gi,
  /(?<!not )\b(the only|only)\b/gi,
  /\b(the best|the most important|most important|the main)\b/gi,
  /\b(mostly|mainly|largely|primarily)\b/gi,
  /\b(always|never)\b/gi,
  /\b(more|less|better|worse)\b(?:\s+[\w-]+){0,3}?\s+than\b/gi,
  /\boutweighs?\b/gi,
  /\b(rather than|instead of)\b/gi,
  /\b(regularly|too much|too many)\b/gi,
];

export function keyTerms(text: string, reqs: string[] = []): KeyTerm[] {
  const found: KeyTerm[] = [];
  const add = (from: number, to: number) => {
    if (!found.some((t) => from < t.to && t.from < to)) found.push({ from, to });
  };
  const lower = text.toLowerCase();
  // The phrases the prompt's own notes point at first: 'Chữ "the best way": …'.
  for (const r of reqs) {
    const m = /^Chữ "([^"]+)":/.exec(r.trim());
    if (!m) continue;
    const at = lower.indexOf(m[1].toLowerCase());
    if (at >= 0) add(at, at + m[1].length);
  }
  for (const re of GENERAL) {
    re.lastIndex = 0;
    for (let m = re.exec(text); m; m = re.exec(text)) add(m.index, m.index + m[0].length);
  }
  return found.sort((a, b) => a.from - b.from);
}
