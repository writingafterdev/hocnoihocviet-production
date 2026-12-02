import { parseReply } from './json';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { METHOD } from './method';
import { callGemini, geminiKeys, GeminiError, GRADE_MODELS, streamGemini } from './gemini';

export const MODEL = 'claude-opus-5-5';

export type AiErrorCode = 'not_configured' | 'limit' | 'refused' | 'bad_output' | 'upstream' | 'timeout';
export class AiError extends Error {
  constructor(public code: AiErrorCode, message?: string) { super(message || code); }
}

export interface Usage { input: number; output: number }

/** Daily limits per student (Vietnam calendar day). */
/** chain = "Kiểm tra" on one chain (drill or ① Dựng mạch); hint = "Bí? Gợi ý". */
export const DAILY_LIMIT = { chain: 40, hint: 80, essay: 5, fix: 60, translate: 60, vocab: 30 } as const;
export type AiKind = keyof typeof DAILY_LIMIT;

/** Accounts with no daily AI limit (user ids, not emails). Their uses are still counted. */
const UNLIMITED_USERS = new Set(['JBUjMdui1yeDaE5bnm7jLtarK5VRUNTI']);
const UNLIMITED = 100_000;
/** The daily limits that apply to this user. */
export const limitsFor = (userId: string): Record<AiKind, number> =>
  UNLIMITED_USERS.has(userId) ? Object.fromEntries(Object.keys(DAILY_LIMIT).map((k) => [k, UNLIMITED])) as Record<AiKind, number> : { ...DAILY_LIMIT };

/** Per-attempt time limit for each kind of call (ms). The browser gives up a little after two attempts. */
/** Slower models (e.g. Qwen through Model Studio) need most of this; past ~100 s without a byte the provider's gateway may drop the call anyway. */
const TIMEOUT_MS: Record<AiKind, number> = { chain: 95_000, hint: 70_000, essay: 150_000, fix: 120_000, translate: 45_000, vocab: 95_000 };
/**
 * With both Gemini keys and a paid key set, how long the free Gemini models get before the paid route answers instead
 * (free + paid stays under the browser's wait, features/ai/request.ts). From production (ai_model_use, Nov 2026):
 * 3 Flash answers in about 10 s on average, so these leave room for a second model when the first is used up or stuck.
 */
const FREE_MS: Record<AiKind, number> = { chain: 60_000, hint: 15_000, essay: 120_000, fix: 90_000, translate: 20_000, vocab: 40_000 };

const today = () => vnDay(0);
/** The Vietnam calendar day (YYYY-MM-DD), `ago` days back. */
export const vnDay = (ago = 0) => new Date(Date.now() + 7 * 3600_000 - ago * 86_400_000).toISOString().slice(0, 10);

async function env() {
  return (await getCloudflareContext({ async: true })).env;
}

/** Takes one use from today's allowance, or throws AiError('limit'). Returns a refund for failed calls. */
async function reserve(userId: string, kind: AiKind) {
  const { DB } = await env();
  const day = today();
  const res = await DB.prepare('insert into ai_usage (userId, day, kind, count) values (?, ?, ?, 1) on conflict (userId, day, kind) do update set count = count + 1 where ai_usage.count < ?')
    .bind(userId, day, kind, limitsFor(userId)[kind]).run();
  if (!res.meta.changes) throw new AiError('limit');
  return {
    refund: () => DB.prepare('update ai_usage set count = count - 1 where userId = ? and day = ? and kind = ? and count > 0').bind(userId, day, kind).run(),
    record: (u: Usage) => recordTokens(DB, userId, kind, u, day),
  };
}

function recordTokens(DB: D1Database, userId: string, kind: AiKind, u: Usage, day = today()) {
  return DB.prepare('update ai_usage set inputTokens = inputTokens + ?, outputTokens = outputTokens + ? where userId = ? and day = ? and kind = ?').bind(u.input, u.output, userId, day, kind).run();
}

/** How many uses are left today, per kind. */
export async function remaining(userId: string): Promise<Record<AiKind, number>> {
  const { DB } = await env();
  const { results } = await DB.prepare('select kind, count from ai_usage where userId = ? and day = ?').bind(userId, today()).all<{ kind: AiKind; count: number }>();
  const limits = limitsFor(userId);
  const left = { ...limits };
  results.forEach((r) => { if (r.kind in left) left[r.kind] = Math.max(0, limits[r.kind] - r.count); });
  return left;
}

/** An AI provider is set: Gemini (GEMINI_API_KEYS / GEMINI_API_KEY, used first) or the Anthropic-compatible one. */
const configured = (e: CloudflareEnv) => geminiKeys(e).length > 0 || !!e.ANTHROPIC_API_KEY;

export async function aiConfigured() {
  return configured(await env());
}

/** The system prompt as one text, for providers without Anthropic's blocks: method (if grounded), task, and the JSON shape. */
const JSON_RULE = '\n\nOUTPUT FORMAT: reply with ONE JSON object and nothing else (no markdown, no code fences, no text before or after). Inside string values never use the straight double quote character; write quotations with “ ” instead. It must match this JSON Schema exactly:\n';
const systemText = (task: string, schema: Record<string, unknown> | undefined, grounded: boolean, tail = '') =>
  (grounded ? METHOD + '\n\n' : '') + task + tail + (schema ? JSON_RULE + JSON.stringify(schema) : '');

export interface Budget { rules?: string; check?: (out: unknown) => string }

interface Ask {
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

const TICKET_MS = 15 * 60_000;
const TICKET_KEEP_MS = 60 * 24 * 3600_000;

/**
 * Takes one use of the allowance for a request the browser sends in parts (each part is its own Worker
 * request, so each gets its own CPU budget). Returns a ticket; each part can be claimed with it once.
 */
export async function startTicket(userId: string, kind: AiKind) {
  const e = await env();
  const { DB } = e;
  if (!configured(e)) throw new AiError('not_configured');
  await reserve(userId, kind);
  const id = crypto.randomUUID();
  await DB.batch([
    // Kept 60 days, so a criterion that failed can still be fetched again when the student comes back later.
    DB.prepare('delete from ai_ticket where created < ?').bind(Date.now() - TICKET_KEEP_MS),
    DB.prepare('insert into ai_ticket (id, userId, day, kind, created) values (?, ?, ?, ?, ?)').bind(id, userId, today(), kind, Date.now()),
  ]);
  return id;
}

/**
 * Claims one part of a ticket; false if the ticket is unknown, someone else's, or the part was already claimed twice.
 * A part's first claim must come within 15 minutes of "Nộp bài"; its one retry ("Thử lại" after a failed criterion)
 * may come any time while the ticket is kept, so comments that failed on a busy day can still be fetched later
 * without using up another grading.
 */
export async function claimTicket(userId: string, ticket: string, part: string) {
  const { DB } = await env();
  const tag = '|' + part + ';';
  const res = await DB.prepare("update ai_ticket set used = used || ?1 where id = ?2 and userId = ?3 and (created > ?4 or instr(used, ?1) > 0) and (length(used) - length(replace(used, ?1, ''))) < 2 * length(?1)")
    .bind(tag, ticket, userId, Date.now() - TICKET_MS).run();
  return !!res.meta.changes;
}

/** Gives the ticket's use back (once), e.g. when the essay could not be scored. */
export async function refundTicket(userId: string, ticket: string) {
  const { DB } = await env();
  const row = await DB.prepare("update ai_ticket set used = used || '|refunded' where id = ? and userId = ? and instr(used, '|refunded') = 0 returning day, kind")
    .bind(ticket, userId).first<{ day: string; kind: string }>();
  if (row) await DB.prepare('update ai_usage set count = count - 1 where userId = ? and day = ? and kind = ? and count > 0').bind(userId, row.day, row.kind).run();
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
        try { r = await callGemini(e, { system: systemText(task, schema, grounded), input, maxTokens, timeoutMs: paid || e.AI_HINT_API_KEY ? FREE_MS[kind] : TIMEOUT_MS[kind], effort, noLite, modelCapMs, only: paid && kind === 'essay' ? GRADE_MODELS : undefined }); }
        catch (err) { throw err instanceof GeminiError ? new AiError(err.code, err.message) : err; }
        console.log('ai_call', kind, r.model, (Date.now() - started) + 'ms', 'in=' + r.input, 'out=' + r.output, r.stop);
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
      if (out !== undefined) return out;
    }
    if (!paid) throw new AiError('upstream', 'no_paid_route');
    const model = e.AI_MODEL || MODEL;
    const claude = isClaude(model);
    const started = Date.now();
    // One plain request, no streaming: the reply arrives as one JSON document, which costs the Worker far less
    // CPU than parsing hundreds of stream events (Workers Free allows 10 ms of CPU per request; waiting is free).
    const msg = await callMessages(e, kind, model, messagesBody(model, viaOpenRouter(e), { task, input, schema, effort, maxTokens, grounded }));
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

const BETA = 'server-side-fallback-2026-07-01';

/** Claude, called directly (claude-…) or through OpenRouter (anthropic/claude-…). */
const isClaude = (model: string) => /^(anthropic\/)?claude-/.test(model);
/** AI_BASE_URL is OpenRouter (https://openrouter.ai/api): Bearer auth, its own provider routing instead of `fallbacks`. */
const viaOpenRouter = (e: CloudflareEnv) => /openrouter\.ai/.test(e.AI_BASE_URL || '');
const messagesUrl = (e: CloudflareEnv) => (e.AI_BASE_URL || 'https://api.anthropic.com').replace(/\/+$/, '') + '/v1/messages';
function messagesHeaders(e: CloudflareEnv, model: string): Record<string, string> {
  const base = { 'content-type': 'application/json', 'anthropic-version': '2023-06-01' };
  if (viaOpenRouter(e)) return { ...base, authorization: 'Bearer ' + e.ANTHROPIC_API_KEY };
  return { ...base, 'x-api-key': e.ANTHROPIC_API_KEY, ...(isClaude(model) ? { 'anthropic-beta': BETA } : {}) };
}

// The cheap route (calls marked `budget`: Gợi ý, Kiểm tra, Viết bài plan, Sửa câu, translator, word lookups). GLM 5.3 Flash sometimes slips a few Chinese characters into Vietnamese text: only the
// strings that have them are sent back to be translated, and the main route answers the whole call if that fails too.
const CJK = /[㐀-鿿぀-ヿ가-힯]/;
const REPAIR_TASK = 'Bạn sửa MỘT câu tiếng Việt bị lỗi máy: có thể lẫn chữ Trung, Nhật, Hàn hoặc chữ bị vỡ. Dịch phần chữ nước ngoài sang tiếng Việt cho khớp nghĩa câu, sửa chữ bị vỡ cho đúng ý, giữ nguyên mọi phần khác (giọng văn, dấu câu, ngoặc kép). Chỉ trả lại câu đã sửa, không giải thích.';
/** How long GLM gets per kind (tested 3/12/2026: Gợi ý 2–3 s, Kiểm tra 3–9 s, a whole guided plan 15–20 s). */
const BUDGET_MS: Record<AiKind, number> = { hint: 20_000, chain: 30_000, fix: 45_000, translate: 15_000, vocab: 25_000, essay: 60_000 };

async function callBudget(e: CloudflareEnv, kind: AiKind, system: string, input: string, effort: string, maxTokens: number) {
  const url = (e.AI_HINT_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/+$/, '') + '/chat/completions';
  const only = (e.AI_HINT_PROVIDERS || 'wafer/us,cohere/nvfp4').split(',').map((s) => s.trim()).filter(Boolean);
  const model = e.AI_HINT_MODEL || 'z-ai/glm-5.3-flash';
  const started = Date.now();
  const res = await fetch(url, {
    method: 'POST', signal: AbortSignal.timeout(BUDGET_MS[kind]),
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + e.AI_HINT_API_KEY },
    body: JSON.stringify({
      model, max_tokens: maxTokens, reasoning: { effort },
      messages: [{ role: 'system', content: system }, { role: 'user', content: input }],
      ...(only.length ? { provider: { only, allow_fallbacks: false } } : {}),
    }),
  });
  if (!res.ok) throw new Error('http_' + res.status + ' ' + (await res.text().catch(() => '')).slice(0, 200));
  const j = (await res.json()) as { choices?: { message?: { content?: string }; finish_reason?: string }[]; usage?: { prompt_tokens?: number; completion_tokens?: number } };
  const c = j.choices?.[0];
  const u = { input: j.usage?.prompt_tokens || 0, output: j.usage?.completion_tokens || 0 };
  console.log('ai_call', kind, model, (Date.now() - started) + 'ms', 'in=' + u.input, 'out=' + u.output, c?.finish_reason);
  return { text: c?.message?.content || '', stop: c?.finish_reason === 'length' ? 'max_tokens' : 'end_turn', usage: u };
}

/** Every string in a parsed reply, with a setter, so a broken one can be swapped for its repair. */
function strings(v: unknown, set: (s: string) => void, out: { text: string; set: (s: string) => void }[] = []) {
  if (typeof v === 'string') out.push({ text: v, set });
  else if (Array.isArray(v)) v.forEach((x, i) => strings(x, (s) => { v[i] = s; }, out));
  else if (v && typeof v === 'object') for (const k of Object.keys(v)) strings((v as Record<string, unknown>)[k], (s) => { (v as Record<string, unknown>)[k] = s; }, out);
  return out;
}

/**
 * The call on the cheap route. Returns undefined (after logging why) when the main route should answer instead:
 * not set up, an error, a cut-off or unreadable reply, or Chinese text the repair couldn't remove.
 */
async function budgetAsk<T>(e: CloudflareEnv, kind: AiKind, { system, input, schema, effort, maxTokens, check }: { system: string; input: string; schema?: Record<string, unknown>; effort: string; maxTokens: number; check?: (out: unknown) => string }, record: (u: Usage) => unknown): Promise<T | undefined> {
  try {
    const r = await callBudget(e, kind, system, input, effort, maxTokens);
    await record(r.usage);
    if (r.stop === 'max_tokens') throw new Error('max_tokens');
    let box: { v: unknown } = { v: r.text.trim() };
    if (schema) box = { v: parseReply<unknown>(r.text, r.stop, (schema.required as string[]) || []) };
    if (!box.v) throw new Error('empty');
    const broken = strings(box.v, (s) => { box.v = s; }).filter((x) => CJK.test(x.text));
    if (broken.length) {
      console.warn('ai_budget_cjk', kind, broken.length);
      await Promise.all(broken.map(async (x) => {
        const fix = await callBudget(e, kind, REPAIR_TASK, x.text, 'low', 600);
        await record(fix.usage);
        const text = fix.text.trim();
        if (!text || CJK.test(text) || fix.stop === 'max_tokens') throw new Error('cjk_unrepaired');
        x.set(text);
      }));
    }
    const why = check?.(box.v);
    if (why) throw new Error('check: ' + why);
    return box.v as T;
  } catch (err) {
    console.warn('ai_budget_fallback', kind, err instanceof Error ? err.message : err);
    return undefined;
  }
}

/**
 * The Messages API request: the book's method + the task as system prompt (both cached), the student's work as input.
 * Claude models cache for 1 hour: a student pauses between Gợi ý / Kiểm tra presses for longer than the default
 * 5 minutes, and a cache read costs a tenth of a fresh input token. The task block is shared by every call of the same
 * feature (and the same output shape: an enforced shape is part of the cached prefix).
 * With `tail`, the input is cached too and the tail follows it uncached (see Ask.tail).
 */
function messagesBody(model: string, openRouter: boolean, { task, input, schema, effort = 'medium', maxTokens = 16000, grounded = true, tail }: Pick<Ask, 'task' | 'input' | 'schema' | 'effort' | 'maxTokens' | 'grounded' | 'tail'>): Record<string, unknown> {
  const claude = isClaude(model);
  // Other Anthropic-compatible APIs may not accept a ttl, so they keep the default cache.
  const cache_control = claude ? { type: 'ephemeral', ttl: '1h' } : { type: 'ephemeral' };
  const shape = schema ? JSON_RULE + JSON.stringify(schema) : '';
  const split = tail !== undefined;
  // Enforced JSON shape: Claude, unless the call is split (then the shape is asked for in the uncached tail).
  const enforced = claude && !split && schema;
  const system = (extra: string) => grounded
    ? [{ type: 'text', text: METHOD, cache_control }, { type: 'text', text: task + extra, cache_control }]
    : [{ type: 'text', text: task + extra, cache_control }];
  const after = split ? (tail + shape).trim() : '';
  const messages = [{ role: 'user', content: split
    ? [{ type: 'text', text: input, cache_control }, ...(after ? [{ type: 'text', text: after }] : [])]
    : input }];
  const extra = split || enforced ? '' : shape;
  return claude
    ? {
      model, max_tokens: maxTokens, messages, system: system(extra),
      // Direct: Anthropic's server-side fallback. OpenRouter rejects `fallbacks`; prefer Anthropic there so the cache
      // written by one call is read by the next (a call routed to another provider misses it), others only on failure.
      ...(openRouter ? { provider: { order: ['anthropic'], allow_fallbacks: true } } : { fallbacks: 'default' }),
      thinking: { type: 'adaptive' },
      output_config: { effort, ...(enforced ? { format: { type: 'json_schema', schema } } : {}) },
    }
    // Other models behind an Anthropic-compatible API (e.g. Model Studio for testing): plain Messages API only,
    // so the JSON shape is asked for in the prompt instead of enforced.
    : { model, max_tokens: Math.min(maxTokens, 8192), messages, system: system(extra) };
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
export async function askStream({ kind, task, input, schema, effort = 'medium', maxTokens = 16000, grounded = true, tail }: Omit<Ask, 'userId' | 'counted'>): Promise<Response> {
  const e = await env();
  if (!configured(e)) throw new AiError('not_configured');
  const model = e.AI_MODEL || MODEL;
  if (geminiKeys(e).length) {
    if (!e.ANTHROPIC_API_KEY) return streamGemini(e, { system: systemText(task, schema, grounded, tail), input, maxTokens, timeoutMs: 240_000, effort, quality: true });
    // Free first, the paid route (one plain request, sent as the same event stream) if Gemini can't answer in time.
    // Grading order: GRADE_MODELS (Hydrogen fails often and slowly, so it goes last before the paid route).
    return streamGemini(e, { system: systemText(task, schema, grounded, tail), input, maxTokens, timeoutMs: FREE_MS[kind], effort, only: GRADE_MODELS }, async () => {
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

interface Message {
  content: { type: string; text?: string }[];
  stop_reason: string;
  usage: { input_tokens?: number; output_tokens?: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number };
}

/** POST /v1/messages with a time limit per attempt and one retry on network errors, 429 and 5xx. */
async function callMessages(e: CloudflareEnv, kind: AiKind, model: string, body: Record<string, unknown>): Promise<Message> {
  const url = messagesUrl(e);
  const headers = messagesHeaders(e, model);
  const payload = JSON.stringify(body);
  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, { method: 'POST', headers, body: payload, signal: AbortSignal.timeout(TIMEOUT_MS[kind]) });
    } catch (err) {
      const timedOut = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
      if (attempt < 1 && !timedOut) continue;
      console.error(timedOut ? 'ai_call_timeout' : 'ai_call_failed', kind, err instanceof Error ? err.message : err);
      throw new AiError(timedOut ? 'timeout' : 'upstream');
    }
    if (res.ok) return (await res.json()) as Message;
    const detail = (await res.text().catch(() => '')).slice(0, 300);
    if (attempt < 1 && (res.status === 429 || res.status >= 500)) { await new Promise((r) => setTimeout(r, 1000)); continue; }
    console.error('ai_call_failed', kind, res.status, detail);
    throw new AiError('upstream', 'http_' + res.status);
  }
}

const STATUS: Record<AiErrorCode, number> = { not_configured: 503, limit: 429, refused: 422, bad_output: 502, upstream: 502, timeout: 504 };

/** JSON error response for a failed AI route. */
/** Writes a failed AI request to the admin error log (best effort; "limit" is normal use, not an error). */
async function logAiError(code: AiErrorCode, detail: string | undefined, ctx?: { route?: string; userId?: string }) {
  if (code === 'limit') return;
  try {
    const { DB } = await env();
    await DB.batch([
      DB.prepare('delete from ai_error where at < ?').bind(Date.now() - 30 * 86_400_000),
      DB.prepare('insert into ai_error (at, userId, route, code, detail) values (?, ?, ?, ?, ?)').bind(Date.now(), ctx?.userId ?? null, ctx?.route ?? null, code, detail ? detail.slice(0, 120) : null),
    ]);
  } catch { /* logging must never break the response */ }
}

export async function aiErrorResponse(err: unknown, ctx?: { route?: string; userId?: string }) {
  const code: AiErrorCode = err instanceof AiError ? err.code : 'upstream';
  if (!(err instanceof AiError)) console.error('ai_route_failed', err);
  // `detail` (e.g. max_tokens, invalid_json) shows up in the browser's network tab, for debugging.
  const detail = err instanceof AiError && err.message !== code ? err.message : undefined;
  await logAiError(code, detail, ctx);
  return Response.json({ error: code, ...(detail ? { detail } : {}) }, { status: STATUS[code], headers: { 'Cache-Control': 'no-store' } });
}
