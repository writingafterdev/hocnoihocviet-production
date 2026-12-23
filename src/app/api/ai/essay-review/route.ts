import { errorType } from '@/lib/error-types';
import { MIN_ESSAY_WORDS, MIN_LAYER_WORDS } from '@/lib/ai/config';
import { aiErrorResponse } from '@/lib/ai/errors';
import { askStream, warmCache } from '@/lib/ai/ask';
import { claimTicket, isFreeAccount, ownsTicket, refundTicket, startTicket } from '@/lib/ai/quota';
import { essayCall, essayFingerprint, essayWarm, type Advice, type Goal, type Recon, type SectionIn, type UnifyThread, type Was } from '@/lib/ai/essay-review';
import { getCachedReview, putCachedReview } from '@/lib/db/review-cache';
import { readAiRequest } from '@/lib/ai/http';
import { json } from '@/lib/http';
import { getAdmin } from '@/lib/admin';
import { CRITERIA } from '@/core/essay/criteria';
import type { Chain } from '@/core/chain/types';

const validSections = (s: unknown): s is SectionIn[] =>
  Array.isArray(s) && s.length >= 1 && s.length <= 12 && s.every((x) => x && typeof x.id === 'string' && typeof x.label === 'string' && typeof x.text === 'string' && x.text.length <= 8000);

// "flow" writes the TR and CC comments together; "tr" and "cc" alone stay for retrying reviews made before it.
const PARTS = ['scores', 'sample', 'better', 'polish', 'compare', 'flow', 'unify', 'reconcile', ...CRITERIA.map(([id]) => id)];

/** The threads a "unify" part rewrites: a few dozen sentences, each with its comments, all short. */
const str = (v: unknown, n: number) => typeof v === 'string' && v.length <= n;
const validThreads = (t: unknown): t is UnifyThread[] =>
  Array.isArray(t) && t.length >= 1 && t.length <= 40 && t.every((x) => x && str(x.id, 80) && str(x.sentence, 1200) && Array.isArray(x.reasons) && x.reasons.length >= 1 && x.reasons.length <= 8
    && x.reasons.every((r: Record<string, unknown>) => r && ['tr', 'cc', 'lr', 'gra'].includes(String(r.crit)) && str(r.label, 160) && str(r.text, 900) && (r.word === undefined || str(r.word, 400)) && (r.fix === undefined || str(r.fix, 900))));

/** The lengths the prompt needs (the browser sends them already cut; this only guards the size of the call). */
const clipRecon = (r: Recon): Recon => {
  const c = <T extends { quote: string; text: string; fix?: string }>(x: T): T => ({ ...x, quote: x.quote.slice(0, 400), text: x.text.slice(0, 600), ...(x.fix ? { fix: x.fix.slice(0, 600) } : {}) });
  return { history: r.history.slice(-60).map(c), now: r.now.slice(0, 60).map(c) };
};
const validRecon = (x: unknown): x is Recon => {
  const r = x as Recon;
  const ok = (a: unknown, max: number, withId: boolean) => Array.isArray(a) && a.length <= max && a.every((i: Record<string, unknown>) => i && ['tr', 'cc', 'lr', 'gra'].includes(String(i.crit)) && str(i.quote, 3000) && str(i.text, 6000) && (i.fix === undefined || str(i.fix, 6000)) && (!withId || str(i.id, 20)));
  return !!r && ok(r.history, 60, false) && ok(r.now, 60, true);
};

/** "compare": the last scored version, the sentences changed since, and the criteria that came out lower; null when it isn't usable. */
function wasOf(raw: unknown): Was | null {
  const w = raw as { sections?: unknown; changed?: unknown; drops?: unknown } | null;
  if (!w || typeof w !== 'object' || !validSections(w.sections) || !Array.isArray(w.drops)) return null;
  const drops = (w.drops as Record<string, unknown>[]).slice(0, 4).filter((d) => d && ['tr', 'cc', 'lr', 'gra'].includes(String(d.crit)) && Number(d.was) >= 1 && Number(d.was) <= 9 && Number(d.now) >= 1 && Number(d.now) < Number(d.was))
    .map((d) => ({ crit: String(d.crit), was: Number(d.was), now: Number(d.now), why: String(d.why || '').slice(0, 600) }));
  if (!drops.length) return null;
  const changed = (Array.isArray(w.changed) ? (w.changed as Record<string, unknown>[]) : []).slice(0, 40).filter((x) => x && typeof x === 'object').map((x) => ({ section: String(x.section || '').slice(0, 40), before: String(x.before || '').slice(0, 600), after: String(x.after || '').slice(0, 600) }));
  return { sections: w.sections, changed, drops };
}

/** The target band (7–9, default 8) and the last scores on a Viết lại, from the browser; anything else is ignored. */
function goalOf(target: unknown, prev: unknown): Goal {
  const t = Math.round(Number(target));
  const p = prev as Record<string, unknown> | null;
  const ok = !!p && typeof p === 'object' && ['tr', 'cc', 'lr', 'gra'].every((k) => Number.isFinite(Number(p[k])) && Number(p[k]) >= 1 && Number(p[k]) <= 9);
  return { target: t >= 6 && t <= 9 ? t : 8, prev: ok ? { tr: Number(p.tr), cc: Number(p.cc), lr: Number(p.lr), gra: Number(p.gra) } : null };
}

/**
 * "Nộp bài" (and each Viết lại), in parts: part "start" takes one use of the allowance and returns a ticket (a Viết lại
 * sends the last grading's ticket as `prevTicket`, and its first rounds are free); then "scores" is sent, and once it lands "flow", "lr" and "gra"
 * are sent in parallel with that ticket (each with the score card's advice for its criteria), each claimable once. Each part returns the AI's raw event stream; the browser
 * assembles the review.
 *
 * The same essay always gets the same review: "start" first looks the essay up by its fingerprint and, when it was graded
 * before, returns that review (`cached`) without taking a use; once the browser has a complete review it sends it back as
 * part "save" (with the grading's ticket) to be kept under that fingerprint.
 */
/** The score card's advice for the comment calls, cut to size: only the four criteria, text only. */
function adviceOf(raw: unknown): Advice | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: Advice = {};
  for (const c of ['tr', 'cc', 'lr', 'gra'] as const) {
    const a = (raw as Record<string, { gap?: unknown; next?: unknown; why?: unknown } | undefined>)[c];
    if (a && typeof a === 'object') out[c] = { gap: typeof a.gap === 'string' ? a.gap.trim().slice(0, 700) : '', next: typeof a.next === 'string' ? a.next.trim().slice(0, 700) : '', why: typeof a.why === 'string' ? a.why.trim().slice(0, 700) : '' };
  }
  return Object.keys(out).length ? out : undefined;
}

export async function POST(request: Request) {
  const r = await readAiRequest<{ promptId: string; chains: Chain[]; stance: string; sections: SectionIn[]; part?: string; ticket?: string; prevTicket?: string; target?: number; prev?: unknown; fixed?: unknown; review?: unknown; recon?: unknown; threads?: unknown }>(request);
  if (r instanceof Response) return r;
  const { sections, chains, stance, part, ticket, prevTicket } = r.body;
  const goal = goalOf(r.body.target, r.body.prev);
  // Chấm theo 5 tầng (Pro): a call about one layer (1–5). A free account only gets the overall grading.
  const layer = Math.round(Number((r.body as { layer?: unknown }).layer));
  const layered = layer >= 1 && layer <= 5;
  if (layered) {
    if (await isFreeAccount(r.userId).catch(() => true)) return json({ error: 'pro_only' }, 403);
    goal.layer = layer;
  }
  const must = (r.body as { must?: unknown }).must;
  if (Array.isArray(must)) goal.must = must.filter((c): c is string => c === 'tr' || c === 'cc' || c === 'lr' || c === 'gra').slice(0, 4);
  if (Array.isArray(r.body.fixed)) goal.fixed = (r.body.fixed as { before?: unknown; after?: unknown }[]).slice(0, 40).filter((x) => typeof x?.before === 'string' && typeof x?.after === 'string').map((x) => ({ before: String(x.before).slice(0, 300), after: String(x.after).slice(0, 300) }));
  if (layered) {
    const past = (r.body as { past?: unknown }).past;
    if (Array.isArray(past)) goal.past = (past as { layer?: unknown; label?: unknown; before?: unknown; after?: unknown }[]).slice(0, 40).filter((x) => typeof x?.before === 'string' && typeof x?.after === 'string').map((x) => ({ layer: Math.round(Number(x.layer)) || 0, label: String(x.label || '').slice(0, 80), before: String(x.before).slice(0, 300), after: String(x.after).slice(0, 300) }));
    const earlier = (r.body as { earlier?: unknown }).earlier;
    if (Array.isArray(earlier)) goal.earlier = (earlier as { label?: unknown; quote?: unknown; text?: unknown }[]).slice(0, 40).filter((x) => typeof x?.text === 'string').map((x) => ({ label: String(x.label || '').slice(0, 80), quote: String(x.quote || '').slice(0, 300), text: String(x.text).slice(0, 400) }));
    const changed = (r.body as { changed?: unknown }).changed;
    if (Array.isArray(changed)) goal.changed = (changed as { section?: unknown; before?: unknown; after?: unknown }[]).slice(0, 40).filter((x) => typeof x?.before === 'string' && typeof x?.after === 'string').map((x) => ({ section: String(x.section || '').slice(0, 40), before: String(x.before).slice(0, 300), after: String(x.after).slice(0, 300) }));
    const settled = (r.body as { settled?: unknown }).settled;
    if (Array.isArray(settled)) goal.settled = (settled as { layer?: unknown; label?: unknown; problem?: unknown; before?: unknown; after?: unknown; reply?: unknown }[]).slice(0, 40).filter((x) => typeof x?.after === 'string' || typeof x?.before === 'string').map((x) => ({ layer: Math.round(Number(x.layer)) || 0, label: String(x.label || '').slice(0, 80), problem: String(x.problem || '').slice(0, 300), before: String(x.before || '').slice(0, 300), after: String(x.after || '').slice(0, 300), reply: String(x.reply || '').slice(0, 200) }));
    const problems = (r.body as { problems?: unknown }).problems;
    if (Array.isArray(problems)) goal.problems = (problems as { kind?: unknown; sectionId?: unknown; quote?: unknown; note?: unknown; gap?: unknown; after?: unknown }[]).slice(0, 50).filter((x) => errorType(x?.kind) && typeof x?.quote === 'string').map((x) => ({ kind: String(x.kind), sectionId: String(x.sectionId || '').slice(0, 40), quote: String(x.quote).slice(0, 300), note: String(x.note || '').slice(0, 700), ...(x.gap === true ? { gap: true } : {}), ...(x.after === true ? { after: true } : {}) }));
    goal.narrow = (r.body as { narrow?: unknown }).narrow === true;
    const sample = (r.body as { sample?: unknown }).sample;
    if (typeof sample === 'string' && sample.trim()) goal.sample = sample.slice(0, 6000);
    const original = (r.body as { original?: unknown }).original;
    if (typeof original === 'string') goal.original = original.slice(0, 6000);
  }
  if (!validSections(sections) || !sections.some((s) => s.text.trim())) return json({ error: 'invalid' }, 400);
  // An essay under the minimum is turned away before any AI is used, whichever part asks (not only the scores: the other parts can't be used to get comments on a short text).
  if (sections.reduce((n, s) => n + (s.text.trim() ? s.text.trim().split(/\s+/).length : 0), 0) < (layered && part !== 'scores' ? MIN_LAYER_WORDS : MIN_ESSAY_WORDS)) return json({ error: 'invalid' }, 400);
  const st = String(stance || '').slice(0, 400);
  try {
    const hash = await essayFingerprint(r.prompt.id, goal.target, sections, Array.isArray(chains) ? chains : [], st);
    if (part === 'save') {
      const rv = r.body.review as { scores?: unknown; groups?: unknown; failed?: unknown } | null;
      if (typeof ticket !== 'string' || !rv || typeof rv !== 'object' || !rv.scores || !Array.isArray(rv.groups) || rv.failed) return json({ error: 'invalid' }, 400);
      if (!(await ownsTicket(r.userId, ticket.slice(0, 64)))) return json({ error: 'invalid' }, 403);
      return json({ saved: await putCachedReview(r.userId, hash, rv) });
    }
    if (part === 'start') {
      // An admin's essay is always graded again (no stored review), so the same essay can be tried on different models.
      const admin = await getAdmin(request).catch(() => null);
      // A call about one layer is never answered from a stored review (that one is the overall grading of the same essay).
      const cached = admin || layered ? null : await getCachedReview(r.userId, hash).catch(() => null);
      if (cached) return json({ cached });
      const t = await startTicket(r.userId, 'essay', typeof prevTicket === 'string' ? prevTicket.slice(0, 64) : undefined, r.prompt.id, layer === 5 && (r.body as { again?: unknown }).again === true);
      // Write the shared prompt + essay to the cache (about a second) before the browser sends the parts at once.
      if (!(await isFreeAccount(r.userId).catch(() => true))) await warmCache(essayWarm(r.prompt, sections, chains, st, goal));
      return json({ ticket: t.id, rounds: t.rounds, capped: t.capped, max: t.max });
    }
    if (!PARTS.includes(part) || typeof ticket !== 'string') return json({ error: 'invalid' }, 400);
    // The comments from the band 8 version and the word-and-grammar pass after them are Pro only (the "layer" of the call is what turns a free account away).
    if ((part === 'sample' || part === 'better' || part === 'polish') && !layered) return json({ error: 'pro_only' }, 403);
    if (part === 'better' && !goal.sample) return json({ error: 'invalid' }, 400);
    if (part === 'unify' && !validThreads(r.body.threads)) return json({ error: 'invalid' }, 400);
    if (part === 'reconcile' && !validRecon(r.body.recon)) return json({ error: 'invalid' }, 400);
    const was = part === 'compare' ? wasOf((r.body as { was?: unknown }).was) : null;
    if (part === 'compare' && !was) return json({ error: 'invalid' }, 400);
    if (!(await claimTicket(r.userId, ticket, part))) return json({ error: 'invalid' }, 403);
    // The reply is streamed to the browser as it is written (a long reply must stream, or the provider's
    // gateway drops it after about 100 s); the browser parses it.
    try {
      console.log('ai_part', part);
      const muse = true;
      // Pro grading and comments: Vilao alone (see askStream; the owner's decision, 23/12/2026).
      const vilao = true;
      // A free account's grading (the overall band and comment) is Vilao alone: no Muse, no Gemini.
      // Admin only: a model chosen above the grading button (to compare models on the same essay). Anyone else's choice is ignored.
      const asked = (r.body as { model?: unknown }).model;
      const trial = typeof asked === 'string' && ['mistral-nano', 'vilao', 'muse-glimmer', 'deepseek'].includes(asked) && (await getAdmin(request).catch(() => null)) ? asked : '';
      const vilaoOnly = trial === 'vilao' || (!trial && (await isFreeAccount(r.userId).catch(() => true)));
      return await askStream({ userId: r.userId, ...(part === 'scores' ? { onFail: () => refundTicket(r.userId, ticket, 2) } : {}), label: part, ref: typeof ticket === 'string' ? ticket.slice(0, 64) : '', ...essayCall(part, r.prompt, sections, chains, st, goal, part === 'unify' ? (r.body.threads as UnifyThread[]) : undefined, part === 'reconcile' ? clipRecon(r.body.recon as Recon) : undefined, adviceOf((r.body as { advice?: unknown }).advice), was || undefined), muse, vilao, vilaoOnly, ...(trial && trial !== 'vilao' ? { trialModel: trial } : {}) });
    } catch (err) {
      // Without scores there is no review: give the use back. (A stream that breaks later: onFail.)
      if (part === 'scores') await refundTicket(r.userId, ticket).catch(() => {});
      throw err;
    }
  } catch (err) {
    return aiErrorResponse(err, { route: 'essay-review/' + String(part), userId: r.userId });
  }
}
