/**
 * Chấm theo 5 tầng (Pro): the overall grading gives only the band and the overall comment; "Sửa bài cùng mình" then goes through five layers,
 * one after another. Layers 1–3 are Task Response (all three done = TR 8), layer 4 is Coherence (done = CC 8), layer 5 is vocabulary and grammar
 * (done = LR 8 and GRA 8). A layer is done when the grading finds nothing left in it; the next one is then asked for at once.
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
    n: 2, tab: 'tr', title: 'Lỗ hổng lập luận', about: 'Lý do của bạn có đỡ được ý không, và người đọc có thể hỏi ngược lại chỗ nào.',
    ticks: 'Lập luận không có chỗ hở', praise: 'Lập luận của bạn đã đứng vững, không còn chỗ nào để bị hỏi ngược nữa!',
    keep: 'Viết xong mỗi lý do, tự hỏi: "Điều này có đúng cả với bên kia không?" và "Có trường hợp nào ngược lại không?". Tránh all, always, never, everyone.',
  },
  {
    n: 3, tab: 'tr', title: 'Phát triển ý', about: 'Mỗi ý được giải thích tới nơi, có ví dụ cụ thể và có kết quả rõ ràng.',
    ticks: 'Ý được phát triển đầy đủ', praise: 'Ý nào của bạn cũng được phát triển tới nơi tới chốn rồi. Task Response của bạn đã đạt band 8!',
    keep: 'Mỗi ý đi đủ ba bước: nói ý, giải thích vì sao, và cho ví dụ hoặc kết quả cụ thể.',
  },
  {
    n: 4, tab: 'cc', title: 'Mạch lạc', about: 'Thứ tự ý trong đoạn, từ nối và từ trỏ lại (this, such), và cách các đoạn nối với nhau.',
    ticks: 'Sắp ý hợp lý, nối ý tốt', praise: 'Bài của bạn đọc liền mạch từ câu này sang câu khác rồi. Coherence của bạn đã đạt band 8!',
    keep: 'Mỗi câu phải nói tiếp được câu trước: dùng từ nối đúng quan hệ và từ trỏ lại như this, such, these để người đọc không phải đoán.',
  },
  {
    n: 5, tab: 'lg', title: 'Từ vựng và ngữ pháp', about: 'Sửa lỗi thật trước, rồi nâng một vài chỗ dùng từ và cấu trúc câu.',
    ticks: 'Từ vựng linh hoạt, câu hầu như không lỗi', praise: 'Từ vựng và ngữ pháp của bạn đã đạt band 8 rồi, quá đỉnh luôn!',
    keep: 'Sau khi viết xong, đọc lại một lượt chỉ để bắt mạo từ, số ít số nhiều, thì của động từ; và thay một từ chung chung bằng từ chính xác hơn.',
  },
];

export const LAYER_COUNT = LAYERS.length;
export const layerOf = (n: number) => LAYERS.find((l) => l.n === n);
/** The criteria a layer decides: finishing it raises these to the target. */
export const LAYER_CRITS: Record<number, ('tr' | 'cc' | 'lr' | 'gra')[]> = { 1: [], 2: [], 3: ['tr'], 4: ['cc'], 5: ['lr', 'gra'] };
/** The tab a layer belongs to. */
export const tabOfLayer = (n: number) => layerOf(n)?.tab || 'tr';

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
      const sec = it.sectionId, quote = it.quote, fix = (it.fix || '').trim();
      if (!sec || !quote || !fix || it.add || out[sec] === undefined) continue;
      const at = out[sec].indexOf(quote);
      if (at < 0 || fix === quote) continue;
      out[sec] = out[sec].slice(0, at) + fix + out[sec].slice(at + quote.length);
      fixed.push({ before: quote.slice(0, 300), after: fix.slice(0, 300) });
    }
  }
  return { drafts: out, fixed };
}

/** The sentences the AI adds to reach the minimum length: each goes right after the sentence it names (the end of the section when that sentence is gone). */
export function applyLengthen(drafts: Record<string, string>, adds: { section: string; after: string; text: string }[]): { drafts: Record<string, string>; fixed: { before: string; after: string }[] } {
  const out = { ...drafts };
  const fixed: { before: string; after: string }[] = [];
  for (const a of adds) {
    const t = a.text.trim();
    if (out[a.section] === undefined || !t) continue;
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
