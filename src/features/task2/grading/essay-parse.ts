/**
 * Turns the AI's essay-review replies into the review shown on the Writing Desk. Runs in the browser:
 * the replies are streamed straight through the server (see lib/ai/essay-review.ts).
 */
import { cleanKind, errorType } from '@/lib/error-types';
import type { Chain, ReviewItem } from '@/core/chain/types';
import { CRITERIA } from '@/core/essay/criteria';
import { bandOf, type EssayReview } from '@/features/task2/grading/scoring';

export interface SectionIn { id: string; label: string; text: string }
interface Comment { criterion: string; sectionId: string; quote: string; label?: string; kind?: string; text: string; fix: string; vi?: string; ask?: string[]; how?: string; example?: string; chainId: string; step?: number; add?: boolean }
type Criteria = Record<'tr' | 'cc' | 'lr' | 'gra', { score: number; why: string; gap?: string; next: string; band_quote?: string; next_quote?: string }>;

const norm = (s: string) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').toLowerCase();

/** Finds the quote in the essay (ignoring case, curly quotes and spacing) and returns the exact text there. */
function locate(sections: SectionIn[], prefer: string, quote: string): { id: string; text: string } | null {
  const q = norm(quote.trim().replace(/^["“]|["”]$/g, ''));
  if (!q) return null;
  const order = [...sections.filter((s) => s.id === prefer), ...sections.filter((s) => s.id !== prefer)];
  for (const s of order) {
    // Map positions in the normalised text back to the original.
    const map: number[] = [];
    let flat = '';
    for (let i = 0; i < s.text.length; i++) {
      const ch = s.text[i];
      if (/\s/.test(ch)) { if (flat.endsWith(' ')) continue; flat += ' '; } else flat += norm(ch);
      map.push(i);
    }
    const at = flat.indexOf(q);
    if (at < 0) continue;
    const start = map[at], end = map[at + q.length - 1] + 1;
    return { id: s.id, text: s.text.slice(start, end) };
  }
  return null;
}

/** Each criterion gets a whole band (the overall band can still end in .5). */
const clampBand = (x: number) => Math.max(1, Math.min(9, Math.round(Number(x) || 0)));

/** The "scores" reply: whole bands per criterion, descriptor quotes and why / gap / next per criterion, the summary and the praise. */
export type SkeletonOut = { thesis?: string; bodies?: { sectionId?: string; steps?: unknown[]; weak?: boolean }[]; conclusion?: string };

/** Tự viết: the skeleton from the scores reply, kept only for bodies that exist in the essay. */
export function toSkeleton(sk: SkeletonOut | undefined, sectionIds?: string[]): EssayReview['skeleton'] | undefined {
  if (!sk || typeof sk !== 'object' || !Array.isArray(sk.bodies)) return undefined;
  const txt = (x: unknown, n = 300) => (typeof x === 'string' ? x.trim().slice(0, n) : '');
  const bodies = sk.bodies
    .map((b) => ({ sectionId: txt(b?.sectionId, 40), steps: (Array.isArray(b?.steps) ? b.steps : []).map((x) => txt(x, 200)).filter(Boolean).slice(0, 8), weak: b?.weak === true }))
    .filter((b) => b.steps.length && (!sectionIds || sectionIds.includes(b.sectionId)));
  return bodies.length ? { thesis: txt(sk.thesis), bodies, conclusion: txt(sk.conclusion) } : undefined;
}

/**
 * The model sometimes closes one brace late in the scores reply (3 of 12 on 22/12/2026), so the later criteria, the summary and the praise end up inside
 * an earlier one. The criteria are always written in the order tr, cc, lr, gra: when exactly four scored blocks are found, they are put back in place.
 */
export function wholeScores(out: Record<string, unknown>): Record<string, unknown> {
  const crit = out.criteria as Record<string, { score?: unknown } | undefined> | undefined;
  if (!crit || typeof crit !== 'object') return out;
  if (['tr', 'cc', 'lr', 'gra'].every((k) => Number(crit[k]?.score) >= 1)) {
    // DeepSeek closes `criteria` itself late (5 of 43 on 23/12/2026): the four scores are in place, but the summary, praise and skeleton sit inside it.
    const inside = Object.fromEntries(['summary', 'praise', 'skeleton'].filter((k) => k in crit && !(k in out)).map((k) => [k, crit[k]]));
    return Object.keys(inside).length ? { ...out, ...inside } : out;
  }
  const blocks: Record<string, unknown>[] = [];
  const lost: Record<string, unknown> = {};
  const walk = (o: Record<string, unknown>) => {
    if ('score' in o) blocks.push(o);
    for (const [k, v] of Object.entries(o)) {
      if (k === 'summary' || k === 'praise' || k === 'skeleton') lost[k] ??= v;
      else if (v && typeof v === 'object' && !Array.isArray(v)) walk(v as Record<string, unknown>);
    }
  };
  walk(crit);
  if (blocks.length !== 4 || !blocks.every((b) => Number(b.score) >= 1)) return out;
  return { ...lost, ...out, criteria: Object.fromEntries(['tr', 'cc', 'lr', 'gra'].map((k, i) => [k, blocks[i]])) };
}

/** The listed problems that name a known type and quote the essay word for word, each place once per criterion. */
export function toProblems(raw: unknown, sections: { id: string; text: string }[]): NonNullable<EssayReview['problems']> {
  const seen = new Set<string>();
  return (Array.isArray(raw) ? raw : []).flatMap((x) => {
    const crit = errorType(x?.kind)?.crit, quote = typeof x?.quote === 'string' ? x.quote.trim() : '';
    const sec = quote ? sections.find((s) => s.id === x.sectionId && s.text.includes(quote)) || sections.find((s) => s.text.includes(quote)) : undefined;
    const k = crit + '|' + sec?.id + '|' + quote;
    if (!crit || !sec || seen.has(k)) return [];
    seen.add(k);
    return [{ kind: x.kind as string, sectionId: sec.id, quote: quote.slice(0, 300), note: String(x.note || '').slice(0, 160) }];
  }).slice(0, 50);
}

export function toScores(out: { problems?: unknown; position?: { answers_claim?: boolean; body_supports?: boolean; absolute?: string; full_agree?: boolean; absolute_argued?: boolean; fit?: string; asks?: string; reuse?: string }; criteria?: Criteria; summary?: string; praise?: string; skeleton?: SkeletonOut }, sections: { id: string; text: string }[] = []): Pick<EssayReview, 'problems' | 'scores' | 'summary' | 'criteria' | 'praise' | 'skeleton' | 'misread' | 'missed'> {
  const cr = out.criteria || ({} as Criteria);
  // The position check comes before the scores. `wrong` (a different question, or full agreement with an absolute word like all / only / the best that the bodies never argue) adds the notice that says what the prompt asks.
  const abs = typeof out.position?.absolute === 'string' ? out.position.absolute.trim() : '';
  const unargued = !!abs && out.position?.full_agree === true && out.position?.absolute_argued === false;
  const wrong = out.position?.fit === 'wrong' || unargued;
  // The scores are the grader's own, by the band descriptors: nothing here moves them.
  const tr = clampBand(cr.tr?.score), cc = clampBand(cr.cc?.score), lr = clampBand(cr.lr?.score), gra = clampBand(cr.gra?.score);
  const txt = (x: unknown) => (typeof x === 'string' ? x.trim() : '');
  const skeleton = toSkeleton(out.skeleton, sections.length ? sections.map((s) => s.id) : undefined);
  const asks = txt(out.position?.asks) || (unargued ? `Đề nói "${abs}". Chữ này khó chứng minh lắm vì kiểu gì cũng có ngoại lệ, nên bạn thử không đồng ý hoặc chỉ đồng ý một phần, nói rõ tới đâu thì dễ bảo vệ hơn nhiều nha :)` : '');
  return {
    ...(skeleton ? { skeleton } : {}),
    ...(wrong && asks ? { misread: { asks, reuse: txt(out.position?.reuse) } } : {}),
    ...(!wrong && out.position?.fit === 'adjust' && asks ? { missed: asks } : {}),
    problems: toProblems(out.problems, sections),
    summary: txt(out.summary),
    praise: txt(out.praise),
    criteria: Object.fromEntries(CRITERIA.map(([id]) => {
      const c = cr[id as 'tr'];
      return [id, { why: txt(c?.why), gap: txt(c?.gap), next: txt(c?.next), bandQuote: txt(c?.band_quote), nextQuote: txt(c?.next_quote) }];
    })),
    scores: { tr, cc, lr, gra, band: bandOf(tr, cc, lr, gra) },
  };
}

/** One criterion's reply: comments whose quote is found in the essay, each pointing at those exact words. */
export function toItems(criterion: string, out: { comments?: Comment[] }, sections: SectionIn[], chains: Chain[]): ReviewItem[] {
  const items: ReviewItem[] = [];
  const taken = new Set<string>();
  for (const c of Array.isArray(out.comments) ? out.comments : []) {
    const text = typeof c?.text === 'string' ? c.text.trim() : '';
    const hit = text && typeof c.quote === 'string' && locate(sections, String(c.sectionId || ''), c.quote);
    if (!hit) continue; // every comment must point at the essay
    const dup = (c.add ? 'add|' : '') + hit.id + '|' + hit.text;
    if (taken.has(dup)) continue;
    taken.add(dup);
    const s = sections.find((x) => x.id === hit.id);
    const k = chains.findIndex((x) => x.id === c.chainId);
    const fix = typeof c.fix === 'string' ? c.fix.trim() : '';
    const example = typeof c.example === 'string' ? c.example.trim() : '';
    const label = typeof c.label === 'string' ? c.label.trim().slice(0, 110) : '';
    const kind = cleanKind(c.kind, criterion);
    const vi = typeof c.vi === 'string' ? c.vi.trim().slice(0, 1200) : '';
    const ask = (Array.isArray(c.ask) ? c.ask : []).map((q) => (typeof q === 'string' ? q.trim().slice(0, 400) : '')).filter(Boolean).slice(0, 2);
    const how = typeof c.how === 'string' ? c.how.trim().slice(0, 500) : '';
    items.push({
      key: criterion + items.length,
      sectionId: hit.id,
      where: s.label + (k >= 0 ? ' · Mạch ý ' + (k + 1) : ''),
      ...(k >= 0 ? { chainId: chains[k].id } : {}),
      // The model counts steps from 1 (step 1 = the starting point).
      ...(k >= 0 && Number.isInteger(c.step) && c.step >= 1 && c.step <= chains[k].steps.length ? { at: c.step - 1 } : {}),
      word: hit.text,
      quote: hit.text,
      ...(c.add && fix ? { add: true } : {}),
      ...(label ? { label } : {}),
      ...(kind ? { kind } : {}),
      ...(fix && fix !== hit.text ? { fix, ...(vi ? { vi } : {}) } : {}),
      // Ideas and flow: an empty fix with "bỏ…" as the way to fix it means the sentence is cut.
      ...(!fix && (criterion === 'tr' || criterion === 'cc') && /^bỏ(\s|$)/i.test(how) ? { cut: true } : {}),
      ...(ask.length ? { ask } : {}),
      ...(how ? { how } : {}),
      ...(example && example !== fix ? { example } : {}),
      snap: s.text,
      text,
    });
  }
  return items;
}

interface FlowSentence { sentence?: string; keep?: boolean; criterion?: string; label?: string; kind?: string; text?: string; fix?: string; vi?: string; how?: string; join?: number }
interface FlowAddition { after?: string; criterion?: string; label?: string; kind?: string; text?: string; fix?: string; vi?: string; how?: string }
interface FlowOut { paragraphs?: { sectionId?: string; sentences?: FlowSentence[]; additions?: FlowAddition[] }[] }

/**
 * The "flow" reply: every sentence of every paragraph, kept or not. Each sentence not kept becomes a TR or CC comment on
 * exactly those words (with the sentences merged into it, when `join` says so); one with an empty fix is cut.
 */
export function toFlowItems(out: FlowOut, sections: SectionIn[], chains: Chain[]): Record<'tr' | 'cc', ReviewItem[]> {
  const res: Record<'tr' | 'cc', Comment[]> = { tr: [], cc: [] };
  for (const p of Array.isArray(out.paragraphs) ? out.paragraphs : []) {
    const sec = sections.find((s) => s.id === p?.sectionId);
    const list = Array.isArray(p?.sentences) ? p.sentences : [];
    if (!sec) continue;
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      if (!s || s.keep !== false || typeof s.sentence !== 'string') continue;
      const join = Math.max(0, Math.min(4, Math.round(Number(s.join) || 0)));
      // The quote runs from this sentence to the last one merged into it, as it stands in the essay.
      const first = locate([sec], sec.id, s.sentence);
      const lastS = join ? list[Math.min(list.length - 1, i + join)]?.sentence : '';
      const last = lastS ? locate([sec], sec.id, lastS) : first;
      i += join;
      if (!first || !last) continue;
      const a = sec.text.indexOf(first.text), b = sec.text.indexOf(last.text, a) + last.text.length;
      const quote = a >= 0 && b > a ? sec.text.slice(a, b) : first.text;
      const crit = s.criterion === 'cc' ? 'cc' : 'tr';
      res[crit].push({ criterion: crit, sectionId: sec.id, quote, label: s.label, kind: s.kind, text: s.text || s.label || '', fix: s.fix || '', vi: s.vi, how: s.fix || /^bỏ(\s|$)/i.test(s.how || '') ? s.how || '' : 'bỏ câu này.', chainId: '', step: -1 });
    }
    // A new sentence goes in right after one of the student's sentences: nothing is struck, the essay shows a blank there.
    for (const a of (Array.isArray(p?.additions) ? p.additions : [])) {
      const anchor = typeof a?.after === 'string' && typeof a.fix === 'string' && a.fix.trim() ? locate([sec], sec.id, a.after) : null;
      if (!anchor) continue;
      const crit = a.criterion === 'cc' ? 'cc' : 'tr';
      res[crit].push({ criterion: crit, sectionId: sec.id, quote: anchor.text, label: a.label, kind: a.kind, text: a.text || a.label || '', fix: a.fix!.trim(), vi: a.vi, how: a.how || 'thêm một câu vào chỗ này.', chainId: '', step: -1, add: true });
    }
  }
  return { tr: toItems('tr', { comments: res.tr }, sections, chains), cc: toItems('cc', { comments: res.cc }, sections, chains) };
}
