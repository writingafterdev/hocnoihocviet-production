/**
 * Google AI Studio (Gemini API) as the AI provider, through its OpenAI-compatible endpoint.
 *
 * The free tier gives each model its own small allowance (requests per minute and per day), so a call walks a list of
 * models, and of API keys when several are set: a model that answers 429 (used up), 404 (unknown id) or a server error
 * is skipped for a while and the next one is tried. The skip list lives in this Worker instance only; a fresh instance
 * starts again from the top, which costs at most one refused request per used-up model.
 */

export interface GeminiReply { text: string; stop: 'end_turn' | 'max_tokens'; input: number; output: number; model: string }

const URL_CHAT = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';

/**
 * Tried in this order, from production (ai_model_use, 19/11–3/12/2026, answered / failed, average time):
 * 3 Flash 314 / 43, about 10 s; 3.5 Flash Lite 77 / 7, about 5 s; 3.6 Flash 53 / 37, about 11 s; 3.1 Flash Lite 18 / 8,
 * about 8 s; 4 Hydrogen 23 / 51, about 39 s. Gemma 4 never answered, so it is left out (3.8 Flash: see below). Flash Lite answers
 * feedback too thinly, so those calls skip it (`noLite`). Essay grading puts the strongest model (Hydrogen) first when no
 * paid route stands behind (QUALITY_FIRST); with one, grading uses GRADE_MODELS. Override with GEMINI_MODELS.
 */
export const DEFAULT_MODELS = [
  'gemini-3-flash-preview', 'gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.1-flash-lite',
  // 4 Hydrogen and 3.8 Flash are out (9/12/2026): they failed almost every time.
];

const list = (x?: string) => (x || '').split(',').map((s) => s.trim()).filter(Boolean);
export const geminiKeys = (e: CloudflareEnv) => list(e.GEMINI_API_KEYS || e.GEMINI_API_KEY);
export const geminiModels = (e: CloudflareEnv) => (list(e.GEMINI_MODELS).length ? list(e.GEMINI_MODELS) : DEFAULT_MODELS);

/** model|key-index → time (ms) until which it is skipped. */
const skip = new Map<string, number>();
/** Next midnight in California, when the free tier's daily allowance resets (approximately: UTC−8). */
const nextReset = () => { const d = new Date(Date.now() - 8 * 3600_000); d.setUTCHours(24, 0, 0, 0); return d.getTime() + 8 * 3600_000; };

/**
 * Per model and day: answered, used up (429), failed, tokens and total time. The admin panel's "Mô hình AI" card reads
 * it. The table is created on first use (no migration needed); writing is best effort and never breaks a call.
 */
let tableReady: Promise<unknown> | null = null;
const USE_TABLE = 'create table if not exists ai_model_use (day text not null, model text not null, ok integer not null default 0, limited integer not null default 0, failed integer not null default 0, inputTokens integer not null default 0, outputTokens integer not null default 0, ms integer not null default 0, lastStatus text, lastAt integer, primary key (day, model))';
const vnToday = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
export async function logModelUse(e: CloudflareEnv, model: string, outcome: 'ok' | 'limited' | 'failed', o: { input?: number; output?: number; ms?: number; status?: string } = {}) {
  try {
    if (!e.DB) return;
    tableReady = tableReady || e.DB.prepare(USE_TABLE).run();
    await tableReady;
    await e.DB.prepare('insert into ai_model_use (day, model, ok, limited, failed, inputTokens, outputTokens, ms, lastStatus, lastAt) values (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10) on conflict (day, model) do update set ok = ok + ?3, limited = limited + ?4, failed = failed + ?5, inputTokens = inputTokens + ?6, outputTokens = outputTokens + ?7, ms = ms + ?8, lastStatus = ?9, lastAt = ?10')
      .bind(vnToday(), model, outcome === 'ok' ? 1 : 0, outcome === 'limited' ? 1 : 0, outcome === 'failed' ? 1 : 0, o.input || 0, o.output || 0, o.ms || 0, o.status || outcome, Date.now()).run();
  } catch { tableReady = null; }
}
/**
 * Which model answered which kind of call, per day (7 days shown in the admin's "Ai trả lời việc gì"). `model` is a
 * Gemini model, or "paid" / "glm" when the call went to those routes. Created on first use; best effort, never breaks a call.
 */
let kindReady: Promise<unknown> | null = null;
const KIND_TABLE = 'create table if not exists ai_kind_use (day text not null, kind text not null, model text not null, n integer not null default 0, primary key (day, kind, model))';
export async function logKindUse(e: CloudflareEnv, kind: string | undefined, model: string) {
  try {
    if (!e.DB || !kind) return;
    kindReady = kindReady || e.DB.prepare(KIND_TABLE).run();
    await kindReady;
    await e.DB.prepare('insert into ai_kind_use (day, kind, model, n) values (?1, ?2, ?3, 1) on conflict (day, kind, model) do update set n = n + 1').bind(vnToday(), kind, model).run();
  } catch { kindReady = null; }
}
export async function kindUse(e: CloudflareEnv, fromDay: string) {
  kindReady = kindReady || e.DB.prepare(KIND_TABLE).run();
  await kindReady;
  return (await e.DB.prepare('select kind, model, sum(n) as n from ai_kind_use where day >= ? group by kind, model').bind(fromDay).all<{ kind: string; model: string; n: number }>()).results;
}
export async function modelUse(e: CloudflareEnv, fromDay: string) {
  tableReady = tableReady || e.DB.prepare(USE_TABLE).run();
  await tableReady;
  return (await e.DB.prepare('select * from ai_model_use where day >= ? order by day').bind(fromDay).all<{ day: string; model: string; ok: number; limited: number; failed: number; inputTokens: number; outputTokens: number; ms: number; lastStatus: string | null; lastAt: number | null }>()).results;
}

/**
 * Models that timed out or answered 5xx in the last 5 minutes on any Worker instance (from ai_model_use), so a fresh
 * instance doesn't wait on the same stuck model again. Only model-wide trouble counts (429 is per key). If every model
 * is on the list, none is skipped. Best effort: a failed read skips nothing.
 */
async function recentlyHanging(e: CloudflareEnv, models: string[]): Promise<Set<string>> {
  try {
    if (!e.DB) return new Set();
    tableReady = tableReady || e.DB.prepare(USE_TABLE).run();
    await tableReady;
    const rows = (await e.DB.prepare("select model from ai_model_use where day = ? and lastAt > ? and (lastStatus = 'timeout' or lastStatus like '5%')").bind(vnToday(), Date.now() - 5 * 60_000).all<{ model: string }>()).results;
    const out = new Set(rows.map((r) => r.model).filter((m) => models.includes(m)));
    return out.size >= models.length ? new Set() : out;
  } catch { return new Set(); }
}

/**
 * Per key and day: answered, used up (429), refused as invalid, and the last status. A key is known by its last 4
 * characters only (the full key is never stored). The admin panel's "Khoá API" rows read it. Best effort, like logModelUse.
 */
let keyTableReady: Promise<unknown> | null = null;
const KEY_TABLE = 'create table if not exists ai_key_use (day text not null, tail text not null, ok integer not null default 0, limited integer not null default 0, bad integer not null default 0, lastStatus text, lastAt integer, primary key (day, tail))';
export const keyTail = (key: string) => key.trim().slice(-4);
async function logKeyUse(e: CloudflareEnv, key: string, outcome: 'ok' | 'limited' | 'bad', status: string) {
  try {
    if (!e.DB) return;
    keyTableReady = keyTableReady || e.DB.prepare(KEY_TABLE).run();
    await keyTableReady;
    await e.DB.prepare('insert into ai_key_use (day, tail, ok, limited, bad, lastStatus, lastAt) values (?1, ?2, ?3, ?4, ?5, ?6, ?7) on conflict (day, tail) do update set ok = ok + ?3, limited = limited + ?4, bad = bad + ?5, lastStatus = ?6, lastAt = ?7')
      .bind(vnToday(), keyTail(key), outcome === 'ok' ? 1 : 0, outcome === 'limited' ? 1 : 0, outcome === 'bad' ? 1 : 0, status.slice(0, 200), Date.now()).run();
  } catch { keyTableReady = null; }
}
export async function keyUse(e: CloudflareEnv, fromDay: string) {
  keyTableReady = keyTableReady || e.DB.prepare(KEY_TABLE).run();
  await keyTableReady;
  return (await e.DB.prepare('select * from ai_key_use where day >= ? order by day').bind(fromDay).all<{ day: string; tail: string; ok: number; limited: number; bad: number; lastStatus: string | null; lastAt: number | null }>()).results;
}

export class GeminiError extends Error {
  code: 'timeout' | 'upstream';
  constructor(code: 'timeout' | 'upstream', message: string) { super(message); this.code = code; }
}

/**
 * One chat call, rotating through models and keys until one answers. `system` is the full system prompt (Gemma takes it
 * inside the user message, since it has no system role). Throws GeminiError when every model and key failed.
 */
/**
 * How long a model thinks before it answers. Gemini 3 models default to "high", the slowest, so every call sends the
 * level its feature declares (hints and quick checks low, chain checks medium, grading high). Gemma doesn't think and
 * gets none; a model that rejects the setting is retried once without it and remembered.
 */
const noEffort = new Set<string>();
/**
 * Gemini counts its thinking inside max_tokens, so a feature's own limit (sized for the answer, e.g. 500 for the note
 * check) would cut the answer off mid-sentence once the model has thought. This much room is added on top for thinking.
 */
const THINK_ROOM: Record<'low' | 'medium' | 'high', number> = { low: 2000, medium: 6000, high: 12000 };
export type Effort = 'low' | 'medium' | 'high';

/**
 * Tried first only for essay grading (streamed, so the wait is expected): the strongest model, but slow (production,
 * Nov 2026: about 31 s a call on average, up to a minute). Everything else starts with the fast Flash models.
 */
export const QUALITY_FIRST: string[] = [];

/** Grading when a paid route stands behind (the user's call, 8/12/2026, no Flash Lite: its feedback is too thin): 3 Flash, then 3.6 Flash, then Hydrogen, then paid. */
export const GRADE_MODELS = ['gemini-3-flash-preview', 'gemini-3.6-flash'];
/** Task 2 grading (scores and ideas/flow): 3.6 Flash only, then Muse, GLM and Haiku (see askStream). The user's call, 9/12/2026. */
export const ESSAY_GRADE_MODELS = ['gemini-3.6-flash'];

/**
 * Grading calls that only list comments (Lexical Resource, Grammar) run on Flash Lite, which is fast and cheap enough for
 * that job; scores and the sentence-by-sentence flow stay on GRADE_MODELS (no Lite). The user's call, 9/12/2026.
 */
export const LITE_GRADE_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

/** `quality` (essay grading only): the strongest model goes first; otherwise the fast ones lead. */
/**
 * `noLite`: never the Flash Lite models (for feedback they tend to skip, e.g. answering an empty list); 'last': only once
 * every other model has failed (a short verdict on Lite beats an error when the others are busy). `modelCapMs`: how
 * long one model may take before the next is tried (default: 25 s for short replies, else half of `timeoutMs`).
 */
export async function callGemini(e: CloudflareEnv, { system, input, maxTokens, timeoutMs, effort, quality, noLite, modelCapMs, only }: { system: string; input: string; maxTokens: number; timeoutMs: number; effort?: Effort; quality?: boolean; noLite?: boolean | 'last'; modelCapMs?: number; only?: string[] }): Promise<GeminiReply> {
  const lite = (m: string) => m.includes('-lite');
  const keys = geminiKeys(e), all = noLite === 'last' ? [...geminiModels(e).filter((m) => !lite(m)), ...geminiModels(e).filter(lite)] : geminiModels(e).filter((m) => !noLite || !lite(m));
  const models = only?.length ? only : quality ? [...all.filter((m) => QUALITY_FIRST.includes(m)), ...all.filter((m) => !QUALITY_FIRST.includes(m))] : all;
  const deadline = Date.now() + timeoutMs;
  const hanging = await recentlyHanging(e, models);
  // Each call starts at a different key, so traffic spreads over all of them (each key has its own per-minute and
  // daily allowance) instead of using up the first one before the next is touched.
  const first = Math.floor(Math.random() * Math.max(1, keys.length));
  let last = 'no_model';
  const setAside = (model: string, ms: number) => { for (let i = 0; i < keys.length; i++) skip.set(model + '|' + i, Date.now() + ms); };
  for (const model of models) {
    if (hanging.has(model)) continue;
    for (let j = 0; j < keys.length; j++) {
      const k = (first + j) % keys.length;
      const id = model + '|' + k;
      if ((skip.get(id) || 0) > Date.now()) continue;
      const left = deadline - Date.now();
      if (left < 3000) throw new GeminiError('timeout', last);
      // One slow model can't use up the whole wait. A short reply that hasn't come in 25 s means the model is stuck, so
      // the next one is tried; long replies (samples, grading) get half the budget.
      const cap = Math.min(left, modelCapMs ?? (maxTokens <= 6000 ? 25_000 : Math.max(20_000, Math.round(timeoutMs / 2))));
      const gemma = model.startsWith('gemma');
      const messages = gemma ? [{ role: 'user', content: system + '\n\n---\n\n' + input }] : [{ role: 'system', content: system }, { role: 'user', content: input }];
      let res: Response;
      const t0 = Date.now();
      const send = (withEffort: boolean) => fetch(URL_CHAT, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + keys[k] },
        body: JSON.stringify({ model, messages, max_tokens: Math.min(maxTokens + (gemma ? 0 : THINK_ROOM[withEffort && effort ? effort : 'high']), gemma ? 8192 : 32768), ...(withEffort ? { reasoning_effort: effort } : {}) }),
        signal: AbortSignal.timeout(Math.max(1000, cap - (Date.now() - t0))),
      });
      try {
        const withEffort = !!effort && !gemma && !noEffort.has(model);
        res = await send(withEffort);
        // The model doesn't take a thinking level: once more without it, and don't send it to this model again.
        if (withEffort && res.status === 400) {
          const why = await res.clone().text().catch(() => '');
          if (/reasoning|thinking|effort/i.test(why)) { noEffort.add(model); res = await send(false); }
        }
      } catch (err) {
        const timedOut = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
        console.error('gemini_failed', model, k, timedOut ? 'timeout' : err instanceof Error ? err.message : err);
        await logModelUse(e, model, 'failed', { ms: Date.now() - t0, status: timedOut ? 'timeout' : 'network' });
        // Too slow now: the model itself is stuck (not this key), so it is set aside for every key and the next model is
        // tried at once. Trying it key after key would spend the whole wait on one hanging model.
        if (timedOut) { setAside(model, 10 * 60_000); last = model + ':timeout'; break; }
        last = model + ':network';
        continue;
      }
      if (res.ok) {
        const data = await res.json() as { choices?: { message?: { content?: string }; finish_reason?: string }[]; usage?: { prompt_tokens?: number; completion_tokens?: number } };
        const c = data.choices?.[0];
        const text = c?.message?.content || '';
        if (!text) { last = model + ':empty'; skip.set(id, Date.now() + 60_000); await logModelUse(e, model, 'failed', { ms: Date.now() - t0, status: 'empty' }); continue; }
        await logModelUse(e, model, 'ok', { input: data.usage?.prompt_tokens, output: data.usage?.completion_tokens, ms: Date.now() - t0, status: '200' });
        await logKeyUse(e, keys[k], 'ok', '200 · ' + model);
        return { text, stop: c?.finish_reason === 'length' ? 'max_tokens' : 'end_turn', input: data.usage?.prompt_tokens || 0, output: data.usage?.completion_tokens || 0, model };
      }
      const detail = (await res.text().catch(() => '')).slice(0, 400);
      last = model + ':' + res.status;
      console.warn('gemini_skip', model, k, res.status, detail.slice(0, 200));
      // Keep Google's own message with the status, so the admin card can say why (bad key, unknown model, used up…).
      const why = (detail.match(/"message"\s*:\s*"([^"]+)/)?.[1] || '').slice(0, 140);
      await logModelUse(e, model, res.status === 429 ? 'limited' : 'failed', { ms: Date.now() - t0, status: res.status + (why ? ': ' + why : '') });
      const badKey = res.status === 401 || res.status === 403 || (res.status === 400 && /api.?key/i.test(detail));
      if (res.status === 429 || badKey) await logKeyUse(e, keys[k], badKey ? 'bad' : 'limited', res.status + ' · ' + model + (why ? ': ' + why : ''));
      if (res.status === 429) skip.set(id, /per.?day|PerDay|daily/i.test(detail) ? nextReset() : Date.now() + 60_000);
      // A bad key (Google answers 400 "Please pass a valid API key", or 401/403): set it aside for every model.
      else if (badKey) { for (const m of models) skip.set(m + '|' + k, Date.now() + 6 * 3600_000); }
      else if (res.status === 404 || res.status === 400) skip.set(id, Date.now() + 6 * 3600_000); // unknown or unsupported model id
      else { setAside(model, 30_000); break; } // 5xx: the model is busy for everyone, try the next model
    }
  }
  throw new GeminiError(last.endsWith(':timeout') ? 'timeout' : 'upstream', 'all_models_failed:' + last);
}

/**
 * A long call (essay grading) as the event stream the browser already reads (Anthropic's format): the response starts
 * at once and sends a keep-alive comment every 15 s while Gemini works, then the whole reply as one text delta.
 */
export function streamGemini(e: CloudflareEnv, args: { system: string; input: string; maxTokens: number; timeoutMs: number; effort?: Effort; quality?: boolean; noLite?: boolean | 'last'; only?: string[]; kind?: string }, fallback?: () => Promise<{ text: string; stop: string }>): Response {
  const enc = new TextEncoder();
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const w = writable.getWriter();
  const send = (ev: unknown) => w.write(enc.encode('data: ' + JSON.stringify(ev) + '\n\n'));
  const ping = setInterval(() => { w.write(enc.encode(': ping\n\n')).catch(() => {}); }, 15_000);
  (async () => {
    try {
      let r: { text: string; stop: string };
      try {
        const g = await callGemini(e, args);
        console.log('ai_stream', 'gemini', g.model, 'in=' + g.input, 'out=' + g.output);
        await logKindUse(e, args.kind, g.model);
        r = g;
      } catch (err) {
        if (!fallback) throw err;
        console.warn('ai_free_fallback', 'stream', err instanceof Error ? err.message : err);
        r = await fallback();
        await logKindUse(e, args.kind, 'paid');
      }
      await send({ type: 'content_block_delta', delta: { type: 'text_delta', text: r.text } });
      await send({ type: 'message_delta', delta: { stop_reason: r.stop } });
    } catch (err) {
      console.error('ai_stream_failed', 'gemini', err instanceof Error ? err.message : err);
      await send({ type: 'error' }).catch(() => {});
    } finally {
      clearInterval(ping);
      await w.close().catch(() => {});
    }
  })();
  return new Response(readable, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store' } });
}

/**
 * Admin "Kiểm tra từng mô hình": one tiny request per model with the first key (thinking level low, like most features), to see which ids work and which are used
 * up right now. Each takes one request from that model's free allowance. Never sends student data.
 */
export async function probeModels(e: CloudflareEnv): Promise<{ model: string; status: string; ms: number; note: string }[]> {
  const key = geminiKeys(e)[0];
  if (!key) return [];
  return Promise.all(geminiModels(e).map(async (model) => {
    const t0 = Date.now();
    try {
      const res = await fetch(URL_CHAT, {
        method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
        body: JSON.stringify({ model, messages: [{ role: 'user', content: 'Reply with the single word OK.' }], max_tokens: 20, ...(model.startsWith('gemma') ? {} : { reasoning_effort: 'low' }) }),
        signal: AbortSignal.timeout(30_000),
      });
      const body = (await res.text().catch(() => '')).slice(0, 300);
      const note = res.ok ? '' : (body.match(/"message"\s*:\s*"([^"]+)/)?.[1] || body).slice(0, 160);
      return { model, status: res.ok ? 'ok' : String(res.status), ms: Date.now() - t0, note };
    } catch (err) {
      return { model, status: 'error', ms: Date.now() - t0, note: err instanceof Error ? err.message.slice(0, 160) : 'error' };
    }
  }));
}

/**
 * Admin "Kiểm tra từng khoá": one tiny request per key, on a Flash Lite model when the list has one (the largest free
 * allowance), so an invalid or used-up key shows at once. Returns each key by its last 4 characters only.
 */
export async function probeKeys(e: CloudflareEnv): Promise<{ n: number; tail: string; model: string; status: string; ms: number; note: string }[]> {
  const models = geminiModels(e);
  const model = models.find((m) => m.includes('-lite')) || models[0];
  return Promise.all(geminiKeys(e).map(async (key, i) => {
    const t0 = Date.now();
    try {
      const res = await fetch(URL_CHAT, {
        method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
        body: JSON.stringify({ model, messages: [{ role: 'user', content: 'Reply with the single word OK.' }], max_tokens: 20, ...(model.startsWith('gemma') ? {} : { reasoning_effort: 'low' }) }),
        signal: AbortSignal.timeout(30_000),
      });
      const body = (await res.text().catch(() => '')).slice(0, 300);
      const note = res.ok ? '' : (body.match(/"message"\s*:\s*"([^"]+)/)?.[1] || body).slice(0, 160);
      return { n: i + 1, tail: keyTail(key), model, status: res.ok ? 'ok' : String(res.status), ms: Date.now() - t0, note };
    } catch (err) {
      return { n: i + 1, tail: keyTail(key), model, status: 'error', ms: Date.now() - t0, note: err instanceof Error ? err.message.slice(0, 160) : 'error' };
    }
  }));
}
