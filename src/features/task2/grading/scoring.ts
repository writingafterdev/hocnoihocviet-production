import type React from 'react';
/**
 * "Nộp bài" — essay feedback and band estimate for the Writing Desk.
 *
 * Scores and comments come from /api/ai/essay-review (Claude as examiner, grounded in The Art of
 * Nuance; see src/lib/ai): band + TR / CC / LR / GRA, comments grouped by criterion, each quoting
 * the essay. `reviewEssay` holds the prototype's rule-based checks, used only when the AI is not configured.
 */
import { parseReply, stripStray } from '@/lib/ai/json';
import { errorType, layerOfKind } from '@/lib/error-types';
import { plainWords } from '@/core/essay/plain-words';
import { AiRequestError, postAi, postAiStream } from '../../shared/ai/request';
import { SignedOutError } from '../../attempts/store';
import { toFlowItems, toItems, toScores, wholeScores, type SectionIn } from './essay-parse';
import { CRITERIA } from '@/core/essay/criteria';
import { hasVerdict } from '@/core/chain/model';
import { applyUnify, buildThreads, type UnifyIn, type UnifyOut } from './threads';
import { inScope, keepInLayer5, LAYER_COUNT, layerClosed, LAYER_CRITS, madeWorse, mergeNotes, nextLayerFor, onPassed, openProblems, asksWhyAgain, oncePerParagraph, placesOfGaps, closedFor, passedBefore } from './layers';
import { repeatsInBodies } from '@/core/essay/repeats';
import type { Chain, PromptSpec, ReviewItem } from '@/core/chain/types';
import { getTrialModel } from './trial-model';
import type { BandScores, EssayReview, SettledFix } from '@/core/essay/types';
export type { BandScores, EssayReview };

export interface EssaySection {
  id: string;
  label: string;
  /** Target word range, e.g. "85–100 từ". */
  guide: string;
  placeholder: string;
}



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

/** Overall band: mean of the four criteria, rounded DOWN to a half band, as ForumFlash does (our reference; 7/8/7/7 is 7 there, checked 23/12/2026). */
export const bandOf = (tr: number, cc: number, lr: number, gra: number) => Math.floor(((tr + cc + lr + gra) / 4) * 2) / 2;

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
  if (verdict && concl && intro && /disagree/.test(intro) !== /disagree/.test(concl)) push('stance', { sectionId: 'conclusion', where: 'Kết bài', snap: drafts.conclusion, para: true, text: 'Kết bài nói khác mở bài. Bạn đồng ý hay không đồng ý?' });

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
/** A place the student rewrote (words before and after; empty `after` = cut, empty `before` = added), with, when its fix passed, what the passing means for later rounds. */
export interface FixedPlace { before: string; after: string; settled?: { layer: number; label: string; problem: string; reply: string } }
export interface GradeGoal { target: number; prevTicket?: string; prev?: BandScores | null; fixed?: FixedPlace[]; /** The comments of the earlier gradings, for the last call that drops new ones which contradict them. */ history?: { crit: string; quote: string; text: string; fix?: string }[]; resume?: EssayReview; /** Chấm theo 5 tầng: stop after the scores (the overall band and comment); the comments come layer by layer later. */ overall?: boolean; /** The review this grading follows: a criterion that comes out lower is checked against its text, and what "Kiểm tra" passed there stays passed. */ last?: EssayReview }

/** The essay's sections with the text that was graded. */
const gradedSections = (sections: EssaySection[], drafts: Record<string, string>) => sections.map((x) => ({ id: x.id, label: x.label, text: drafts[x.id] || '' }));

export const reviewBody = (spec: PromptSpec, sections: EssaySection[], drafts: Record<string, string>, chains: Chain[], stance: string, target: number) => ({
  promptId: spec.id,
  sections: sections.map((s) => ({ id: s.id, label: s.label, text: drafts[s.id] || '' })),
  chains: chains.map(({ check, ...c }) => c),
  stance,
  target,
  ...(getTrialModel() ? { model: getTrialModel() } : {}),
});

/**
 * Keeps a complete AI review on the server under the essay's fingerprint, so the same essay sent again gets this same
 * review back. Best effort: if it fails, the next send is simply graded again.
 */
export function saveEssayReview(spec: PromptSpec, sections: EssaySection[], drafts: Record<string, string>, chains: Chain[], stance: string, review: EssayReview) {
  if (review.source !== 'ai' || review.failed?.length || review.partial || review.cascade || !review.ticket || !review.target) return;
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
export const adviceOfScores = (criteria: Record<string, { gap?: string; next?: string; why?: string }> | undefined, crits: string[]) =>
  Object.fromEntries(crits.filter((c) => criteria?.[c] && (criteria[c].gap || criteria[c].next || criteria[c].why)).map((c) => [c, { gap: criteria![c].gap || '', next: criteria![c].next || '', why: criteria![c].why || '' }]));
/** The keys a part's reply must have before it counts as complete. */
const needs = (part: string) => (part === 'scores' ? ['criteria', 'summary'] : part === 'flow' ? ['paragraphs'] : part === 'unify' ? ['threads'] : part === 'reconcile' ? ['drops'] : part === 'compare' ? ['items'] : ['comments']);

/** A call that failed for a reason that passes (the AI answered with nothing or with something unreadable) is sent once more; the server has already tried twice each time. */
export const retried = <T>(run: () => Promise<T>, /** askScores asks again itself when the reply can't be read. */ readable = true): Promise<T> => {
  const at = Date.now();
  return run().catch((e) => {
    // Not after a long wait: the server has then used all its time on two tries, and the student should not sit through that twice.
    if (e instanceof AiRequestError && [...(readable ? ['bad_output'] : []), 'upstream', 'network'].includes(e.code) && Date.now() - at < 200_000) return run();
    throw e;
  });
};

/** The scores reply with all four criteria in place; asked again once when one is missing. */
export async function askScores(call: () => Promise<Record<string, unknown>>): Promise<Record<string, unknown>> {
  const whole = (o: Record<string, unknown>) => { const c = o.criteria as Record<string, { score?: unknown }> | undefined; return !!c && ['tr', 'cc', 'lr', 'gra'].every((k) => Number(c[k]?.score) >= 1); };
  for (let t = 0; t < 3; t++) {
    // A reply that can't be read is asked again too; any other failure (limit, network) is the caller's to show.
    const o = await call().then(wholeScores).catch((e) => { if (e instanceof AiRequestError && e.code === 'bad_output') return null; throw e; });
    if (!o || !whole(o)) continue;
    return o;
  }
  throw new AiRequestError('bad_output');
}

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
    try { return parseReply<Record<string, unknown>>(plainWords(stripStray(text)), stop, needs(part)); } catch { throw new AiRequestError('bad_output'); }
  });
  // A scores reply with a criterion missing would be saved as band 1 (a 3.0 overall seen on 18/12/2026): it counts as unreadable and is asked again once.
  const scoresCall = () => askScores(() => retried(() => call('scores'), false));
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
  const byCrit0 = (r: PromiseSettledResult<Record<string, ReviewItem[]>>, c: string) => (r.status === 'fulfilled' ? r.value[c] : undefined);
  let scoredValue = goal.resume ? (goal.resume as unknown as ReturnType<typeof toScores>) : toScores(await scoresCall(), body.sections);
  const base = goal.last && scoredText(goal.last);
  if (base && !goal.resume) scoredValue = await holdScores(base, scoredValue, sections, drafts, (was) => call('compare', { was }));
  head = scoredValue;
  // The band reached the target, but Task Response and Coherence still count most: while either is below the target their comments are written.
  const unfinished = (c: string) => scoredValue.scores[c as 'tr'] < goal.target;
  // Rewritten by hand after the layers: the essay is still the same one, so its first version, its fixed comments and what passed go along.
  const cas = goal.last?.target === goal.target ? goal.last?.cascade : undefined;
  const carried = cas ? { ...(cas.original ? { original: cas.original } : {}), ...(cas.first ? { first: cas.first } : {}), ...(cas.settled ? { settled: cas.settled } : {}), ...(cas.notes ? { notes: cas.notes } : {}), pass: (cas.pass || 1) + (cas.layer > 0 ? 1 : 0) } : {};
  if (!goal.resume && scoredValue.scores.band >= goal.target && !unfinished('tr') && !unfinished('cc')) {
    const early: EssayReview = { ...scoredValue, key: draftsKey(drafts), source: 'ai', groups: CRITERIA.map(([id, title]) => ({ id, title, items: [] })), target: goal.target, ticket, rounds, capped, maxRounds, ...(cas ? { cascade: { layer: LAYER_COUNT + 1, done: [1, 2, 3, 4, 5], news: [], real: true, ...carried } } : { partial: true }), sections: gradedSections(sections, drafts) };
    return early;
  }
  // Chấm theo 5 tầng: only the overall band and comment now. The comments come layer by layer ("Sửa bài cùng mình").
  if (goal.overall && !goal.resume) {
    return { ...scoredValue, key: draftsKey(drafts), source: 'ai', groups: CRITERIA.map(([id, title]) => ({ id, title, items: [] })), target: goal.target, ticket, rounds, capped, maxRounds, cascade: { layer: 0, done: [], news: [], real: true, original: gradedSections(sections, drafts).map((x) => `${x.label}\n${x.text}`).join('\n\n'), first: { ...scoredValue.scores }, ...carried }, sections: gradedSections(sections, drafts) };
  }
  emit();
  const adviceFor = (crits: string[]) => ({ advice: adviceOfScores(scoredValue.criteria, crits) });
  // A part runs only when one of its criteria is below the target (a criterion at the target has no comments).
  const live = PARTS.filter(([, crits]) => crits.some(unfinished));
  const parts = await Promise.allSettled(
    live.map(([part, crits]) => call(part, adviceFor(crits), stop.signal).then((out) => { if (part === 'flow') flowWrong = (out.position as { wrong?: boolean } | undefined)?.wrong === true; return split(crits, out, body.sections, body.chains); }).then(
      (r) => { Object.assign(got, r); emit(); return r; },
      (e) => { crits.forEach((c) => { got[c] = []; }); emit(); throw e; },
    )),
  );
  // The score and the comments must agree: a criterion below the target with no comment at all gets its part asked again, once, with the
  // reason; only that criterion's comments are taken from the second answer.
  for (const [k, [part, crits]] of live.entries()) {
    if (parts[k].status !== 'fulfilled') continue;
    const missing = crits.filter((c) => scoredValue.scores[c as 'tr'] < goal.target && !(byCrit0(parts[k], c)?.length));
    if (!missing.length) continue;
    try {
      const out = await call(part, { ...adviceFor(crits), must: missing }, stop.signal);
      const again = split(crits, out, body.sections, body.chains);
      const r = parts[k] as PromiseFulfilledResult<Record<string, ReviewItem[]>>;
      for (const c of missing) if (again[c]?.length) r.value[c] = again[c];
    } catch { /* the criterion stays without a comment */ }
  }
  const scored = { value: scoredValue };
  const byCrit: Record<string, ReviewItem[]> = {};
  live.forEach((_, k) => { const r = parts[k]; if (r.status === 'fulfilled') Object.assign(byCrit, r.value); });
  // ...and a criterion that already reached the target has no comments left.
  for (const c of ['tr', 'cc', 'lr', 'gra']) if (scoredValue.scores[c as 'tr'] >= goal.target) byCrit[c] = [];
  const failed = live.filter((_, k) => parts[k].status === 'rejected').flatMap(([, crits]) => crits);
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
          if (drop.size < now.length) {
            for (const [id] of CRITERIA) {
              const all = byCrit[id] || [], kept = all.filter((_, n) => !drop.has(id + ':' + n));
              // The score and the comments must agree: a criterion below the target is never left with none, the first two it had stay.
              byCrit[id] = kept.length || scoredValue.scores[id as 'tr'] >= goal.target ? kept : all.slice(0, 2);
            }
          }
          // A comment on a place the student already fixed, but about a different problem, opens with one friendly line (in the same block of text).
          const intro = new Map(((out.intros as { id?: unknown; intro?: unknown }[]) || []).filter((x) => typeof x?.intro === 'string' && (x.intro as string).trim().length > 0 && (x.intro as string).length <= 240).map((x) => [String(x.id), (x.intro as string).trim()]));
          for (const x of flat) { const line = intro.get(x.id); if (line && !drop.has(x.id)) x.item.text = line + ' ' + x.item.text; }
        }
      } catch { /* keep every comment */ }
    }
    const threads = buildThreads(byCrit, body.sections.map((s) => s.id));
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

/**
 * Chấm theo 5 tầng: works through the layers from the one the student is on. Each layer is one small call (layers 1–4 the sentence list cut to one kind of
 * problem, layer 5 the LR and GRA comments); a layer where nothing is left to say is done, its criterion rises to the target, and the next layer is asked for
 * at once. It stops at the first layer that still has comments (these are what the student fixes) or after the fifth. `onProgress` gets the review each time
 * a layer is finished, so what was done is kept even if a later call fails.
 */
/** The sentences the student changed since the last grading, paired per section (removed sentence -> added sentence). */
export function changedSentences(before: { id: string; label?: string; text: string }[] | undefined, drafts: Record<string, string>): { section: string; before: string; after: string }[] {
  const split = (t: string) => t.split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter(Boolean);
  const out: { section: string; before: string; after: string }[] = [];
  for (const sec of before || []) {
    const was = split(sec.text), now = split(drafts[sec.id] || '');
    const gone = was.filter((x) => !now.includes(x)), added = now.filter((x) => !was.includes(x));
    // Each removed sentence is paired with the added one that shares the most words with it.
    const words = (t: string) => new Set(t.toLowerCase().match(/[a-z']+/g) || []);
    const left = [...added];
    for (const g of gone) {
      const wg = words(g);
      let best = -1, bi = -1;
      left.forEach((a, i) => { const wa = words(a); let hit = 0; wg.forEach((w) => { if (wa.has(w)) hit++; }); const sc = hit / (wg.size + wa.size - hit || 1); if (sc > best) { best = sc; bi = i; } });
      out.push({ section: sec.label || sec.id, before: g, after: bi >= 0 && best > 0.15 ? left.splice(bi, 1)[0] : '' });
    }
    for (const a of left) out.push({ section: sec.label || sec.id, before: '', after: a });
  }
  return out.filter((x) => x.before || x.after).slice(0, 40);
}

const wordsOver3 = (t: string): string[] => ((t.toLowerCase().match(/[a-z']+/g) || []) as string[]).filter((w) => w.length > 3);
/** A comment that would take back what an earlier layer asked for and "Kiểm tra" passed: it cuts that sentence, or its rewrite drops much of it. */
function undoes(it: ReviewItem, after: string): boolean {
  const quote = it.quote || '';
  if (it.add || !quote) return false;
  if (it.cut) return true;
  const fix = new Set(wordsOver3(it.fix || ''));
  const kept: string[] = wordsOver3(quote.length < after.length ? quote : after);
  return !!it.fix && kept.length > 0 && kept.filter((w) => fix.has(w)).length / kept.length < 0.6;
}

/** What a scoring of the current text puts on the card. A notice of the last scoring (off topic, a missed word) goes away when the new one has none. */
const onCard = (s: ReturnType<typeof toScores>) => ({ scores: s.scores, problems: s.problems, summary: s.summary, praise: s.praise, criteria: s.criteria, misread: s.misread, missed: s.missed });

type Scored = ReturnType<typeof toScores>;
type ScoredText = NonNullable<NonNullable<EssayReview['cascade']>['scored']>;
/** The last text that was really scored, with its scores: the one on the card while it is unchanged, or the one kept since the student went on. */
export const scoredText = (r: EssayReview): ScoredText | undefined => (r.cascade && !r.cascade.real ? r.cascade.scored : r.sections ? { scores: r.scores, sections: r.sections } : undefined);
/** The same, as a field of the cascade: only needed once the text on screen is no longer the scored one. */
const keepScored = (r: EssayReview, real: boolean) => { const s = real ? undefined : scoredText(r); return { scored: s ? { scores: { ...s.scores }, sections: s.sections.map((x) => ({ id: x.id, ...(x.label ? { label: x.label } : {}), text: x.text })) } : undefined }; };

/**
 * Two scorings are two separate readings, so an essay between two bands could come out lower after every fix was right (CC 7, 6, 7 on one essay,
 * 23/12/2026). A lower criterion therefore has to show the words that made the essay worse ("compare" reads both versions; the words are checked by
 * `madeWorse`). It shows them: the lower score stands, and the card names the place. It can't: the score stays where it was. A higher score is never touched.
 */
export async function holdScores(was: ScoredText, now: Scored, sections: { id: string; label: string }[], drafts: Record<string, string>, compare: (was: unknown) => Promise<Record<string, unknown>>): Promise<Scored> {
  const crits = (['tr', 'cc', 'lr', 'gra'] as const).filter((c) => now.scores[c] < was.scores[c]);
  if (!crits.length) return now;
  const before = was.sections.map((x) => x.text || '').join('\n'), text = sections.map((x) => drafts[x.id] || '').join('\n');
  type Item = { crit?: unknown; worse?: unknown; quote?: unknown; why?: unknown; gap?: unknown; next?: unknown };
  let out: { items?: Item[]; summary?: unknown } = {};
  // The very same words can't be worth less, and when the check itself fails nothing has been shown.
  if (before !== text) out = await compare({ sections: was.sections.map((x) => ({ id: x.id, label: x.label || x.id, text: x.text })), changed: changedSentences(was.sections, drafts), drops: crits.map((c) => ({ crit: c, was: was.scores[c], now: now.scores[c], why: (now.criteria?.[c]?.why || '').slice(0, 600) })) })
    // Signed out in between (a sign-in on another computer): the scores are in, so they are shown and kept, not thrown away with this check.
    .catch((e) => { if (!(e instanceof AiRequestError || e instanceof SignedOutError)) throw e; console.warn('compare_failed', e instanceof AiRequestError ? e.code : 'signed_out'); return {}; });
  const t = (x: unknown) => (typeof x === 'string' ? x.trim() : '');
  const scores = { ...now.scores }, criteria = { ...now.criteria };
  for (const c of crits) {
    const it = (Array.isArray(out.items) ? out.items : []).find((x) => x?.crit === c);
    const worse = it?.worse === true && madeWorse(t(it.quote), before, text);
    if (!worse) scores[c] = was.scores[c];
    console.info('score_drop', c, was.scores[c] + '>' + now.scores[c], worse ? 'stands' : 'held');
    const old = criteria[c] || { why: '', next: '' };
    criteria[c] = { ...old, ...(it && t(it.gap) ? { gap: t(it.gap), next: t(it.next) } : {}), ...(worse ? { fell: { quote: t(it!.quote), why: t(it!.why) } } : { bandQuote: '', nextQuote: '' }) };
  }
  return { ...now, scores: { ...scores, band: bandOf(scores.tr, scores.cc, scores.lr, scores.gra) }, criteria, summary: t(out.summary) || now.summary };
}

/** Scores the essay as it stands, on its own (the system's own passes over vocabulary and grammar, or an essay finished before the scores were real). Takes no round. */
export async function requestRescore(spec: PromptSpec, sections: EssayReview['sections'] & {}, drafts: Record<string, string>, chains: Chain[], stance: string, review: EssayReview): Promise<EssayReview> {
  const secs = sections as unknown as EssaySection[];
  const body = { ...reviewBody(spec, secs, drafts, chains, stance, review.target || TARGET_DEFAULT), layer: LAYER_COUNT };
  const started = await postAi<{ ticket?: string }>('essay-review', { ...body, part: 'start', prevTicket: review.ticket, again: true });
  if (!started.ticket) throw new AiRequestError('bad_output');
  const ask = (part: string, extra = {}) => retried(() => postAiStream('essay-review', { ...body, part, ticket: started.ticket, ...extra }).then(({ text, stop }) => {
    try { return parseReply<Record<string, unknown>>(plainWords(stripStray(text)), stop, needs(part)); } catch { throw new AiRequestError('bad_output'); }
  }), part !== 'scores');
  const now = toScores(await askScores(() => ask('scores')), body.sections);
  const was = scoredText(review);
  const held = was ? await holdScores(was, now, secs, drafts, (w) => ask('compare', { was: w })) : now;
  // "Chấm lại bây giờ" in the middle of the layers: the comments on screen stay, unless the essay already got there and nothing is left to do.
  const target = review.target || TARGET_DEFAULT, cas = review.cascade!;
  const there = cas.layer <= LAYER_COUNT && held.scores.band >= target && held.scores.tr >= target && held.scores.cc >= target;
  return {
    ...review, ...onCard(held), key: draftsKey(drafts), ticket: started.ticket, sections: gradedSections(secs, drafts),
    ...(there ? { groups: CRITERIA.map(([id, title]) => ({ id, title, items: [] })) } : {}),
    cascade: { ...cas, ...(there ? { layer: LAYER_COUNT + 1, done: [1, 2, 3, 4, 5], news: [] } : {}), real: true, scored: undefined },
  };
}

/** Ends layer 5 after the system's last pass: its fixes are in the essay, so the layer is done without being read once more. */
export function closeLayers(review: EssayReview, sections: EssayReview['sections'] & {}, drafts: Record<string, string>, fixed: { before: string; after: string }[]): EssayReview {
  const cas = review.cascade!;
  const had = review.groups.flatMap((g) => g.items).map((it) => { const f = fixed.find((x) => x.before === it.quote); return { label: it.label || '', text: it.text.replace(/\*\*/g, ''), ...(f ? { before: f.before, after: f.after } : {}) }; }).filter((x) => x.text && x.after);
  const key = draftsKey(drafts);
  return {
    ...review, key, sections: gradedSections(sections as unknown as EssaySection[], drafts), groups: CRITERIA.map(([id, title]) => ({ id, title, items: [] })),
    cascade: { ...cas, layer: LAYER_COUNT + 1, done: [...new Set([...cas.done, LAYER_COUNT])].sort(), news: [...new Set([...cas.news, LAYER_COUNT])], notes: { ...(cas.notes || {}), ...(had.length ? { [LAYER_COUNT]: [...(cas.notes?.[LAYER_COUNT] || []), ...had] } : {}) }, real: !!cas.real && key === review.key, ...keepScored(review, !!cas.real && key === review.key) },
  };
}

/** The review set back to the first layer that can still raise a band ("Sửa tiếp cùng mình" after the last layer); null when every criterion is at the target. */
export function reopenLayers(review: EssayReview): EssayReview | null {
  const target = review.target || TARGET_DEFAULT;
  const next = nextLayerFor(review.scores, target);
  // Back to the very first layer only when the last scoring listed something there (the position, or a part of the prompt).
  const at = next === 2 && review.problems?.some((x) => layerOfKind(x.kind) === 1) ? 1 : next;
  if (!at || !review.cascade) return null;
  const open = (n: number) => n >= at && (LAYER_CRITS[n] || []).some((c) => review.scores[c] < target);
  return { ...review, cascade: { ...review.cascade, layer: at, news: [], reread: undefined, pass: (review.cascade.pass || 1) + 1, done: review.cascade.done.filter((n) => !open(n)) } };
}

export async function requestLayers(spec: PromptSpec, sections: EssayReview['sections'] & {}, drafts: Record<string, string>, chains: Chain[], stance: string, review: EssayReview, fixed?: FixedPlace[], onProgress?: (r: EssayReview) => void, again = false, /** After the last layer: the comments are led by what the scores say is still missing. */ goOn = false): Promise<EssayReview> {
  const target = review.target || TARGET_DEFAULT;
  const secs = sections as unknown as EssaySection[];
  const base = reviewBody(spec, secs, drafts, chains, stance, target);
  let ticket = review.ticket, rounds = review.rounds, capped = review.capped, maxRounds = review.maxRounds;
  const done = new Set(review.cascade?.done || []);
  // Fixes that "Kiểm tra" passed stay passed: they are kept for every later round of the grading, told to the AI as done, and no new comment may reopen those very words.
  const pass = review.cascade?.pass || 1;
  const newlySettled: SettledFix[] = (fixed || []).flatMap((f) => (f.settled ? [{ ...f.settled, before: f.before, after: f.after, pass, ...(f.settled.layer <= 3 && passedBefore(f.before, review.cascade?.settled || []) ? { again: true } : {}) }] : []));
  const settled: SettledFix[] = [...(review.cascade?.settled || []), ...newlySettled.filter((n) => !(review.cascade?.settled || []).some((o) => o.layer === n.layer && o.before === n.before && o.after === n.after))].slice(-60);
  const news: number[] = [];
  const notes: Record<number, { label: string; text: string; before?: string; after?: string; why?: string }[]> = { ...(review.cascade?.notes || {}) };
  const scores: BandScores = { ...review.scores };
  const key = draftsKey(drafts);
  // The layers never score: the essay is scored when it is handed in and once all layers are done (requestRescore), or when the student asks for it.
  // Scored after every layer, one essay got 16 readings and its bands went up and down between them (23/12/2026).
  const real = !!review.cascade?.real && key === review.key;
  const repeats = repeatsInBodies(base.sections);
  /** The weak places the scoring listed that are still open and belong to one layer: this list leads the whole round. A sentence that already passed is left out: for the ideas (layers 1 to 3) or for how it connects (layer 4), each on its own. */
  const weak = placesOfGaps(openProblems(review.problems, undefined, drafts), review.criteria, (['tr', 'cc', 'lr', 'gra'] as const).filter((c) => scores[c] < target), drafts);
  const passedIn = (n: number, x: { sectionId: string; quote: string }) => closedFor(n, x, settled, pass, drafts[x.sectionId] || '');
  const listedFor = (n: number) => oncePerParagraph(weak)
    .filter((x) => layerOfKind(x.kind) === n && (x.gap || !asksWhyAgain(x, x.note, drafts[x.sectionId] || '')) && (!passedIn(n, x) || (!!x.gap && n <= 3)))
    // The score card says the idea of a passed sentence still stops short: that sentence is not asked about again, the student adds one after it.
    .map((x) => (passedIn(n, x) ? { ...x, after: true } : x));
  /** Whether a layer has work: its criterion is below the target and the list names something for it. When nothing at all was found about the ideas this time and they are still below it, layer 3 reads them once, so there is always a next step. */
  const skip = (n: number) => {
    if (n === 5) return scores.lr >= target && scores.gra >= target;
    // A sentence that stands in the essay twice still has to go, whatever the band. The first time through, Coherence also catches what the new sentences broke.
    if (n === 4) return !repeats.length && scores.cc >= target;
    if (scores.tr >= target) return true;
    if (!review.problems) return false; // a grading from before the list
    return !listedFor(n).length && !(n === 1 && (review.misread || review.missed)) && !(n === 3 && !worked);
  };
  const finish = (layer: number, groups: EssayReview['groups']): EssayReview => {
    return { ...review, key, groups, scores: { ...scores }, ticket, rounds, capped, maxRounds, sections: gradedSections(secs, drafts), rescore: undefined, loading: undefined, cascade: { layer, real, ...keepScored(review, real), ...(pass > 1 ? { pass } : {}), ...(reread.length ? { reread } : {}), done: [...done].sort(), news: [...news], notes, ...(settled.length ? { settled } : {}), original: review.cascade?.original, first: review.cascade?.first } };
  };
  const changed = changedSentences(review.sections as { id: string; label?: string; text: string }[] | undefined, drafts);
  let layer = Math.min(Math.max(review.cascade?.layer || 1, 1), LAYER_COUNT);
  // The comments the student has just fixed are kept, round after round, to be read again and to explain the final essay.
  const had = review.groups.filter((g) => ((LAYER_CRITS[layer] || []) as string[]).includes(g.id)).flatMap((g) => g.items).map((it) => { const f = fixed?.find((x) => x.before === it.quote) || changed.find((x) => x.after && it.quote && (x.before === it.quote || x.before.includes(it.quote))); return { label: it.label || '', text: it.text.replace(/\*\*/g, ''), ...(f && f.after && f.after !== f.before ? { before: f.before, after: f.after, ...('settled' in f && f.settled?.reply ? { why: f.settled.reply } : {}) } : {}) }; }).filter((x) => x.text);
  if (had.length) notes[layer] = mergeNotes(notes[layer], had);
  const worked = layer <= 3 && had.length > 0;
  const reread = [...(review.cascade?.reread || [])];
  // Every comment of the layer was passed by "Kiểm tra": it is done, and the essay goes on to the next one without paying for the same reading again.
  let force = false;
  if (!again && !goOn && fixed?.length && layer <= 4) {
    const comments = review.groups.filter((g) => ((LAYER_CRITS[layer] || []) as string[]).includes(g.id)).reduce((n, g) => n + g.items.length, 0);
    if (layerClosed({ layer, comments, fixed, changed, reread })) { done.add(layer); news.push(layer); layer++; }
    else if (comments && !reread.includes(layer)) { reread.push(layer); force = true; }
  }
  for (; layer <= LAYER_COUNT; layer++) {
    const second = force; force = false;
    // A layer with nothing to do needs no call.
    if (!second && skip(layer)) { done.add(layer); continue; }
    const started = await postAi<{ ticket?: string; rounds?: number; capped?: boolean; max?: number }>('essay-review', { ...base, layer, part: 'start', prevTicket: ticket, ...(again && layer === 5 ? { again: true } : {}), ...(fixed?.length && layer === (review.cascade?.layer || 1) ? { fixed: fixed.slice(0, 40) } : {}) });
    if (!started.ticket) throw new AiRequestError('bad_output');
    ticket = started.ticket; rounds = started.rounds; capped = started.capped; maxRounds = started.max;
    // Every layer knows the essay as first graded and what the earlier layers already fixed (so it neither raises them again nor undoes them).
    const past = Object.entries(notes).filter(([n]) => Number(n) < layer).flatMap(([n, list]) => list.filter((x) => x.before && x.after).map((x) => ({ layer: Number(n), label: x.label, before: x.before!, after: x.after! }))).slice(0, 40);
    // The scoring of this very text listed its weak places by type: this layer comments on the ones that are its own, so the card and the comments never disagree
    // (the card named a weak example while the layers found nothing to fix, 23/12/2026). A sentence that already passed is left out.
    const listed = listedFor(layer);
    // A sentence that passed in an earlier time through and that the last scoring found something in: open once more, so it is not told to the AI as done.
    const shut = settled.filter((f) => !(layer <= 3 && f.layer <= 3 && listed.some((x) => !x.after && onPassed(x.quote, f.after, drafts[x.sectionId] || ''))));
    // Read before (a second time through the layers, or this layer once more): only the listed places and what the student has just changed.
    const narrow = layer <= 4 && (second || pass > 1) && (listed.length > 0 || changed.length > 0);
    // The comments this layer gave last round (the student has just acted on them): it must not contradict itself.
    const earlier = layer === (review.cascade?.layer || 1) ? review.groups.filter((g) => ((LAYER_CRITS[layer] || []) as string[]).includes(g.id)).flatMap((g) => g.items).map((it) => ({ label: it.label || '', quote: it.quote || '', text: it.text.replace(/\*\*/g, '').slice(0, 400) })).slice(0, 40) : [];
    const body = { ...base, layer, ...(narrow ? { narrow } : {}), ...(earlier.length ? { earlier } : {}), ...(changed.length ? { changed } : {}), ...(past.length ? { past } : {}), ...(shut.length && !(layer === LAYER_COUNT && pass > 1) ? { settled: shut.slice(-40) } : {}), ...(review.cascade?.original ? { original: review.cascade.original } : {}), ...(fixed?.length && layer === (review.cascade?.layer || 1) ? { fixed: fixed.slice(0, 40) } : {}) };
    const own = (part: string) => listed.filter((x) => part === 'flow' || errorType(x.kind)?.crit === part);
    const ask = (part: string) => postAiStream('essay-review', { ...body, part, ticket, ...(own(part).length ? { problems: own(part) } : {}), ...(layer === LAYER_COUNT && !earlier.length ? { advice: adviceOfScores(review.criteria as never, [part]) } : {}) }).then(({ text, stop }) => {
      try { return parseReply<Record<string, unknown>>(plainWords(stripStray(text)), stop, needs(part)); } catch { throw new AiRequestError('bad_output'); }
    });
    const call = (part: string) => retried(() => ask(part));
    const found: Record<string, ReviewItem[]> = {};
    if (layer <= 4) {
      const crit = layer === 4 ? 'cc' : 'tr';
      Object.assign(found, split([crit], await call('flow'), base.sections, base.chains));
    } else {
      const parts = (['lr', 'gra'] as const).filter((c) => scores[c] < target);
      const got = await Promise.allSettled(parts.map((c) => call(c).then((out) => split([c], out, base.sections, base.chains))));
      // A failed part is an error for the whole layer: it is not done until both parts have answered.
      for (const g of got) { if (g.status === 'rejected') throw g.reason; Object.assign(found, g.value); }
      for (const c of parts) found[c] = keepInLayer5(c, found[c] || [], settled.map((x) => x.after), earlier.length > 0, own(c).map((x) => x.quote), pass > 1);
    }
    const crits: string[] = LAYER_CRITS[layer];
    // A rewrite that passed is closed for this layer: a new comment on those very words (still in the essay as the student wrote them) is dropped.
    // One that passed in an earlier layer may still get a word on how it connects, but it is never cut or written away again.
    const locked = layer <= 4 ? shut.filter((x) => x.after.trim().length > 8) : [];
    // Layers 1 to 3 all ask about the ideas, so a sentence passed in one of them is not asked about again in another.
    const inLocked = (it: ReviewItem) => !!it.quote && locked.some((x) => onPassed(it.quote!, x.after, drafts[it.sectionId || ''] || '') && (x.layer === layer || (layer <= 3 && x.layer <= 3) || undoes(it, x.after.trim())));
    // Passed, but another sentence has changed since and it no longer fits: "The first boy's parents" stayed after the two boys were gone (23/12/2026).
    const stale = (it: ReviewItem) => changed.some((c) => c.after && it.quote && !c.after.includes(it.quote) && !it.quote.includes(c.after)) && /^chưa khớp với chỗ vừa sửa/i.test(it.label || '');
    const addsAfter = (it: ReviewItem) => !!it.add && listed.some((x) => x.after && !!it.quote && (it.quote.includes(x.quote) || x.quote.includes(it.quote)));
    for (const c of crits) found[c] = (found[c] || []).filter((it) => (!inLocked(it) || addsAfter(it) || stale(it)) && !(layer <= 4 && !listed.some((x) => !!it.quote && it.quote.includes(x.quote)) && asksWhyAgain(it, (it.label || '') + ' ' + (it.how || ''), drafts[it.sectionId || ''] || '')));
    if (narrow) for (const c of crits) found[c] = found[c].filter((it) => inScope(it, listed, changed) || /^chưa khớp với chỗ vừa sửa/i.test(it.label || ''));
    if (layer === 4) for (const c of crits) found[c] = oncePerParagraph(found[c]);
    // The same sentence twice is found by code: the AI passed it over more than once.
    if (layer === 3 || layer === 4) for (const [i, x] of repeats.entries()) {
      const c = crits[0];
      if (found[c].some((it) => it.sectionId === x.sectionId && it.quote && !it.add && (it.quote.includes(x.quote) || x.quote.includes(it.quote)))) continue;
      const sec = secs.find((s) => s.id === x.sectionId);
      found[c].push({ key: c + 'rep' + i, sectionId: x.sectionId, where: sec?.label || '', word: x.quote, quote: x.quote, label: 'Câu này có hai lần trong bài', cut: true, snap: drafts[x.sectionId] || '', text: 'Câu này đã đứng ở một chỗ khác trong thân bài rồi, gần như y nguyên. Người chấm đọc lại lần thứ hai sẽ thấy ý không đi tiếp.\n\nGHI NHỚ: Mỗi câu trong bài phải nói thêm được một điều mới.', how: 'bỏ câu này, hoặc viết một câu khác nói tiếp ý ngay trước nó nha' });
    }
    if (crits.some((c) => found[c].length)) {
      return finish(layer, CRITERIA.map(([id, title]) => ({ id, title, items: crits.includes(id) ? found[id] : [] })));
    }
    // Nothing left in this layer: it is done.
    done.add(layer); news.push(layer);
    onProgress?.(finish(Math.min(layer + 1, LAYER_COUNT + 1), CRITERIA.map(([id, title]) => ({ id, title, items: [] }))));
  }
  return finish(LAYER_COUNT + 1, CRITERIA.map(([id, title]) => ({ id, title, items: [] })));
}

/** "Tổng hợp những thứ cần nhớ": the AI's summary of the comments of every grading of the essay. */
export async function requestEssayRecap(promptText: string, notes: { crit: string; label: string; text: string; quote: string; fix: string; times: number }[]) {
  const out = await postAi<{ things: { crit: 'tr' | 'cc' | 'lr' | 'gra'; title: string; note: string; bad: string; good: string }[] }>('essay-recap', { prompt: promptText, notes });
  if (!Array.isArray(out.things) || !out.things.length) throw new AiRequestError('bad_output');
  return { at: Date.now(), things: out.things.map((t) => ({ ...t, title: plainWords(t.title || ''), note: plainWords(t.note || '') })) };
}

/** Chấm theo 5 tầng: the essay finished every layer but is under the minimum length; returns sentences to put after existing ones. */
export async function requestLengthen(promptText: string, sections: { id: string; label: string; text: string }[], need: number) {
  const out = await postAi<{ adds: { section: string; after: string; text: string }[] }>('essay-extra', { kind: 'lengthen', prompt: promptText, sections, need });
  if (!Array.isArray(out.adds)) throw new AiRequestError('bad_output');
  return out.adds;
}

/** Chấm theo 5 tầng: a few words on what changed at each place that differs between the first and the last version. */
export async function requestChangeExplain(changes: { i: number; before: string; after: string; labels: string[] }[]) {
  const out = await postAi<{ items: { i: number; text: string }[] }>('essay-extra', { kind: 'explain', changes });
  if (!Array.isArray(out.items)) throw new AiRequestError('bad_output');
  return Object.fromEntries(out.items.map((x) => [x.i, x.text])) as Record<number, string>;
}

/**
 * Asks again for the comments that failed, under the review's ticket: "flow" for TR and CC together (or "tr" / "cc" on a
 * review made before "flow"), "lr", "gra". Returns the comments per criterion.
 */
export async function retryEssayPart(review: EssayReview, spec: PromptSpec, sections: EssaySection[], drafts: Record<string, string>, chains: Chain[], stance: string, part: string): Promise<Record<string, ReviewItem[]>> {
  const body = reviewBody(spec, sections, drafts, chains, stance, review.target || TARGET_DEFAULT);
  const { text, stop } = await postAiStream('essay-review', { ...body, part, ticket: review.ticket, advice: adviceOfScores(review.criteria as never, part === 'flow' ? ['tr', 'cc'] : [part]) });
  let out: Record<string, unknown>;
  try { out = parseReply<Record<string, unknown>>(plainWords(stripStray(text)), stop, needs(part)); } catch { throw new AiRequestError('bad_output'); }
  const crits = part === 'flow' ? ['tr', 'cc'] : [part];
  const others = review.groups.filter((g) => !crits.includes(g.id)).flatMap((g) => g.items);
  const got = split(crits, out, body.sections, body.chains);
  return Object.fromEntries(crits.map((c) => [c, got[c].filter((it) => !others.some((o) => overlaps(o, it)))]));
}
