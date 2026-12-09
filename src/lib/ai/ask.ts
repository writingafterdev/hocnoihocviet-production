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
import { recordTokens, reserve } from './quota';
import { systemText } from './system';
import { callGemini, geminiKeys, GeminiError, GRADE_MODELS, LITE_GRADE_MODELS, logKindUse, streamGemini } from './providers/gemini';
import { budgetAsk, type Budget } from './providers/glm';
import { museConfigured, streamMuse } from './providers/muse';
import { callMessages, isClaude, messagesBody, messagesHeaders, messagesUrl, viaOpenRouter } from './providers/claude';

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
 * One Claude call grounded in the book. With `schema`, returns the parsed JSON; otherwise the text.
 * Counts against the student's daily allowance (refunded if the call fails).
 */
export async function ask<T = string>({ userId, kind, task, input, schema, effort = 'medium', maxTokens = 16000, grounded = true, counted = true, modelCapMs, noLite, budget }: Ask): Promise<T> {
  const e = await env();
  if (!configured(e)) throw new AiError('not_configured');
  const quota = counted ? await reserve(userId, kind) : null;
  const { DB } = e;
  try {
    // 1. Gemini (Google AI Studio, free tier), rotating through models and keys as each one's allowance runs out. With a
    //    paid key set too, it gets FREE_MS and then the call goes on below; without one, it has the whole time limit.
    const paid = !!e.ANTHROPIC_API_KEY;
    if (geminiKeys(e).length) {
      try {
        const started = Date.now();
        let r;
        try { r = await callGemini(e, { system: systemText(task, schema, grounded), input, maxTokens, timeoutMs: paid || e.AI_HINT_API_KEY ? FREE_MS[kind] : TIMEOUT_MS[kind], effort, noLite, modelCapMs, only: paid && (kind === 'essay' || kind === 'task1') ? GRADE_MODELS : undefined }); }
        catch (err) { throw err instanceof GeminiError ? new AiError(err.code, err.message) : err; }
        console.log('ai_call', kind, r.model, (Date.now() - started) + 'ms', 'in=' + r.input, 'out=' + r.output, r.stop);
        await logKindUse(e, kind, r.model);
        await (quota ? quota.record({ input: r.input, output: r.output }) : recordTokens(DB, userId, kind, { input: r.input, output: r.output })).catch(() => {});
        const bad = (why: string) => { console.error('ai_bad_output', kind, r.model, why, r.stop, JSON.stringify(r.text.slice(0, 300))); return new AiError('bad_output', why); };
        if (!schema) { if (r.stop === 'max_tokens') throw bad('max_tokens'); return r.text.trim() as T; }
        try { return parseReply<T>(r.text, r.stop, (schema.required as string[]) || []); }
        catch (err) { throw bad(err instanceof Error ? err.message : 'invalid_json'); }
      } catch (err) {
        if (!paid && !(budget && e.AI_HINT_API_KEY)) throw err;
        console.warn('ai_free_fallback', kind, err instanceof Error ? err.message : err);
      }
    }
    // 2. Calls marked `budget`: the cheap route (GLM), then 3. the paid route (Claude through ANTHROPIC_API_KEY / AI_BASE_URL).
    if (budget && e.AI_HINT_API_KEY) {
      const b = typeof budget === 'object' ? budget : {};
      const out = await budgetAsk<T>(e, kind, { system: systemText(task, schema, grounded, b.rules ? '\n\n' + b.rules : ''), input, schema, effort, maxTokens, check: b.check }, (u) => recordTokens(DB, userId, kind, u).catch(() => {}));
      if (out !== undefined) { await logKindUse(e, kind, 'glm'); return out; }
    }
    if (!paid) throw new AiError('upstream', 'no_paid_route');
    const model = e.AI_MODEL || MODEL;
    const claude = isClaude(model);
    const started = Date.now();
    // One plain request, no streaming: the reply arrives as one JSON document, which costs the Worker far less
    // CPU than parsing hundreds of stream events (Workers Free allows 10 ms of CPU per request; waiting is free).
    const msg = await callMessages(e, kind, model, messagesBody(model, viaOpenRouter(e), { task, input, schema, effort, maxTokens, grounded }));
    await logKindUse(e, kind, 'paid');
    console.log('ai_call', kind, model, (Date.now() - started) + 'ms', 'in=' + (msg.usage.input_tokens || 0), 'out=' + (msg.usage.output_tokens || 0), msg.stop_reason);
    const used = { input: (msg.usage.input_tokens || 0) + (msg.usage.cache_read_input_tokens || 0) + (msg.usage.cache_creation_input_tokens || 0), output: msg.usage.output_tokens || 0 };
    await (quota ? quota.record(used) : recordTokens(DB, userId, kind, used)).catch(() => {});
    if (msg.stop_reason === 'refusal') throw new AiError('refused');
    const text = (msg.content as { type: string; text?: string }[]).map((b) => (b.type === 'text' ? b.text : '')).join('');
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
export async function askStream({ kind, task, input, schema, effort = 'medium', maxTokens = 16000, grounded = true, tail, lite, muse }: Omit<Ask, 'userId' | 'counted'>): Promise<Response> {
  const e = await env();
  if (muse && museConfigured(e) && geminiKeys(e).length) {
    const system = systemText(task, schema, grounded, tail);
    return streamMuse(e, { system, input, maxTokens, kind }, () => callGemini(e, { system, input, maxTokens, timeoutMs: 240_000, effort, only: lite ? LITE_GRADE_MODELS : GRADE_MODELS }));
  }
  if (!configured(e)) throw new AiError('not_configured');
  const model = e.AI_MODEL || MODEL;
  if (geminiKeys(e).length) {
    if (!e.ANTHROPIC_API_KEY) return streamGemini(e, { system: systemText(task, schema, grounded, tail), input, maxTokens, timeoutMs: 240_000, effort, ...(lite ? { only: LITE_GRADE_MODELS } : { quality: true, noLite: true }), kind });
    // Free first, the paid route (one plain request, sent as the same event stream) if Gemini can't answer in time.
    // Grading order: GRADE_MODELS (Hydrogen fails often and slowly, so it goes last before the paid route).
    return streamGemini(e, { system: systemText(task, schema, grounded, tail), input, maxTokens, timeoutMs: FREE_MS[kind], effort, only: lite ? LITE_GRADE_MODELS : GRADE_MODELS, kind }, async () => {
      const msg = await callMessages(e, kind, model, messagesBody(model, viaOpenRouter(e), { task, input, schema, effort, maxTokens, grounded, tail }));
      console.log('ai_stream', kind, model, 'fallback', 'in=' + (msg.usage.input_tokens || 0), 'out=' + (msg.usage.output_tokens || 0));
      return { text: msg.content.map((b) => (b.type === 'text' ? b.text || '' : '')).join(''), stop: msg.stop_reason };
    });
  }
  const url = messagesUrl(e);
  const headers = messagesHeaders(e, model);
  const payload = JSON.stringify({ ...messagesBody(model, viaOpenRouter(e), { task, input, schema, effort, maxTokens, grounded, tail }), stream: true });
  for (let attempt = 0; ; attempt++) {
    // The time limit covers the start of the response only; once it streams, the browser decides how long to wait.
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 60_000);
    let res: Response;
    try {
      res = await fetch(url, { method: 'POST', headers, body: payload, signal: ctl.signal });
    } catch (err) {
      if (attempt < 1 && !ctl.signal.aborted) continue;
      console.error(ctl.signal.aborted ? 'ai_stream_timeout' : 'ai_stream_failed', kind, err instanceof Error ? err.message : err);
      throw new AiError(ctl.signal.aborted ? 'timeout' : 'upstream');
    } finally {
      clearTimeout(timer);
    }
    if (res.ok && res.body) {
      console.log('ai_stream', kind, model);
      return new Response(res.body, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store' } });
    }
    const detail = (await res.text().catch(() => '')).slice(0, 300);
    if (attempt < 1 && (res.status === 429 || res.status >= 500)) { await new Promise((r) => setTimeout(r, 1000)); continue; }
    console.error('ai_stream_failed', kind, res.status, detail);
    throw new AiError('upstream', 'http_' + res.status);
  }
}
