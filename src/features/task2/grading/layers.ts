import { doubles, repeatedIn, sameSentence, sentencesOf } from '@/core/essay/repeats';

/**
 * Chấm theo 5 tầng (Pro): the overall grading gives only the band and the overall comment; "Sửa bài cùng mình" then goes through five layers,
 * one after another. Layers 1–3 are Task Response, layer 4 is Coherence, layer 5 is vocabulary and grammar. A layer is done when the grading finds
 * nothing left in it; the next one is then asked for at once. Finishing a layer never changes a band: the bands only come from scoring the essay again.
 */
export interface Layer {
  n: number;
  /** The criterion tab the layer lives in ('lg' = Lexical Resource and Grammar). */
  tab: 'tr' | 'cc' | 'lg';
  title: string;
  /** What the layer looks at, in one plain line. */
  about: string;
  /** The line of the band descriptor that ticks once the layer is done. */
  ticks: string;
  /** The short congratulation when it is done. */
  praise: string;
  /** What to carry to the next essay. */
  keep: string;
}

export const LAYERS: Layer[] = [
  {
    n: 1, tab: 'tr', title: 'Trả lời đúng đề', about: 'Bài đang trả lời đúng câu hỏi của đề, đủ mọi vế và mọi chữ giới hạn.',
    ticks: 'Trả lời đủ mọi phần của đề', praise: 'Bài của bạn trả lời đúng câu hỏi của đề rồi nè, đủ mọi vế luôn!',
    keep: 'Trước khi viết, gạch chân chữ giới hạn của đề (all, only, always, more than…) rồi đảm bảo lập trường nói đúng chữ đó.',
  },
  {
    n: 2, tab: 'tr', title: 'Lỗ hổng lập luận', about: 'Lý do của bạn có chứng minh được ý không, và người đọc có thể hỏi lại điều gì.',
    ticks: 'Lý do nào cũng hợp lý', praise: 'Lý do nào của bạn cũng hợp lý, người đọc không còn gì để hỏi lại nữa!',
    keep: 'Viết xong mỗi lý do, tự hỏi: "Điều này có đúng cả với bên kia không?" và "Có trường hợp nào ngược lại không?". Tránh all, always, never, everyone.',
  },
  {
    n: 3, tab: 'tr', title: 'Phát triển ý', about: 'Mỗi ý được giải thích tới nơi, có ví dụ cụ thể và có kết quả rõ ràng.',
    ticks: 'Ý được phát triển đầy đủ', praise: 'Mình đọc lại không còn ý nào phải sửa nữa, phần ý xong rồi nè!',
    keep: 'Mỗi ý đi đủ ba bước: nói ý, giải thích vì sao, và cho ví dụ hoặc kết quả cụ thể.',
  },
  {
    n: 4, tab: 'cc', title: 'Mạch lạc', about: 'Các ý xếp đúng thứ tự, câu sau nối được câu trước, và các đoạn ăn khớp với nhau.',
    ticks: 'Sắp ý hợp lý, nối ý tốt', praise: 'Bài của bạn đọc liền mạch từ câu này sang câu khác rồi!',
    keep: 'Mỗi câu phải nói tiếp được câu trước: dùng đúng từ nối, và khi viết this, such, these thì phải rõ đang nói cái gì.',
  },
  {
    n: 5, tab: 'lg', title: 'Từ vựng và ngữ pháp', about: 'Sửa các lỗi thật, rồi đổi nhiều nhất hai chỗ dùng từ còn chung chung.',
    ticks: 'Đã sửa các lỗi từ vựng và ngữ pháp', praise: 'Từ vựng và ngữ pháp đã được dọn sạch lỗi rồi nha!',
    keep: 'Sau khi viết xong, đọc lại một lượt chỉ để bắt mạo từ, số ít số nhiều, thì của động từ; và thay một từ chung chung bằng từ chính xác hơn.',
  },
];

export const LAYER_COUNT = LAYERS.length;
export const layerOf = (n: number) => LAYERS.find((l) => l.n === n);
/** The criteria a layer works on. */
export const LAYER_CRITS: Record<number, ('tr' | 'cc' | 'lr' | 'gra')[]> = { 1: ['tr'], 2: ['tr'], 3: ['tr'], 4: ['cc'], 5: ['lr', 'gra'] };
/** Where to go on after the last layer while a band is below the target: the first layer that can still raise one (0 = every criterion is there). */
export const nextLayerFor = (s: { tr: number; cc: number; lr: number; gra: number }, target: number) => (s.tr < target ? 2 : s.cc < target ? 4 : s.lr < target || s.gra < target ? 5 : 0);
/**
 * After "Viết lại": is the layer finished without another call? Every comment was passed by "Kiểm tra", so it is: reading it again only turned up new
 * remarks each time (23/12/2026). Text the student changed outside the comments was never checked: that gets a second reading, once.
 */
export function layerClosed(o: { layer: number; comments: number; fixed: { before: string; after: string }[]; changed: { before: string; after: string }[]; reread?: number[] }): boolean {
  if (!o.comments || o.fixed.length < o.comments) return false;
  if (o.reread?.includes(o.layer)) return true;
  const own = o.changed.some((c) => c.after && !o.fixed.some((f) => f.after && (f.after.includes(c.after) || c.after.includes(f.after))));
  return !own;
}
/**
 * A lower score has to point at what got worse. The quoted words count only when they are in one of the two versions and not in the other: words that
 * stand in both were already there when the higher score was given, so they can't be the reason.
 */
export function madeWorse(quote: string, before: string, now: string): boolean {
  const n = (t: string) => t.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();
  const q = n(quote).replace(/^["'.… ]+|["'… ]+$/g, '');
  return q.length >= 3 && n(before).includes(q) !== n(now).includes(q);
}
/** Does a comment stay inside what this round is about: a weak place the scoring listed, or a sentence the student has just changed? */
export function inScope(it: { quote?: string; sectionId?: string }, listed: { sectionId: string; quote: string }[], changed: { after: string }[]): boolean {
  const q = (it.quote || '').trim();
  if (!q) return false;
  const meet = (a: string, b: string) => !!a && !!b && (a.includes(b) || b.includes(a));
  return listed.some((x) => x.sectionId === it.sectionId && meet(q, x.quote.trim())) || changed.some((c) => meet(q, c.after.trim()));
}
/** The tab a layer belongs to. */
export const tabOfLayer = (n: number) => layerOf(n)?.tab || 'tr';

/** A fix that lost the subject of its words gets it back: "it affect badly to" → "badly affects" left a sentence with no subject (23/12/2026). */
function keepSubject(quote: string, fix: string): string {
  const [first, ...rest] = quote.split(/\s+/), start = (fix.split(/\s+/)[0] || '').toLowerCase();
  if (!/^(it|they|he|she|we|i|you)$/i.test(first) || new RegExp('\\b' + first + '\\b', 'i').test(fix)) return fix;
  const at = rest.findIndex((w) => w.toLowerCase().slice(0, 4) === start.slice(0, 4));
  if (start.length < 4 || at < 0) return fix;
  // The object moved to the front is the new subject: "We can see fast food advertisements" → "Fast food advertisements appear" became "We Fast food…" (23/12/2026).
  const tail = rest.slice(at);
  if (/^[A-Z]/.test(fix) || (tail.length > 1 && fix.toLowerCase().startsWith(tail.join(' ').toLowerCase()))) return fix;
  return first + ' ' + fix;
}

/**
 * The notes of layer 5 the student reads afterwards: one per place, and only on words the student wrote. Vocabulary and grammar are read apart, so
 * both often named the same words ("discuss about" twice), and a later pass also spoke of slips the system itself had made. `kept` = notes of earlier rounds.
 */
export function notesOnOwnText<T extends { before?: string }>(kept: T[], notes: T[], drafts: Record<string, string>): T[] {
  const text = Object.values(drafts).join('\n');
  const taken: [number, number][] = [];
  return notes.filter((n) => {
    // Nothing to show: the words were already changed by another fix.
    if (!n.before) return false;
    if (kept.includes(n)) return true;
    const at = text.indexOf(n.before), end = at + n.before.length;
    if (at < 0 || taken.some(([a, b]) => at < b && a < end)) return false;
    taken.push([at, end]);
    return true;
  });
}

/**
 * Layer 5 is fixed by the system, not by the student: every vocabulary and grammar comment brings its own replacement for the quoted words, and
 * it goes into the essay at once. Returns the new drafts and the places changed (before and after), which the next grading is told about.
 * A comment whose words are no longer there (an earlier fix in the same sentence changed them) is left for the next round.
 */
export function applyLayerFixes(drafts: Record<string, string>, groups: { id: string; items: { sectionId?: string; quote?: string; fix?: string; add?: boolean }[] }[]): { drafts: Record<string, string>; fixed: { before: string; after: string }[] } {
  const out = { ...drafts };
  const fixed: { before: string; after: string }[] = [];
  for (const g of groups) {
    if (g.id !== 'lr' && g.id !== 'gra') continue;
    for (const it of g.items) {
      const sec = it.sectionId, quote = it.quote;
      let fix = keepSubject(quote || '', (it.fix || '').trim());
      if (!sec || !quote || !fix || it.add || out[sec] === undefined) continue;
      const at = out[sec].indexOf(quote);
      // The full stop already stands after the quoted words.
      if (/[.!?]$/.test(fix) && /^[.!?]/.test(out[sec].slice(at + quote.length))) fix = fix.slice(0, -1);
      if (at < 0 || fix === quote) continue;
      if (doubles(out[sec].slice(0, at), fix, out[sec].slice(at + quote.length), quote)) continue;
      // Never put in a sentence the essay already has.
      if (repeatedIn(fix, Object.values({ ...out, [sec]: out[sec].slice(0, at) + '\n' + out[sec].slice(at + quote.length) }).join('\n'))) continue;
      out[sec] = out[sec].slice(0, at) + fix + out[sec].slice(at + quote.length);
      fixed.push({ before: quote.slice(0, 300), after: fix.slice(0, 300) });
    }
  }
  return { drafts: out, fixed };
}

/**
 * Which vocabulary and grammar comments go into the essay. Real mistakes (a known error type) always do. The rest lifts the band (a repeated word
 * said another way, a plain phrase, a new sentence shape): the system writes these, so they cost the student nothing, but only in the first round,
 * at most six words and three sentences. In a sentence "Kiểm tra" already passed only a repeated word is changed. With two word changes at most,
 * essays stopped at band 7 (22/12/2026). What the scoring itself listed (`named`) is always changed, and from the second time through (`again`) passed
 * sentences may be lifted too: by then nearly every sentence has passed, and "very unhealthy food" was named four times with nobody changing it (23/12/2026).
 */
export function keepInLayer5<T extends { kind?: string; quote?: string }>(crit: 'lr' | 'gra', items: T[], passed: string[], later: boolean, named: string[] = [], again = false): T[] {
  const taste = (it: T) => !it.kind || it.kind === 'lr-lap-tu' || it.kind === 'lr-chung-chung';
  const inPassed = (it: T) => !!it.quote && passed.some((p) => p.trim().length > 8 && (p.includes(it.quote!) || it.quote!.includes(p.trim())));
  const isNamed = (it: T) => !!it.quote && named.some((q) => q.includes(it.quote!) || it.quote!.includes(q));
  const most = crit === 'lr' ? 6 : 3;
  let lifts = 0;
  return items.filter((it) => !taste(it) || isNamed(it) || (!later && (again || it.kind === 'lr-lap-tu' || !inPassed(it)) && ++lifts <= most));
}

/**
 * Does a comment stand on a sentence "Kiểm tra" already passed? The sentence counts as the same one when the system has only corrected a word or two in it since.
 * Without that, a passed sentence was asked "vì sao" again after its grammar was fixed (23/12/2026).
 */
export function onPassed(quote: string, passed: string, text: string): boolean {
  const a = passed.trim(), q = quote.trim();
  if (a.length <= 8 || !q || !(text.includes(a) || sentencesOf(text).some((s) => sameSentence(s, a)))) return false;
  return a.includes(q) || q.includes(a) || sentencesOf(q).some((s) => sameSentence(s, a));
}

type Passed = { layer: number; before: string; after: string; pass?: number; again?: boolean };
const sameWork = (n: number, layer: number) => layer === n || (n <= 3 && layer <= 3);
/**
 * Is a place the scoring listed closed for layer `n`, because its sentence passed "Kiểm tra"? About the ideas a passed sentence opens once more, when a later scoring
 * finds something in it: the student's new words had another weakness, the score card said so three times and there was nowhere to fix it (23/12/2026).
 * After that second fix it is closed for good. How it connects (layer 4) is asked once.
 */
export function closedFor(n: number, x: { sectionId: string; quote: string }, settled: Passed[], pass: number, text: string): boolean {
  if (n > 4) return false;
  return settled.some((f) => sameWork(n, f.layer) && onPassed(x.quote, f.after, text) && (n === 4 || (f.pass || 1) >= pass || !!f.again));
}
/** Was the sentence a fix replaced one that had already passed for the ideas? */
export const passedBefore = (before: string, settled: Passed[]): boolean =>
  before.trim().length > 8 && settled.some((o) => o.layer <= 3 && o.after.trim().length > 8 && (before.includes(o.after.trim()) || o.after.includes(before.trim()) || sentencesOf(before).some((s) => sameSentence(s, o.after.trim()))));

/**
 * The list of weak places, carried on through the layers: what the newest scoring found, then older entries whose words are still in the essay.
 * Each reading misses a few, and dropping the old list lost "They also can get" between the first scoring and the grammar layer (23/12/2026).
 */
export function openProblems<T extends { kind: string; sectionId: string; quote: string }>(now: T[] | undefined, before: T[] | undefined, drafts: Record<string, string>): T[] {
  const out: T[] = [];
  for (const x of [...(now || []), ...(before || [])]) {
    if (!(drafts[x.sectionId] || '').includes(x.quote)) continue;
    if (out.some((o) => o.sectionId === x.sectionId && o.kind.split('-')[0] === x.kind.split('-')[0] && (o.quote.includes(x.quote) || x.quote.includes(o.quote)))) continue;
    out.push(x);
  }
  return out.slice(0, 50);
}

/** Only says which layer and which call the place goes to; the AI is told the card's own words, not the name of the type. */
const GAP_KIND: Record<string, string> = { tr: 'tr-y-chua-phat-trien', cc: 'cc-nhay-coc', lr: 'lr-chung-chung', gra: 'gra-trat-tu' };
/**
 * The places the score card names when it says what holds a criterion back (its "gap" and "next" quote the essay). The student reads them as the thing to fix,
 * so the layers have to open them: an essay went round once more with every comment passed and stayed at 6.5 because they didn't (23/12/2026).
 * A place the list already has gets the card's words added to its note; quotes that are not in the essay (suggested wording) and single words are left out.
 */
interface Place { kind: string; sectionId: string; quote: string; note: string; gap?: boolean; /** Its sentence passed already: it stays as it is, only a new sentence after it may be asked for. */ after?: boolean }
export function placesOfGaps(listed: Place[], criteria: Record<string, { gap?: string; next?: string }> | undefined, below: string[], drafts: Record<string, string>): Place[] {
  const out: Place[] = [...listed];
  for (const c of below) {
    const said = [criteria?.[c]?.gap, criteria?.[c]?.next].filter(Boolean).join(' ').trim();
    for (const m of said.matchAll(/[“"]([^”"]+)[”"]/g)) {
      const quote = m[1].trim().replace(/[.,;:…]+$/, '');
      if (quote.split(/\s+/).length < 2) continue;
      const sectionId = Object.keys(drafts).find((id) => drafts[id].includes(quote));
      if (!sectionId) continue;
      const at = out.findIndex((o) => o.sectionId === sectionId && o.kind.startsWith(c + '-') && (o.quote.includes(quote) || quote.includes(o.quote)));
      if (at < 0) out.push({ kind: GAP_KIND[c], sectionId, quote, note: said, gap: true });
      else if (!out[at].gap) out[at] = { ...out[at], note: out[at].note + '. ' + said, gap: true };
    }
  }
  return out;
}

/**
 * A comment (or a listed weak place) that asks "vì sao" of a sentence that already gives its reason: one explanation is enough. The prompt says so too,
 * but the grader still asked why tired people choose sugar right after "Because they lack energy" (23/12/2026), so it is dropped here.
 * A sentence whose next one is its example counts as supported too ("They also find it difficult to concentrate. For example, a student…").
 */
export function asksWhyAgain(x: { kind?: string; quote?: string }, said: string, text: string): boolean {
  if (!x.quote || (x.kind !== 'tr-y-chua-phat-trien' && x.kind !== 'cc-nhay-coc') || !/vì sao|giải thích|nhảy|bước/i.test(said)) return false;
  // A listed place whose quoted words are the reason itself ("because they are very high" for why prices would fall): the grader has read the reason and says it doesn't hold.
  if (/^(because|since|as|due to)\b/i.test(x.quote.trim())) return false;
  // The same said in the comment: "Lý do chưa nói vì sao giá giảm".
  if (/lý do/i.test(said) && !/(thiếu|chưa (có|nêu|đưa|cho)|không có)( ra)? lý do/i.test(said)) return false;
  const all = sentencesOf(text), at = all.findIndex((s) => s.includes(x.quote!.trim()) || x.quote!.includes(s.trim()));
  if (at < 0) return false;
  return /\b(because|since|due to|which means|so that)\b|, so /i.test(all[at]) || /^(this|that) is because\b|\bfor (example|instance)\b/i.test((all[at + 1] || '').trim());
}

/**
 * Opening every sentence with a linking word is one habit of the paragraph: it gets one comment per paragraph. Four comments that all said "drop the linking
 * word" (23/12/2026) read as the same small remark again and again.
 */
export function oncePerParagraph<T extends { kind?: string; sectionId?: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((x) => {
    if (x.kind !== 'cc-lam-dung-tu-noi') return true;
    const k = x.sectionId || '';
    return seen.has(k) ? false : (seen.add(k), true);
  });
}

/** The comments fixed in this round after those of the layer's earlier rounds; the same comment is never kept twice. */
export function mergeNotes<T extends { label: string; text: string }>(kept: T[] | undefined, now: T[]): T[] {
  const old = kept || [];
  return [...old, ...now.filter((n) => !old.some((o) => o.label === n.label && o.text === n.text))];
}

/** The sentences the AI adds to reach the minimum length: each goes right after the sentence it names (the end of the section when that sentence is gone). */
export function applyLengthen(drafts: Record<string, string>, adds: { section: string; after: string; text: string }[]): { drafts: Record<string, string>; fixed: { before: string; after: string }[] } {
  const out = { ...drafts };
  const fixed: { before: string; after: string }[] = [];
  for (const a of adds) {
    const t = a.text.trim();
    if (out[a.section] === undefined || !t || repeatedIn(t, Object.values(out).join('\n'))) continue;
    const cur = out[a.section];
    const at = a.after ? cur.indexOf(a.after.trim()) : -1;
    if (at >= 0) { const end = at + a.after.trim().length; out[a.section] = cur.slice(0, end) + ' ' + t + cur.slice(end); }
    else out[a.section] = cur.replace(/\s+$/, '') + ' ' + t;
    fixed.push({ before: '', after: t.slice(0, 300) });
  }
  return { drafts: out, fixed };
}

/** Body sentences that tell a story from the student's own life ("my cousin…", "in my class…", "I once…"): a preference to flag, never a mistake. At most two. */
export function personalExamples(drafts: Record<string, string>): string[] {
  const own = /\b(my|our)\s+(?:(?:younger|older|little|big|best|close|old)\s+)?(cousin|cousins|friend|friends|brother|sister|mother|mom|father|dad|parents|uncle|aunt|grandmother|grandfather|grandparents|classmate|classmates|teacher|neighbou?rs?|colleagues?|boss|son|daughter|husband|wife|family|class|school|city|town|village|hometown|company|office)\b|\bI\s+(once|have|had|saw|met|know|remember|went|used to)\b|\bin my (own )?experience\b/i;
  const out: string[] = [];
  for (const [id, text] of Object.entries(drafts)) {
    if (!id.startsWith('body') || !text) continue;
    for (const sent of text.match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g) || []) {
      const t = sent.trim();
      if (t && own.test(t)) out.push(t.length > 140 ? t.slice(0, 137) + '…' : t);
    }
  }
  return out.slice(0, 2);
}
