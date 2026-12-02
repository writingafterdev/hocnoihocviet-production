import type React from 'react';
/**
 * "Nộp bài" — essay feedback and band estimate for the Writing Desk.
 *
 * Scores and comments come from /api/ai/essay-review (Claude as examiner, grounded in The Art of
 * Nuance; see src/lib/ai): band + TR / CC / LR / GRA, comments grouped by criterion, each quoting
 * the essay. `reviewEssay` holds the prototype's rule-based checks, used only when the AI is not configured.
 */
import { parseReply } from '@/lib/ai/json';
import { AiRequestError, postAi, postAiStream } from '../../shared/ai/request';
import { toItems, toScores } from './essay-parse';
import { hasVerdict } from '../chainlab/model';
import type { Chain, PromptSpec, ReviewGroup, ReviewItem } from '../chainlab/types';

export interface EssaySection {
  id: string;
  label: string;
  /** Target word range, e.g. "85–100 từ". */
  guide: string;
  placeholder: string;
}

export interface BandScores { band: number; tr: number; cc: number; lr: number; gra: number }

export interface EssayReview {
  key: string;
  /** One group per criterion: tr, cc, lr, gra. */
  groups: ReviewGroup[];
  scores: BandScores;
  /** 'ai' = Claude; 'sample' = the worked sample; missing or 'mock' = rule-based checks. */
  source?: 'ai' | 'mock' | 'sample';
  /** Overall assessment across the four criteria (AI only). */
  summary?: string;
  /** Per criterion: the official descriptor phrase for its band and for the next band, why it got this band, what is missing, and what would raise it (AI only). May contain **bold**. */
  criteria?: Record<string, { why: string; gap?: string; next: string; bandQuote?: string; nextQuote?: string }>;
  /** One sentence praising something specific to keep (AI only). */
  praise?: string;
  /** Set by "Nộp lại" after a fix round: the scores changed against the last grading, with a line per criterion that moved (or didn't despite fixes). */
  rescore?: { notes: { criterion: string; text: string }[] };
  /** Criteria whose detailed comments failed to load (AI only); they can be retried once with `ticket`. */
  failed?: string[];
  ticket?: string;
  /**
   * Tự viết (no chains): the skeleton the AI read from the essay, from the same "scores" call: the position, each body's
   * mạch ý as argued (claim first, where it lands last) with `weak` when it is thin or jumps, and the conclusion.
   */
  skeleton?: { thesis: string; bodies: { sectionId: string; steps: string[]; weak: boolean }[]; conclusion: string };
  /** While grading (never saved): criteria whose comments haven't arrived yet. */
  loading?: string[];
}

/** Feedback groups, one per IELTS criterion. */
export const CRITERIA: [string, string][] = [['tr', 'Task Response'], ['cc', 'Coherence & Cohesion'], ['lr', 'Lexical Resource'], ['gra', 'Grammatical Range & Accuracy']];

/** Where an item's quote sits in its section, as [from, to); null if it can't be found. */
function span(it: ReviewItem): [number, number] | null {
  const q = it.quote || '', a = q ? (it.snap || '').indexOf(q) : -1;
  return a < 0 ? null : [a, a + q.length];
}
const overlaps = (a: ReviewItem, b: ReviewItem) => {
  if (a.sectionId !== b.sectionId) return false;
  const x = span(a), y = span(b);
  return x && y ? x[0] < y[1] && y[0] < x[1] : a.quote === b.quote;
};
const covers = (a: ReviewItem, b: ReviewItem) => { const x = span(a), y = span(b); return !!x && !!y && x[0] <= y[0] && y[1] <= x[1] && x[1] - x[0] > y[1] - y[0]; };

/**
 * Comments from different criteria whose quoted words overlap would stack two highlights and two different fixes on one
 * phrase (e.g. LR "goverment" → "governments", GRA "goverment should build" → "the government should build"). One stays:
 * the one whose quote contains all the others it overlaps (its fix rewrites those words too), else the earlier criterion.
 */
function dropOverlaps(items: ReviewItem[]): Set<ReviewItem> {
  const kept: ReviewItem[] = [];
  for (const it of items) {
    const hit = kept.filter((k) => overlaps(k, it));
    if (!hit.length) kept.push(it);
    else if (hit.every((k) => covers(it, k))) { hit.forEach((k) => kept.splice(kept.indexOf(k), 1)); kept.push(it); }
  }
  return new Set(kept);
}

/** Per criterion: short code, underline/bar colour, soft background and text colour. */
export const CRITERION_STYLE: Record<string, { short: string; line: string; soft: string; fg: string }> = {
  tr: { short: 'TR', line: '#D2401B', soft: '#FADAD4', fg: '#B33A1A' },
  cc: { short: 'CC', line: '#2F6FDB', soft: '#DFE9FB', fg: '#1E4FA8' },
  lr: { short: 'LR', line: '#3B9B5A', soft: '#DDF2E3', fg: '#276B3E' },
  gra: { short: 'GRA', line: '#6A4BC4', soft: '#E6DFFA', fg: '#4B3596' },
};

/**
 * How a quoted problem is marked in the essay: a soft tint of the criterion's colour behind the words, no
 * underline; the one in focus gets the full tint.
 */
export const markStyle = (crit: string, on: boolean): React.CSSProperties => {
  const st = CRITERION_STYLE[crit];
  return {
    color: 'inherit', padding: '1px 0', borderRadius: 3,
    background: on ? st.soft : 'color-mix(in srgb, ' + st.soft + ' 55%, transparent)',
    boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone', transition: 'background .25s',
  };
};

/** A band as shown: whole numbers without ".0" for criteria, one decimal for the overall band. */
export const bandText = (v: number, overall = false) => (overall || v % 1 ? v.toFixed(1) : String(v));

/** Overall band: mean of the four criteria, rounded to the nearest half band (.25 and .75 round up). */
export const bandOf = (tr: number, cc: number, lr: number, gra: number) => Math.round(((tr + cc + lr + gra) / 4) * 2) / 2;

// Mock checks, and the criterion each one counts towards.
const GROUPS: [string, string][] = [['plan', 'tr'], ['stance', 'tr'], ['length', 'tr'], ['structure', 'cc'], ['cohesion', 'cc'], ['vague', 'lr']];
const VAGUE = ['things', 'stuff', 'a lot', 'very', 'good', 'bad', 'pressure', 'many people', 'nowadays'];

export const wordCount = (t?: string) => (t && t.trim() ? t.trim().split(/\s+/).length : 0);
export const draftsKey = (drafts: Record<string, string>) => JSON.stringify(drafts);

export function reviewEssay(spec: PromptSpec, sections: EssaySection[], drafts: Record<string, string>, chains: Chain[], stance: string): EssayReview {
  const G: Record<string, ReviewItem[]> = {};
  GROUPS.forEach(([k]) => (G[k] = []));
  const push = (g: string, it: Omit<ReviewItem, 'key'>) => G[g].push({ key: g + G[g].length, ...it });
  const sents = (t: string) => (t || '').split(/[.!?]+/).map((s) => s.trim()).filter(Boolean);
  const bodies = sections.filter((s) => s.id.startsWith('body'));
  const all = sections.map((s) => drafts[s.id] || '').join(' ').toLowerCase();

  sections.forEach((s) => {
    const t = drafts[s.id] || '', base = { sectionId: s.id, where: s.label, snap: t };
    const w = wordCount(t), nums = s.guide.match(/\d+/g).map(Number);
    if (!w) { push('length', { ...base, text: s.label + ' còn trống.' }); return; }
    if (w < nums[0] || w > nums[1]) push('length', { ...base, text: w + ' từ, ngoài khoảng ' + s.guide + '. ' + (w < nums[0] ? 'Ý nào còn chưa được giải thích đủ?' : 'Câu nào có thể bỏ mà ý vẫn đứng?') });
    const vw = VAGUE.find((v) => new RegExp('\\b' + v + '\\b', 'i').test(t));
    if (vw) { const m = t.match(new RegExp('\\b' + vw + '\\b', 'i'))[0]; push('vague', { ...base, word: m, text: '"' + m + '": cụ thể là gì, của ai, bao nhiêu?' }); }
    if (s.id.startsWith('body')) {
      const ss = sents(t);
      if (ss[0] && wordCount(ss[0]) > 32) push('structure', { ...base, para: true, text: 'Câu chủ đề dài ' + wordCount(ss[0]) + ' từ. Người đọc có biết ngay đoạn này bàn ý gì không?' });
      if (!/(for example|for instance|such as|e\.g\.)/i.test(t)) push('structure', { ...base, para: true, text: 'Chưa có ví dụ. Trường hợp cụ thể nào làm ý này dễ tin hơn?' });
      if (ss.length >= 2 && !/(because|therefore|as a result|this means|so that|consequently|thus|which leads|hence)/i.test(t)) push('cohesion', { ...base, para: true, text: 'Các câu đứng cạnh nhau nhưng chưa có từ nối nguyên nhân – kết quả. Câu sau xảy ra vì câu trước thế nào?' });
    }
  });

  const intro = (drafts.intro || '').toLowerCase(), concl = (drafts.conclusion || '').toLowerCase();
  const verdict = hasVerdict(spec);
  if (verdict && intro && !/(agree|disagree|believe|argue|view|opinion)/.test(intro)) push('stance', { sectionId: 'intro', where: 'Mở bài', snap: drafts.intro, para: true, text: 'Mở bài chưa nêu lập trường. Người chấm đọc xong có biết bạn đứng ở đâu không?' });
  const cond = /(nếu|khi|một phần|chỉ|if|unless|only|partly|when|to some extent)/.test((stance || '').toLowerCase());
  if (verdict && cond && intro && !/(if|unless|only|partly|to some extent|when|provided)/.test(intro)) push('stance', { sectionId: 'intro', where: 'Mở bài', snap: drafts.intro, para: true, text: 'Lập trường ở màn 1 có điều kiện, nhưng mở bài thì không. Điều kiện đó đâu rồi?' });
  if (verdict && concl && intro && /disagree/.test(intro) !== /disagree/.test(concl)) push('stance', { sectionId: 'conclusion', where: 'Kết bài', snap: drafts.conclusion, para: true, text: 'Kết bài nghiêng khác mở bài. Bài đang giữ lập trường nào?' });

  chains.forEach((c, i) => {
    const bid = bodies[Math.min(i, bodies.length - 1)].id;
    const key = (c.steps[1] || c.title || '').toLowerCase().split(/\s+/).filter((x) => x.length > 5).slice(0, 3);
    if (key.length && !key.some((k) => all.includes(k))) push('plan', { sectionId: bid, where: 'Mạch ý ' + (i + 1), snap: drafts[bid] || '', para: true, text: 'Chưa thấy mạch ý "' + (c.title || 'Mạch ' + (i + 1)) + '" trong bài. Bạn bỏ nó có chủ ý không?' });
    if (c.split) c.split.branches.forEach((b, k) => {
      const kw = (b.label + ' ' + b.steps.join(' ')).toLowerCase().split(/\s+/).filter((x) => x.length > 5);
      if (kw.length && !kw.some((x) => all.includes(x))) push('plan', { sectionId: bid, where: 'Mạch ý ' + (i + 1) + String.fromCharCode(97 + k), snap: drafts[bid] || '', para: true, text: 'Trường hợp "' + (b.label || '') + '" có trong mạch nhưng chưa có trong bài. Thiếu nó, ý này có bị nói quá không?' });
    });
  });

  const words = sections.reduce((n, s) => n + wordCount(drafts[s.id]), 0);
  const nIss = Object.values(G).reduce((n, a) => n + a.length, 0);
  const clamp = (x: number) => Math.max(4, Math.min(9, Math.round(x * 2) / 2));
  const tr = clamp(7 - G.stance.length * 0.5 - G.plan.length * 0.5 - (words < 250 ? 1 : 0));
  const cc = clamp(7 - G.cohesion.length * 0.5 - G.structure.length * 0.25);
  const lr = clamp(6.5 + (words > 200 ? 0.5 : 0) - G.vague.length * 0.5);
  const gra = clamp(6.5 + (words > 200 ? 0.5 : 0) - (nIss > 8 ? 0.5 : 0));
  return {
    source: 'mock',
    groups: CRITERIA.map(([id, title]) => ({ id, title, items: GROUPS.filter(([, c]) => c === id).flatMap(([g]) => G[g]) })),
    scores: { band: bandOf(tr, cc, lr, gra), tr, cc, lr, gra },
    key: draftsKey(drafts),
  };
}

/**
 * Sends the essay for scoring. Falls back to the rule-based checks when the AI is not configured. `onPart` gets the
 * review so far each time a part lands after the scores (with `loading` = criteria still on their way).
 */
export async function requestEssayReview(spec: PromptSpec, sections: EssaySection[], drafts: Record<string, string>, chains: Chain[], stance: string, onPart?: (partial: EssayReview) => void): Promise<EssayReview> {
  const body = {
    promptId: spec.id,
    sections: sections.map((s) => ({ id: s.id, label: s.label, text: drafts[s.id] || '' })),
    chains: chains.map(({ check, ...c }) => c),
    stance,
  };
  let ticket: string;
  try {
    ({ ticket } = await postAi<{ ticket: string }>('essay-review', { ...body, part: 'start' }));
  } catch (e) {
    if (e instanceof AiRequestError && e.code === 'not_configured') return reviewEssay(spec, sections, drafts, chains, stance);
    throw e;
  }
  // Scores and each criterion's comments are separate requests, sent together under one ticket = one use of
  // the daily allowance. Each reply streams through the server and is parsed here.
  const call = (part: string) => postAiStream('essay-review', { ...body, part, ticket }).then(({ text, stop }) => {
    try { return parseReply<Record<string, unknown>>(text, stop, part === 'scores' ? ['criteria', 'summary'] : ['comments']); } catch { throw new AiRequestError('bad_output'); }
  });
  let head: ReturnType<typeof toScores> | null = null;
  const got: Record<string, ReviewItem[]> = {};
  const emit = () => {
    if (!head || !onPart) return;
    onPart({ ...head, key: draftsKey(drafts), source: 'ai', groups: CRITERIA.map(([id, title]) => ({ id, title, items: got[id] || [] })), loading: CRITERIA.map(([id]) => id).filter((id) => !(id in got)) });
  };
  const [scored, ...parts] = await Promise.allSettled([
    call('scores').then((out) => { head = toScores(out, body.sections.map((s) => s.id)); emit(); return head; }),
    ...CRITERIA.map(([id]) => call(id).then((out) => ({ items: toItems(id, out, body.sections, body.chains) })).then(
      (r) => { got[id] = r.items; emit(); return r; },
      (e) => { got[id] = []; emit(); throw e; },
    )),
  ]);
  if (scored.status === 'rejected') throw scored.reason;
  const kept = dropOverlaps(CRITERIA.flatMap((_, k) => { const r = parts[k]; return r.status === 'fulfilled' ? r.value.items || [] : []; }));
  const groups = CRITERIA.map(([id, title], k) => ({ id, title, items: parts[k].status === 'fulfilled' ? (parts[k] as PromiseFulfilledResult<{ items: ReviewItem[] }>).value.items.filter((it) => kept.has(it)) : [] }));
  const failed = CRITERIA.filter((_, k) => parts[k].status === 'rejected').map(([id]) => id);
  return { ...scored.value, key: draftsKey(drafts), source: 'ai', groups, ...(failed.length ? { failed, ticket } : {}) };
}

/** Asks again for one criterion whose comments failed, under the review's ticket. Returns its comments. */
export async function retryEssayCriterion(review: EssayReview, spec: PromptSpec, sections: EssaySection[], drafts: Record<string, string>, chains: Chain[], stance: string, id: string): Promise<ReviewItem[]> {
  const body = { promptId: spec.id, sections: sections.map((s) => ({ id: s.id, label: s.label, text: drafts[s.id] || '' })), chains: chains.map(({ check, ...c }) => c), stance };
  const { text, stop } = await postAiStream('essay-review', { ...body, part: id, ticket: review.ticket });
  let out: Record<string, unknown>;
  try { out = parseReply<Record<string, unknown>>(text, stop, ['comments']); } catch { throw new AiRequestError('bad_output'); }
  const others = review.groups.flatMap((g) => g.items);
  return toItems(id, out, body.sections, body.chains).filter((it) => !others.some((o) => overlaps(o, it)));
}
