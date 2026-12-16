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
import { toFlowItems, toItems, toScores, type SectionIn } from './essay-parse';
import { hasVerdict } from '../chainlab/model';
import { applyUnify, buildThreads, type UnifyIn, type UnifyOut } from './threads';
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
  /** The grading's ticket: for retrying failed comments, and sent by the next Viết lại so its round is counted. */
  ticket?: string;
  /** Viết lại rounds this grading's session has used so far, and whether the account has a cap on them (the button greys out at the cap). */
  rounds?: number;
  capped?: boolean;
  /** Viết lại rounds this account gets after its Nộp bài (the server's cap; free accounts get fewer). */
  maxRounds?: number;
  /** The band the comments were written toward (chosen on the score card). */
  target?: number;
  /**
   * Tự viết (no chains): the skeleton the AI read from the essay, from the same "scores" call: the position, each body's
   * mạch ý as argued (claim first, where it lands last) with `weak` when it is thin or jumps, and the conclusion.
   */
  skeleton?: { thesis: string; bodies: { sectionId: string; steps: string[]; weak: boolean }[]; conclusion: string };
  /**
   * The essay answers a different question from the prompt (misread, or one side of a comparison only): what the prompt
   * really asks and which of the student's ideas still serve it. TR is 5 at most, no sentence rewrites for ideas are shown
   * (the student rewrites it), and the next Viết lại is graded as a new essay (no floor).
   */
  misread?: { asks: string; reuse: string };
  /** The essay is on the right question but misses a word that limits it (all, only, regularly…): what the prompt asks. */
  missed?: string;
  /**
   * The grading stopped after the scores because the overall band reached the target: the comments are not written yet. The card
   * under the score offers them ("Xem thêm lỗi"); `completeEssayReview` fetches them under `ticket`.
   */
  partial?: boolean;
  /** The essay as it was graded, section by section: the Các phiên bản view shows each grading with its comments on this text. */
  sections?: { id: string; label: string; text: string }[];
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
export const markStyle = (crit: string, on: boolean, dim = false): React.CSSProperties => {
  const st = CRITERION_STYLE[crit];
  return {
    color: 'inherit', padding: '1px 0', borderRadius: 3,
    // The picked comment's words in a deeper tint of its colour; while one is picked, the others fade back.
    background: on ? 'color-mix(in srgb, ' + st.line + ' 30%, ' + st.soft + ')' : 'color-mix(in srgb, ' + st.soft + (dim ? ' 30%' : ' 55%') + ', transparent)',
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

/** The band the student aims for (chosen on the score card); every comment and fix is written toward it. */
export const TARGET_DEFAULT = 8;

type Crit = 'tr' | 'cc' | 'lr' | 'gra';
/**
 * Where a grading stands: the target band and, on a Viết lại, the last grading's ticket and scores, and `fixed`: the places the
 * student rewrote in the fix round (their words before and after), which the AI is told about. The AI alone decides the bands.
 */
export interface GradeGoal { target: number; prevTicket?: string; prev?: BandScores | null; fixed?: { before: string; after: string }[]; /** The comments of the earlier gradings, for the last call that drops new ones which contradict them. */ history?: { crit: string; quote: string; text: string; fix?: string }[]; resume?: EssayReview }

/** The essay's sections with the text that was graded. */
const gradedSections = (sections: EssaySection[], drafts: Record<string, string>) => sections.map((x) => ({ id: x.id, label: x.label, text: drafts[x.id] || '' }));

const reviewBody = (spec: PromptSpec, sections: EssaySection[], drafts: Record<string, string>, chains: Chain[], stance: string, target: number) => ({
  promptId: spec.id,
  sections: sections.map((s) => ({ id: s.id, label: s.label, text: drafts[s.id] || '' })),
  chains: chains.map(({ check, ...c }) => c),
  stance,
  target,
});

/**
 * Keeps a complete AI review on the server under the essay's fingerprint, so the same essay sent again gets this same
 * review back. Best effort: if it fails, the next send is simply graded again.
 */
export function saveEssayReview(spec: PromptSpec, sections: EssaySection[], drafts: Record<string, string>, chains: Chain[], stance: string, review: EssayReview) {
  if (review.source !== 'ai' || review.failed?.length || review.partial || !review.ticket || !review.target) return;
  const { loading, ...rv } = review;
  void loading;
  postAi('essay-review', { ...reviewBody(spec, sections, drafts, chains, stance, review.target), part: 'save', ticket: review.ticket, review: rv }).catch(() => {});
}

/** The parts of a grading after "scores": TR and CC come from one "flow" call, LR and GRA from one each. */
const PARTS: [string, string[]][] = [['flow', ['tr', 'cc']], ['lr', ['lr']], ['gra', ['gra']]];
/** The comments of one part, sorted into their criteria ("flow" lists every sentence; the others list comments). */
const split = (crits: string[], out: Record<string, unknown>, sections: SectionIn[], chains: Chain[]): Record<string, ReviewItem[]> =>
  'paragraphs' in out ? toFlowItems(out as never, sections, chains)
    : Object.fromEntries(crits.map((c) => [c, toItems(c, { comments: ((out.comments as { criterion?: string }[]) || []).filter((x) => x?.criterion === c) as never }, sections, chains)]));
/** The score card's advice for some criteria: why the band was given (why), what is still missing for the next band (gap) and the step to take (next). */
const adviceOfScores = (criteria: Record<string, { gap?: string; next?: string; why?: string }> | undefined, crits: string[]) =>
  Object.fromEntries(crits.filter((c) => criteria?.[c] && (criteria[c].gap || criteria[c].next || criteria[c].why)).map((c) => [c, { gap: criteria![c].gap || '', next: criteria![c].next || '', why: criteria![c].why || '' }]));
/** The keys a part's reply must have before it counts as complete. */
const needs = (part: string) => (part === 'scores' ? ['criteria', 'summary'] : part === 'flow' ? ['paragraphs'] : part === 'unify' ? ['threads'] : part === 'reconcile' ? ['drops'] : ['comments']);

/**
 * Sends the essay for scoring. Falls back to the rule-based checks when the AI is not configured. `onPart` gets the
 * review so far each time a part lands after the scores (with `loading` = criteria still on their way).
 */
export async function requestEssayReview(spec: PromptSpec, sections: EssaySection[], drafts: Record<string, string>, chains: Chain[], stance: string, goal: GradeGoal, onPart?: (partial: EssayReview) => void): Promise<EssayReview> {
  const body = {
    ...reviewBody(spec, sections, drafts, chains, stance, goal.target),
    ...(goal.prev ? { prev: { tr: goal.prev.tr, cc: goal.prev.cc, lr: goal.prev.lr, gra: goal.prev.gra } } : {}),
    ...(goal.fixed?.length ? { fixed: goal.fixed.slice(0, 40) } : {}),
  };
  let ticket: string;
  let rounds = goal.resume?.rounds, capped = goal.resume?.capped, maxRounds = goal.resume?.maxRounds;
  if (goal.resume?.ticket) ticket = goal.resume.ticket;
  else try {
    const started = await postAi<{ ticket?: string; rounds?: number; capped?: boolean; max?: number; cached?: EssayReview }>('essay-review', { ...body, part: 'start', ...(goal.prevTicket ? { prevTicket: goal.prevTicket } : {}) });
    // Graded before, word for word: the same review again (no use taken).
    if (started.cached && started.cached.scores) return { ...started.cached, key: draftsKey(drafts), target: goal.target, loading: undefined, sections: gradedSections(sections, drafts) };
    if (!started.ticket) throw new AiRequestError('bad_output');
    ticket = started.ticket; rounds = started.rounds; capped = started.capped; maxRounds = started.max;
  } catch (e) {
    if (e instanceof AiRequestError && e.code === 'not_configured') return reviewEssay(spec, sections, drafts, chains, stance);
    throw e;
  }
  // Scores and the comments are separate requests, sent together under one ticket = one use of the daily
  // allowance (none for an early Viết lại). Each reply streams through the server and is parsed here.
  const stop = new AbortController();
  const call = (part: string, extra?: Record<string, unknown>, signal?: AbortSignal) => postAiStream('essay-review', { ...body, part, ticket, ...extra }, signal).then(({ text, stop }) => {
    try { return parseReply<Record<string, unknown>>(text, stop, needs(part)); } catch { throw new AiRequestError('bad_output'); }
  });
  let head: ReturnType<typeof toScores> | null = goal.resume ? (goal.resume as unknown as ReturnType<typeof toScores>) : null;
  const got: Record<string, ReviewItem[]> = {};
  // Whether the flow call itself saw a different question. When only the scores call did, the flow's rewrites (CC too)
  // were written toward a changed position, so none of them is shown.
  let flowWrong = false;
  const emit = () => {
    if (!head || !onPart) return;
    // The comments are put together by sentence once every part has landed, so until then all four are still on their way.
    onPart({ ...head, key: draftsKey(drafts), source: 'ai', groups: CRITERIA.map(([id, title]) => ({ id, title, items: [] })), loading: CRITERIA.map(([id]) => id) });
  };
  // The scores come first: what they say it takes to reach the next band goes to the comment calls, so the comments lead to it
  // (run side by side, the card could ask for something no comment mentioned). A grading already at the target stops here.
  const scoredValue = goal.resume ? (goal.resume as unknown as ReturnType<typeof toScores>) : toScores(await call('scores'), body.sections.map((s) => s.id));
  head = scoredValue;
  if (!goal.resume && scoredValue.scores.band >= goal.target) {
    const early: EssayReview = { ...scoredValue, key: draftsKey(drafts), source: 'ai', groups: CRITERIA.map(([id, title]) => ({ id, title, items: [] })), target: goal.target, ticket, rounds, capped, maxRounds, partial: true, sections: gradedSections(sections, drafts) };
    return early;
  }
  emit();
  const adviceFor = (crits: string[]) => ({ advice: adviceOfScores(scoredValue.criteria, crits) });
  const parts = await Promise.allSettled(
    PARTS.map(([part, crits]) => call(part, adviceFor(crits), stop.signal).then((out) => { if (part === 'flow') flowWrong = (out.position as { wrong?: boolean } | undefined)?.wrong === true; return split(crits, out, body.sections, body.chains); }).then(
      (r) => { Object.assign(got, r); emit(); return r; },
      (e) => { crits.forEach((c) => { got[c] = []; }); emit(); throw e; },
    )),
  );
  const scored = { value: scoredValue };
  const byCrit: Record<string, ReviewItem[]> = {};
  PARTS.forEach(([, crits], k) => { const r = parts[k]; if (r.status === 'fulfilled') Object.assign(byCrit, r.value); });
  const failed = PARTS.filter((_, k) => parts[k].status === 'rejected').flatMap(([, crits]) => crits);
  // Every comment on the same sentence becomes one thread with one rewrite (one more call writes it where fixes meet). With a
  // part missing the comments stay as they came, per criterion, until it is retried.
  let placed: { crit: string; item: ReviewItem }[];
  if (failed.length) placed = CRITERIA.flatMap(([id]) => (byCrit[id] || []).map((item) => ({ crit: id, item })));
  else {
    // A Viết lại: before they are put together by sentence, one call lays each new comment next to the advice of the last grading and
    // drops the ones that contradict what the student already did (as tax → in tax) or only repeat it. If it fails, every comment stays.
    if (goal.history?.length) {
      try {
        const flat = CRITERIA.flatMap(([id]) => (byCrit[id] || []).map((item, n) => ({ id: id + ':' + n, crit: id, item })));
        const now = flat.map((x) => ({ id: x.id, crit: x.crit, quote: (x.item.quote || '').slice(0, 400), text: x.item.text.replace(/\*\*/g, '').slice(0, 600), ...(x.item.fix ? { fix: x.item.fix.slice(0, 600) } : {}) })).slice(0, 60);
        if (now.length) {
          const out = await call('reconcile', { recon: { history: goal.history.slice(-60), now } });
          const drop = new Set(((out.drops as { id?: unknown }[]) || []).map((d) => String(d?.id)));
          if (drop.size < now.length) for (const [id] of CRITERIA) byCrit[id] = (byCrit[id] || []).filter((_, n) => !drop.has(id + ':' + n));
          // A comment on a place the student already fixed, but about a different problem, opens with one friendly line (in the same block of text).
          const intro = new Map(((out.intros as { id?: unknown; intro?: unknown }[]) || []).filter((x) => typeof x?.intro === 'string' && (x.intro as string).trim().length > 0 && (x.intro as string).length <= 240).map((x) => [String(x.id), (x.intro as string).trim()]));
          for (const x of flat) { const line = intro.get(x.id); if (line && !drop.has(x.id)) x.item.text = line + ' ' + x.item.text; }
        }
      } catch { /* keep every comment */ }
    }
    const threads = buildThreads(byCrit, body.sections.map((x) => x.id));
    const ask = threads.map((t) => t.unify).filter((u): u is UnifyIn => !!u);
    let out: UnifyOut[] = [];
    if (ask.length) {
      try { out = ((await call('unify', { threads: ask })).threads as UnifyOut[]) || []; } catch { /* each thread keeps its local rewrite */ }
    }
    placed = applyUnify(threads, out);
  }
  const groups = CRITERIA.map(([id, title]) => ({ id, title, items: placed.filter((p) => p.crit === id).map((p) => p.item) }));
  // The ticket is always kept: the next Viết lại sends it, so its round is counted.
  const { partial, ...head0 } = scored.value as EssayReview;
  void partial;
  const review: EssayReview = { ...head0, key: draftsKey(drafts), source: 'ai', groups, target: goal.target, ticket, rounds, capped, maxRounds, sections: gradedSections(sections, drafts), ...(failed.length ? { failed } : {}) };
  saveEssayReview(spec, sections, drafts, chains, stance, review);
  return review;
}

/** "Tổng hợp những thứ cần nhớ": the AI's summary of the comments of every grading of the essay. */
export async function requestEssayRecap(promptText: string, notes: { crit: string; label: string; text: string; quote: string; fix: string; times: number }[]) {
  const out = await postAi<{ things: { crit: 'tr' | 'cc' | 'lr' | 'gra'; title: string; note: string; bad: string; good: string }[] }>('essay-recap', { prompt: promptText, notes });
  if (!Array.isArray(out.things) || !out.things.length) throw new AiRequestError('bad_output');
  return { at: Date.now(), things: out.things };
}

/**
 * Asks again for the comments that failed, under the review's ticket: "flow" for TR and CC together (or "tr" / "cc" on a
 * review made before "flow"), "lr", "gra". Returns the comments per criterion.
 */
export async function retryEssayPart(review: EssayReview, spec: PromptSpec, sections: EssaySection[], drafts: Record<string, string>, chains: Chain[], stance: string, part: string): Promise<Record<string, ReviewItem[]>> {
  const body = reviewBody(spec, sections, drafts, chains, stance, review.target || TARGET_DEFAULT);
  const { text, stop } = await postAiStream('essay-review', { ...body, part, ticket: review.ticket, advice: adviceOfScores(review.criteria as never, part === 'flow' ? ['tr', 'cc'] : [part]) });
  let out: Record<string, unknown>;
  try { out = parseReply<Record<string, unknown>>(text, stop, needs(part)); } catch { throw new AiRequestError('bad_output'); }
  const crits = part === 'flow' ? ['tr', 'cc'] : [part];
  const others = review.groups.filter((g) => !crits.includes(g.id)).flatMap((g) => g.items);
  const got = split(crits, out, body.sections, body.chains);
  return Object.fromEntries(crits.map((c) => [c, got[c].filter((it) => !others.some((o) => overlaps(o, it)))]));
}
