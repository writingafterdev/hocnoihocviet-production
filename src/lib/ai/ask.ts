/**
 * Every AI call goes through here. Two providers, nothing behind them (the owner's decision, 23/12/2026: Muse, GLM and Claude through OpenRouter are gone):
 *  - grading (Task 1 here, Task 2 in askStream): Vilao alone (its combo), for free and Pro;
 *  - every other job: a free account asks Gemini's free tier first and Vilao when Gemini can't answer; a paid one asks Vilao first, then Gemini.
 * Each call takes one use of the student's daily allowance (quota.ts), refunded when it fails.
 */
import { parseReply } from './json';
import { FREE_MS, isGrading, TIMEOUT_MS, type AiKind } from './config';
import { AiError } from './errors';
import { configured, env } from './env';
import { isFreeAccount, recordTokens, reserve } from './quota';
import { systemText } from './system';
import { callGemini, geminiKeys, GeminiError, LITE_GRADE_MODELS, logKindUse } from './providers/gemini';
import { callVilao, callVilaoChain, firstOfTwo, vilaoConfigured, vilaoModels, VILAO_TR_NOTE, VILAO_TONE_NOTE } from './providers/vilao';
import { recordTrial } from './providers/cost';
import { streamChain } from './providers/chain';
import { hasCjk } from './cjk-check';
import { fixCjk } from './providers/cjk';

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
  /** Instructions that differ between calls sharing the same task and input (e.g. which part of a grading to write): appended to the task. */
  tail?: string;
  /** For the model log (ai_trial): which part of the work this call is, and the grading's ticket, so one review can be traced to the model that wrote each part. */
  label?: string;
  ref?: string;
  /** Runs when every try failed after the reply had started streaming. */
  onFail?: () => Promise<void>;
  /** false = don't take a use from the allowance: the caller already did, via `startTicket` (one essay = several calls). */
  counted?: boolean;
  /**
   * Gemini: how long one model may take before the next is tried. Default: 25 s for short replies (up to 6000 tokens),
   * else half the call's time limit.
   */
  modelCapMs?: number;
  /** Gemini: never fall back to the Flash Lite models (they answer feedback tasks too thinly); 'last': only after every other model failed. */
  noLite?: boolean | 'last';
}

/**
 * The first route for a FREE account's jobs other than grading: Gemini alone (its models and keys rotate inside callGemini), asked again and again until one
 * answers or its time is up; `ask` then goes on to Vilao. A reply with Chinese, Japanese or Korean characters in it is not repaired: it is thrown away and the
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

/** Kiểm tra mạch ý and the guided plan write long answers: 90 s on Vilao cut some of them off (26/12/2026). */
const SLOW_JOBS: AiKind[] = ['chain', 'guided'];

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
 * One call grounded in the book. With `schema`, returns the parsed JSON; otherwise the text.
 * Counts against the student's daily allowance (refunded if the call fails).
 */
export async function ask<T = string>({ userId, kind, task, input, schema, effort = 'medium', maxTokens = 16000, grounded = true, counted = true, modelCapMs, noLite, label }: Ask): Promise<T> {
  const e = await env();
  const grading = isGrading(kind);
  if (!configured(e) || (grading && !vilaoConfigured(e))) throw new AiError('not_configured');
  const quota = counted ? await reserve(userId, kind) : null;
  const record = (r: { input: number; output: number }) => (quota ? quota.record(r) : recordTokens(e.DB, userId, kind, r)).catch(() => {});
  const system = systemText(task, schema, grounded);
  const read = (r: { text: string; stop: string }): T => {
    if (schema) return parseReply<T>(r.text, r.stop, (schema.required as string[]) || []);
    if (r.stop === 'max_tokens') throw new AiError('bad_output', 'max_tokens');
    return r.text.trim() as T;
  };

  const viaVilao = async (): Promise<T> => {
    if (!vilaoConfigured(e)) throw new AiError('not_configured');
    const r = await callVilaoChain(e, grading, { system, input, maxTokens, timeoutMs: grading ? 290_000 : SLOW_JOBS.includes(kind) ? 150_000 : 90_000, track: { userId, kind, label } });
    console.log('ai_call', kind, 'vilao', 'in=' + r.input, 'out=' + r.output, r.stop);
    await logKindUse(e, kind, 'vilao');
    await record(r);
    return read(r);
  };
  /** Gemini behind Vilao, for a paid account's small jobs. */
  const viaGemini = async (): Promise<T> => {
    if (!geminiKeys(e).length) throw new AiError('not_configured');
    const started = Date.now();
    let r;
    try { r = await callGemini(e, { system, input, maxTokens, timeoutMs: FREE_MS[kind], effort, noLite, modelCapMs, only: LITE_GRADE_MODELS }); }
    catch (err) { throw err instanceof GeminiError ? new AiError(err.code, err.message) : err; }
    console.log('ai_call', kind, r.model, (Date.now() - started) + 'ms', 'in=' + r.input, 'out=' + r.output, r.stop);
    await logKindUse(e, kind, r.model);
    await recordTrial(e.DB, { userId, kind, model: r.model, ms: Date.now() - started, ok: true, status: String(r.stop || ''), usd: 0, input: r.input, cached: 0, output: r.output, stop: String(r.stop || ''), label });
    r.text = await fixCjk(e, kind, r.text);
    await record(r);
    return read(r);
  };
  /** Gemini in front of Vilao, for a free account: with Vilao behind it, only for the kind's free time (FREE_MS). */
  const viaFree = () => askFree<T>(e, userId, quota, kind, { task, input, schema, grounded, effort, maxTokens, noLite, modelCapMs, limitMs: vilaoConfigured(e) ? FREE_MS[kind] : undefined });

  try {
    const order = grading ? [viaVilao] : await isFreeAccount(userId) ? [viaFree, viaVilao] : [viaVilao, viaGemini];
    let failure: unknown;
    for (const run of order) {
      try { return await run(); }
      catch (err) {
        console.warn('ai_next', kind, run.name, err instanceof Error ? err.message : err);
        // A provider that isn't set up says nothing about why the other one failed.
        if (!failure || !(err instanceof AiError && err.message === 'not_configured')) failure = err;
      }
    }
    throw failure;
  } catch (err) {
    if (quota) await quota.refund().catch(() => {});
    if (err instanceof AiError) throw err;
    console.error('ai_call_failed', kind, err);
    throw new AiError('upstream');
  }
}

/**
 * One part of a Task 2 grading, streamed to the browser, which reads the events and parses the JSON. Streamed because a long reply takes a minute or more:
 * without bytes for about 100 s the gateway drops the request (524). The allowance is taken by the caller (ticket).
 *
 * Vilao alone, for free and Pro (the owner's decision, 23/12/2026), so all scores come from one model. An empty reply is a hiccup of the gateway, so a second
 * Vilao try follows, and the browser sends the whole request once more (`retried` in scoring.ts) before the student sees an error.
 */
export async function askStream({ userId, kind, task, input, schema, maxTokens = 16000, grounded = true, tail, label, ref, onFail }: Omit<Ask, 'counted'>): Promise<Response> {
  const e = await env();
  if (!vilaoConfigured(e)) throw new AiError('not_configured');
  // Every part gets the voice reminder; Task Response is judged in the scores and in the ideas/flow comments, so those two also get the extra check.
  const system = systemText(task, schema, grounded, tail) + (label === 'better' ? '' : VILAO_TONE_NOTE) + (label === 'scores' || label === 'flow' ? VILAO_TR_NOTE : '');
  // Vilao's combo moves on by itself when a model is down; the second try is for a broken or very slow reply (see firstOfTwo).
  const [first, second = first] = vilaoModels(e, true);
  // Time is counted from the start, so the second try also ends inside the browser's 320 s.
  const until = Date.now() + 300_000;
  const via = (model: string) => callVilao(e, { system, input, maxTokens, timeoutMs: Math.max(until - Date.now(), 1000), model, track: { userId, kind, label, ref } });
  return streamChain(e, kind, [{ name: 'vilao ' + first, run: () => firstOfTwo((n) => {
    if (n) console.log('ai_second_try', kind, label);
    return via(n ? second : first);
  }) }], onFail);
}
