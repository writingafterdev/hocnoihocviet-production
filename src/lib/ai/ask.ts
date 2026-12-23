/**
 * Every AI call goes through here, down this order until one answers:
 * 1. Gemini's free tier (providers/gemini.ts), time-limited when a paid route is set;
 * 2. calls marked `budget`: GLM (providers/glm.ts);
 * 3. Claude (providers/claude.ts), directly or through OpenRouter.
 * Each call takes one use of the student's daily allowance (quota.ts), refunded when it fails.
 */
import { parseReply } from './json';
import { FREE_MS, MODEL, TIMEOUT_MS, type AiKind } from './config';
import { AiError } from './errors';
import { configured, env } from './env';
import { isFreeAccount, recordTokens, reserve } from './quota';
import { systemText } from './system';
import { callGemini, ESSAY_GRADE_MODELS, geminiKeys, GeminiError, GRADE_MODELS, LITE_GRADE_MODELS, logKindUse } from './providers/gemini';
import { budgetAsk, type Budget } from './providers/glm';
import { callMuse, museConfigured, MUSE_MODEL } from './providers/muse';
import { callVilao, callVilaoChain, firstOfTwo, vilaoConfigured, VILAO_DEFAULT_CHAIN, VILAO_DEFAULT_MODEL, VILAO_SECOND_MODEL, VILAO_TR_NOTE, VILAO_TONE_NOTE } from './providers/vilao';
import { recordTrial } from './providers/cost';
import { streamChain, type Step } from './providers/chain';
import { hasCjk } from './cjk-check';
import { fixCjk } from './providers/cjk';
import { callMessages, isClaude, messagesBody, viaOpenRouter } from './providers/claude';

export interface Ask {
  userId: string;
  kind: AiKind;
  /** Role and output rules for this task; appended after the shared method text. */
  task: string;
  /** The student's work, already serialised. */
  input: string;
  schema?: Record<string, unknown>;
  effort?: 'low' | 'medium' | 'high';
  maxTokens?: number;
  /** false = send only `task` as the system prompt, without the book's method (e.g. the translator). */
  grounded?: boolean;
  /**
   * Instructions that differ between calls sharing the same task and input (e.g. which part of a grading to write).
   * Messages API: sent after the input, uncached, with the JSON shape asked for in the prompt instead of enforced
   * (an enforced shape is part of the cached prefix, so a different one per call would make every call a cache miss).
   * The task and the input are then cached, and every call with the same task and input reads them (see warmCache).
   * Gemini: appended to the task, as before.
   */
  tail?: string;
  /** Gemini: this call lists comments only, so it runs on Flash Lite; without it, grading never uses Lite. */
  lite?: boolean;
  /** Admin only: answer on Muse (providers/muse.ts), with the Gemini route below as the fallback. Ignored when the Muse key isn't set. */
  muse?: boolean;
  /** A Pro account's Task 2 grading (askStream): Vilao alone (providers/vilao.ts), tried twice. Ignored when VILAO_API_KEY isn't set. */
  vilao?: boolean;
  /** A free account's grading: Vilao alone for every part, no Muse or Gemini behind it. */
  vilaoOnly?: boolean;
  /** For the model log (ai_trial): which part of the work this call is, and the grading's ticket, so one review can be traced to the model that wrote each part. */
  label?: string;
  ref?: string;
  /** Runs when every try failed after the reply had started streaming. */
  onFail?: () => Promise<void>;
  /** false = don't take a use from the allowance: the caller already did, via `startTicket` (one essay = several calls). */
  counted?: boolean;
  /**
   * Gemini: how long one model may take before the next is tried. Default: 25 s for short replies (up to 6000 tokens),
   * else half the call's time limit. The strongest (slowest) model goes first only for essay grading (askStream).
   */
  modelCapMs?: number;
  /** Gemini: never fall back to the Flash Lite models (they answer feedback tasks too thinly); 'last': only after every other model failed. */
  noLite?: boolean | 'last';
  /**
   * Try the cheap route (AI_HINT_API_KEY, see budgetAsk) before the main route; on any failure the call goes on to it.
   * An object adds `rules` (extra instructions sent only to the cheap model, after the task) and `check` (a code check of
   * its parsed reply: a non-empty string is why it fails, and the main route answers instead).
   */
  budget?: boolean | Budget;
}

/**
 * The route for a FREE account's jobs other than grading: Gemini alone (its models and keys rotate inside callGemini), asked again and again until one
 * answers or the kind's time limit is up. (OpenCode's free models answer only inside OpenCode, other clients get 403.) Never OpenRouter (Muse, GLM) or Claude, which are for paid accounts. A reply with
 * Chinese, Japanese or Korean characters in it is not repaired (that would take a paid model): it is thrown away and the
 * loop asks again, as it does for a reply that can't be read.
 */
type Route = { name: string; run: (leftMs: number) => Promise<{ text: string; stop: string; model: string; input: number; output: number }> };
export function freeRoutes(e: CloudflareEnv, kind: AiKind, o: { system: string; input: string; maxTokens: number; effort: 'low' | 'medium' | 'high'; noLite?: boolean | 'last'; modelCapMs?: number; only?: readonly string[] }): Route[] {
  const routes: Route[] = [];
  if (geminiKeys(e).length) routes.push({ name: 'gemini', run: async (left) => {
    try { return await callGemini(e, { system: o.system, input: o.input, maxTokens: o.maxTokens, timeoutMs: Math.min(left, TIMEOUT_MS[kind]), effort: o.effort, noLite: o.noLite, modelCapMs: o.modelCapMs, only: o.only as never }); }
    catch (err) { throw err instanceof GeminiError ? new AiError(err.code, err.message) : err; }
  } });
  return routes;
}

async function askFree<T>(e: CloudflareEnv, userId: string, quota: { record: (u: { input: number; output: number }) => Promise<unknown> } | null, kind: AiKind, o: { task: string; input: string; schema?: Record<string, unknown>; grounded: boolean; effort: 'low' | 'medium' | 'high'; maxTokens: number; noLite?: boolean | 'last'; modelCapMs?: number; limitMs?: number }): Promise<T> {
  const system = systemText(o.task, o.schema, o.grounded);
  const routes = freeRoutes(e, kind, { system, input: o.input, maxTokens: o.maxTokens, effort: o.effort, noLite: o.noLite, modelCapMs: o.modelCapMs });
  if (!routes.length) throw new AiError('not_configured');
  const deadline = Date.now() + Math.min(TIMEOUT_MS[kind], o.limitMs ?? TIMEOUT_MS[kind]);
  let lastErr: unknown;
  for (let i = 0; Date.now() < deadline - 4000; i++) {
    const route = routes[i % routes.length];
    if (i > 0 && i % routes.length === 0) await new Promise((ok) => setTimeout(ok, 800));
    const started = Date.now();
    try {
      const r = await route.run(deadline - Date.now());
      if (hasCjk(r.text)) throw new AiError('bad_output', 'cjk');
      let out: T;
      if (!o.schema) { if (r.stop === 'max_tokens') throw new AiError('bad_output', 'max_tokens'); out = r.text.trim() as T; }
      else out = parseReply<T>(r.text, r.stop, (o.schema.required as string[]) || []);
      console.log('ai_call', kind, 'free', r.model, (Date.now() - started) + 'ms', 'in=' + r.input, 'out=' + r.output, 'try=' + (i + 1));
      await logKindUse(e, kind, r.model).catch(() => {});
      await (quota ? quota.record({ input: r.input, output: r.output }) : recordTokens(e.DB, userId, kind, { input: r.input, output: r.output })).catch(() => {});
      return out;
    } catch (err) {
      lastErr = err;
      console.warn('ai_free_retry', kind, route.name, 'try=' + (i + 1), err instanceof Error ? err.message : err);
    }
  }
  throw lastErr instanceof AiError ? lastErr : new AiError('upstream');
}

/**
 * One Claude call grounded in the book. With `schema`, returns the parsed JSON; otherwise the text.
 * Counts against the student's daily allowance (refunded if the call fails).
 */
export async function ask<T = string>({ userId, kind, task, input, schema, effort = 'medium', maxTokens = 16000, grounded = true, counted = true, modelCapMs, noLite, budget }: Ask): Promise<T> {
  const e = await env();
  if (!configured(e)) throw new AiError('not_configured');
  const quota = counted ? await reserve(userId, kind) : null;
  const { DB } = e;
  try {
    // Grading (Task 1 here, Task 2 in askStream) is answered by Muse for everyone: its cost, not a count of requests, is what limits it.
    // Every other job: a free account is answered by Gemini first and by Muse only if Gemini can't (below);
    // a paid one is answered by Muse first.
    const grading = kind === 'essay' || kind === 'task1';
    const free = !grading && await isFreeAccount(userId);
    // Muse is the fallback for the small jobs (Gợi ý, Kiểm tra, Dịch, Sửa câu...) when Gemini can't answer: the GLM and Claude routes come after it.
    // Essay and Task 1 grading have their own routes. Every Muse call logs an ai_cost line.
    let museTried = false;
    const viaMuse = async (): Promise<{ v: T } | undefined> => {
      if (!museConfigured(e) || museTried) return undefined;
      museTried = true;
      try {
        // Thinking is mandatory on Muse; 'low' for the small jobs ('minimal' sometimes spent every token thinking and returned nothing).
        const r = await callMuse(e, { system: systemText(task, schema, grounded), input, maxTokens, timeoutMs: 60_000, effort: 'low', track: { userId, kind } });
        console.log('ai_call', kind, 'muse-fallback', 'in=' + r.input, 'out=' + r.output, r.stop);
        await logKindUse(e, kind, 'muse');
        await (quota ? quota.record({ input: r.input, output: r.output }) : recordTokens(DB, userId, kind, { input: r.input, output: r.output })).catch(() => {});
        if (!schema) { if (r.stop === 'max_tokens') return undefined; return { v: r.text.trim() as T }; }
        return { v: parseReply<T>(r.text, r.stop, (schema.required as string[]) || []) };
      } catch (err) { console.warn('ai_muse_fallback_skip', kind, err instanceof Error ? err.message : err); return undefined; }
    };
    // The small jobs' own provider (Vilao). Grading keeps Muse (viaMuse).
    let vilaoTried = false;
    const viaVilao = async (): Promise<{ v: T } | undefined> => {
      if (!vilaoConfigured(e) || vilaoTried) return undefined;
      vilaoTried = true;
      try {
        const r = await callVilaoChain(e, grading, { system: systemText(task, schema, grounded), input, maxTokens, timeoutMs: grading ? 290_000 : 90_000, track: { userId, kind } });
        console.log('ai_call', kind, 'vilao', 'in=' + r.input, 'out=' + r.output, r.stop);
        await logKindUse(e, kind, 'vilao');
        await (quota ? quota.record({ input: r.input, output: r.output }) : recordTokens(DB, userId, kind, { input: r.input, output: r.output })).catch(() => {});
        if (!schema) { if (r.stop === 'max_tokens') return undefined; return { v: r.text.trim() as T }; }
        return { v: parseReply<T>(r.text, r.stop, (schema.required as string[]) || []) };
      } catch (err) { console.warn('ai_vilao_skip', kind, err instanceof Error ? err.message : err); return undefined; }
    };
    // A paid account's small jobs: Vilao, then Muse. Grading: Muse.
    const viaOwn = grading ? viaMuse : async () => (await viaVilao()) || (await viaMuse());
    // A free account's grading (Task 1 here; Task 2's overall grading in askStream) is answered by Vilao alone: no Gemini (the essay text must not go to its free tier) and no Muse.
    if (grading && await isFreeAccount(userId)) {
      if (!vilaoConfigured(e)) throw new AiError('not_configured');
      const v = await viaVilao();
      if (v) return v.v;
      throw new AiError('upstream');
    }
    // A free account: Gemini first, for as long as the kind's free time (FREE_MS) lasts, then Vilao if Gemini couldn't answer (never Muse, which is for grading). Without a Vilao key Gemini has the whole time limit.
    if (free) {
      const vilaoOn = vilaoConfigured(e);
      try { return await askFree<T>(e, userId, quota, kind, { task, input, schema, grounded, effort, maxTokens, noLite, modelCapMs, limitMs: vilaoOn ? FREE_MS[kind] : undefined }); }
      catch (err) {
        if (!vilaoOn) throw err;
        console.warn('ai_free_to_vilao', kind, err instanceof Error ? err.message : err);
        const v = await viaVilao();
        if (v) return v.v;
        throw err;
      }
    }
    // Paid accounts go straight to their own provider, not behind Gemini: Vilao then Muse (OpenRouter) for the small jobs, Muse for Task 1 grading. Gemini and the rest below only if it can't answer.
    const museFirst = await viaOwn();
    if (museFirst) return museFirst.v;
    // 1. Gemini (Google AI Studio, free tier), rotating through models and keys as each one's allowance runs out. With a
    //    paid key set too, it gets FREE_MS and then the call goes on below; without one, it has the whole time limit.
    const paid = !!e.ANTHROPIC_API_KEY;
    if (geminiKeys(e).length) {
      try {
        const started = Date.now();
        let r;
        try { r = await callGemini(e, { system: systemText(task, schema, grounded), input, maxTokens, timeoutMs: paid || e.AI_HINT_API_KEY ? FREE_MS[kind] : TIMEOUT_MS[kind], effort, noLite, modelCapMs, only: kind === 'essay' || kind === 'task1' ? (paid ? GRADE_MODELS : undefined) : LITE_GRADE_MODELS }); }
        catch (err) { throw err instanceof GeminiError ? new AiError(err.code, err.message) : err; }
        console.log('ai_call', kind, r.model, (Date.now() - started) + 'ms', 'in=' + r.input, 'out=' + r.output, r.stop);
        await logKindUse(e, kind, r.model);
        await recordTrial(DB, { userId, kind, model: r.model, ms: Date.now() - started, ok: true, status: String(r.stop || ''), usd: 0, input: r.input, cached: 0, output: r.output, stop: String(r.stop || '') });
        r.text = await fixCjk(e, kind, r.text);
        await (quota ? quota.record({ input: r.input, output: r.output }) : recordTokens(DB, userId, kind, { input: r.input, output: r.output })).catch(() => {});
        const bad = (why: string) => { console.error('ai_bad_output', kind, r.model, why, r.stop, JSON.stringify(r.text.slice(0, 300))); return new AiError('bad_output', why); };
        if (!schema) { if (r.stop === 'max_tokens') throw bad('max_tokens'); return r.text.trim() as T; }
        try { return parseReply<T>(r.text, r.stop, (schema.required as string[]) || []); }
        catch (err) { throw bad(err instanceof Error ? err.message : 'invalid_json'); }
      } catch (err) {
        const m = await viaOwn();
        if (m) return m.v;
        if (!paid && !(budget && e.AI_HINT_API_KEY)) throw err;
        console.warn('ai_free_fallback', kind, err instanceof Error ? err.message : err);
      }
    } else {
      const m = await viaOwn();
      if (m) return m.v;
    }
    // 2. Calls marked `budget`: the cheap route (GLM), then 3. the paid route (Claude through ANTHROPIC_API_KEY / AI_BASE_URL).
    if (budget && e.AI_HINT_API_KEY) {
      const b = typeof budget === 'object' ? budget : {};
      const glmAt = Date.now();
      const out = await budgetAsk<T>(e, kind, { system: systemText(task, schema, grounded, b.rules ? '\n\n' + b.rules : ''), input, schema, effort, maxTokens, check: b.check }, (u) => recordTokens(DB, userId, kind, u).catch(() => {}));
      if (out !== undefined) { await logKindUse(e, kind, 'glm'); await recordTrial(DB, { userId, kind, model: 'glm', ms: Date.now() - glmAt, ok: true, status: '', usd: 0, input: 0, cached: 0, output: 0, stop: '' }); return out; }
    }
    if (!paid) throw new AiError('upstream', 'no_paid_route');
    const model = e.AI_MODEL || MODEL;
    const claude = isClaude(model);
    const started = Date.now();
    // One plain request, no streaming: the reply arrives as one JSON document, which costs the Worker far less
    // CPU than parsing hundreds of stream events (Workers Free allows 10 ms of CPU per request; waiting is free).
    const msg = await callMessages(e, kind, model, messagesBody(model, viaOpenRouter(e), { task, input, schema, effort, maxTokens, grounded }));
    await logKindUse(e, kind, 'paid');
    await recordTrial(DB, { userId, kind, model, ms: Date.now() - started, ok: true, status: String(msg.stop_reason || ''), usd: 0, input: msg.usage.input_tokens || 0, cached: 0, output: msg.usage.output_tokens || 0, stop: String(msg.stop_reason || '') });
    console.log('ai_call', kind, model, (Date.now() - started) + 'ms', 'in=' + (msg.usage.input_tokens || 0), 'out=' + (msg.usage.output_tokens || 0), msg.stop_reason);
    const used = { input: (msg.usage.input_tokens || 0) + (msg.usage.cache_read_input_tokens || 0) + (msg.usage.cache_creation_input_tokens || 0), output: msg.usage.output_tokens || 0 };
    await (quota ? quota.record(used) : recordTokens(DB, userId, kind, used)).catch(() => {});
    if (msg.stop_reason === 'refusal') throw new AiError('refused');
    const text = await fixCjk(e, kind, (msg.content as { type: string; text?: string }[]).map((b) => (b.type === 'text' ? b.text : '')).join(''));
    const bad = (why: string) => { console.error('ai_bad_output', kind, model, why, msg.stop_reason, 'out=' + (msg.usage.output_tokens || 0), JSON.stringify(text.slice(0, 300))); return new AiError('bad_output', why); };
    if (!schema) {
      if (msg.stop_reason === 'max_tokens') throw bad('max_tokens');
      return text.trim() as T;
    }
    if (msg.stop_reason === 'max_tokens' && claude) throw bad('max_tokens');
    try {
      const out = parseReply<T>(text, msg.stop_reason, (schema.required as string[]) || []);
      // Non-Claude models cap output lower; a long reply can run out near the end and is kept if complete enough.
      if (msg.stop_reason === 'max_tokens') console.warn('ai_truncated_kept', kind, model, 'out=' + (msg.usage.output_tokens || 0));
      return out;
    } catch (err) { throw bad(err instanceof Error ? err.message : 'invalid_json'); }
  } catch (err) {
    if (quota) await quota.refund().catch(() => {});
    if (err instanceof AiError) throw err;
    console.error('ai_call_failed', kind, err);
    throw new AiError('upstream');
  }
}

/**
 * Writes a split call's cached prefix (task + input) without generating anything (max_tokens 0), so calls sent in
 * parallel right after all read it instead of each writing its own copy. Must match those calls' model, effort and
 * thinking settings, which are part of the prefix. Best effort: a failure only means the calls pay full price.
 */
export async function warmCache({ kind, task, input, effort = 'medium', grounded = true }: Pick<Ask, 'kind' | 'task' | 'input' | 'effort' | 'grounded'>) {
  const e = await env();
  if (!configured(e) || geminiKeys(e).length) return;
  const model = e.AI_MODEL || MODEL;
  const started = Date.now();
  try {
    // Never hold the student up for long: after 10 s the parts go anyway (and each pays full price).
    const msg = await Promise.race([
      callMessages(e, kind, model, messagesBody(model, viaOpenRouter(e), { task, input, effort, grounded, tail: '', maxTokens: 0 })),
      new Promise<never>((_, no) => setTimeout(() => no(new Error('warm_timeout')), 10_000)),
    ]);
    console.log('ai_warm', kind, model, (Date.now() - started) + 'ms', 'write=' + (msg.usage.cache_creation_input_tokens || 0), 'read=' + (msg.usage.cache_read_input_tokens || 0));
  } catch (err) {
    console.warn('ai_warm_failed', kind, err instanceof Error ? err.message : err);
  }
}

/**
 * A streamed call whose stream goes to the browser untouched: the Worker only waits for the response to
 * start (no CPU while it streams), and the browser reads the events and parses the JSON. Used for long
 * replies, which must stream: without bytes for about 100 s the provider's gateway drops the request (524).
 * The allowance is taken by the caller (ticket). Token counts aren't recorded: the Worker never reads the reply.
 */
export async function askStream({ userId, kind, task, input, schema, effort = 'medium', maxTokens = 16000, grounded = true, tail, lite, muse, vilao, vilaoOnly, label, ref, trialModel, onFail }: Omit<Ask, 'userId' | 'counted'> & { userId?: string; /** Admin only: answer on this model alone (no fallback), to compare models. */ trialModel?: string }): Promise<Response> {
  const e = await env();
  const system = systemText(task, schema, grounded, tail);
  const TRIAL: Record<string, string> = { 'mistral-nano': 'mistralai/mistral-5-nano', 'muse-glimmer': 'meta/muse-glimmer-1.5', deepseek: 'deepseek/deepseek-v4.1-flash-1214' };
  if (trialModel && TRIAL[trialModel] && museConfigured(e)) {
    const model = TRIAL[trialModel];
    return streamChain(e, kind, [{ name: model, run: async () => ({ ...(await callMuse(e, { system, input, maxTokens, timeoutMs: 200_000, effort: 'low', model, cheapest: trialModel === 'deepseek', track: userId ? { userId, kind, label, ref } : undefined })), model }) }]);
  }
  // vilaoOnly (a free account's grading): every part, the scores too, on Vilao alone; without its key the grading is not available.
  if (vilaoOnly && !vilaoConfigured(e)) throw new AiError('not_configured');
  // Every part gets the voice reminder; Task Response is judged in the scores and in the ideas/flow comments, so those two also get the extra check.
  const vsystem = system + (label === 'better' ? '' : VILAO_TONE_NOTE) + (label === 'scores' || label === 'flow' ? VILAO_TR_NOTE : '');
  const steps: Step[] = [];
  // The owner's decision, 23/12/2026: grading runs on Vilao alone, with no Muse or Gemini behind it, so all scores come from one model (free and Pro alike). An empty reply is a hiccup of
  // the gateway, so a second Vilao try follows, and the browser sends the whole request once more (`retried` in scoring.ts) before the student sees an error.
  // The long parts (scores, ideas and flow) run on chim, the short ones (vocabulary, grammar) on the token-billed one. See firstOfTwo for the two tries.
  if ((vilao || vilaoOnly) && userId && vilaoConfigured(e)) {
    const flat = VILAO_DEFAULT_CHAIN[0], first = label === 'lr' || label === 'gra' || label === 'compare' ? VILAO_DEFAULT_MODEL : flat;
    // Time is counted from the start, so the second try also ends inside the browser's 320 s.
    const until = Date.now() + 300_000;
    const via = (model: string) => callVilao(e, { system: vsystem, input, maxTokens, timeoutMs: Math.max(until - Date.now(), 1000), model, track: { userId, kind, label, ref } });
    const vsteps: Step[] = [{ name: 'vilao ' + first, run: () => firstOfTwo((n) => {
      if (n) console.log('ai_second_try', kind, label);
      return via(n ? (first === flat ? VILAO_SECOND_MODEL : flat) : first);
    }) }];
    console.log('ai_steps', kind, vsteps.map((x) => x.name).join(' > '));
    return streamChain(e, kind, vsteps, onFail);
  }
  // Muse gets one more try when it fails (a Muse call is cheap); there is no Haiku after it (it cost about 7 times a Muse call).
  // Vocabulary and grammar comments think the least (minimal), 18/12/2026: they are the slowest parts and mostly spot errors.
  const askMuse = () => callMuse(e, { system, input, maxTokens, timeoutMs: 200_000, effort: label === 'lr' || label === 'gra' ? 'minimal' : 'low', track: userId ? { userId, kind, label, ref } : undefined });
  const museStep: Step = { name: MUSE_MODEL, run: async () => ({ ...(await askMuse().catch((err) => { console.warn('ai_muse_retry', kind, err instanceof Error ? err.message : err); return askMuse(); })), model: MUSE_MODEL }) };
  // Grading goes to Muse alone for everyone (Gemini's comments were too weak, 12/2026). Without the Muse key the old route stays.
  const museKey = museConfigured(e);
  if (museKey) steps.push(museStep);
  // When Muse fails (it retries once; a reply it can't clean of Chinese counts as a failure), Gemini answers that part instead of the part going missing. Its comments are weaker, so it is only the second try.
  if (museKey && geminiKeys(e).length) steps.push({ name: 'gemini', run: () => callGemini(e, { system, input, maxTokens, timeoutMs: FREE_MS[kind], effort, only: lite ? LITE_GRADE_MODELS : ESSAY_GRADE_MODELS }) });
  // Scores and ideas/flow: 3.6 Flash. Vocabulary and grammar (and the unify call): the two Flash Lite models.
  if (!museKey && geminiKeys(e).length) steps.push({ name: 'gemini', run: () => callGemini(e, { system, input, maxTokens, timeoutMs: FREE_MS[kind], effort, only: lite ? LITE_GRADE_MODELS : ESSAY_GRADE_MODELS }) });
  // GLM 5.3 Flash, then Haiku, for when the ones above can't answer. GLM goes through the same check as the small jobs: a
  // reply with Chinese characters in it has those strings translated back, and a cut-off or unreadable reply moves on to Haiku.
  if (!museKey && e.AI_HINT_API_KEY) steps.push({ name: 'glm', run: async () => {
    const out = await budgetAsk<unknown>(e, kind, { system, input, schema, effort, maxTokens, timeoutMs: 150_000 }, async () => {});
    if (out === undefined) throw new Error('glm_unusable');
    return { text: typeof out === 'string' ? out : JSON.stringify(out), stop: 'end_turn' };
  } });
  // Without the Muse key, Haiku 5.5 (through the main route's key) is the last step.
  if (!museKey && e.ANTHROPIC_API_KEY) {
    const model = e.AI_GRADE_MODEL || (viaOpenRouter(e) ? 'anthropic/claude-haiku-5.5' : 'claude-haiku-5-5');
    steps.push({ name: 'paid', run: async () => {
      const msg = await callMessages(e, kind, model, messagesBody(model, viaOpenRouter(e), { task, input, schema, effort, maxTokens, grounded, tail }));
      return { text: msg.content.map((b) => (b.type === 'text' ? b.text || '' : '')).join(''), stop: msg.stop_reason };
    } });
  }
  if (!steps.length) throw new AiError('not_configured');
  console.log('ai_steps', kind, steps.map((x) => x.name).join(' > '));
  return streamChain(e, kind, steps);
}
