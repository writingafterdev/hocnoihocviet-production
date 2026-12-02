/** The main route: Claude through the Messages API, called directly or through OpenRouter (AI_BASE_URL). */
import { AiError } from '../errors';
import { TIMEOUT_MS, type AiKind } from '../config';
import { JSON_RULE } from '../system';
import { METHOD } from '../prompts/method';

export interface MessagesArgs {
  task: string; input: string; schema?: Record<string, unknown>; effort?: 'low' | 'medium' | 'high'; maxTokens?: number; grounded?: boolean; tail?: string;
}

const BETA = 'server-side-fallback-2026-07-01';

/** Claude, called directly (claude-…) or through OpenRouter (anthropic/claude-…). */
export const isClaude = (model: string) => /^(anthropic\/)?claude-/.test(model);
/** AI_BASE_URL is OpenRouter (https://openrouter.ai/api): Bearer auth, its own provider routing instead of `fallbacks`. */
export const viaOpenRouter = (e: CloudflareEnv) => /openrouter\.ai/.test(e.AI_BASE_URL || '');
export const messagesUrl = (e: CloudflareEnv) => (e.AI_BASE_URL || 'https://api.anthropic.com').replace(/\/+$/, '') + '/v1/messages';
export function messagesHeaders(e: CloudflareEnv, model: string): Record<string, string> {
  const base = { 'content-type': 'application/json', 'anthropic-version': '2023-06-01' };
  if (viaOpenRouter(e)) return { ...base, authorization: 'Bearer ' + e.ANTHROPIC_API_KEY };
  return { ...base, 'x-api-key': e.ANTHROPIC_API_KEY, ...(isClaude(model) ? { 'anthropic-beta': BETA } : {}) };
}

/**
 * The Messages API request: the book's method + the task as system prompt (both cached), the student's work as input.
 * Claude models cache for 1 hour: a student pauses between Gợi ý / Kiểm tra presses for longer than the default
 * 5 minutes, and a cache read costs a tenth of a fresh input token. The task block is shared by every call of the same
 * feature (and the same output shape: an enforced shape is part of the cached prefix).
 * With `tail`, the input is cached too and the tail follows it uncached (see Ask.tail in ask.ts).
 */
export function messagesBody(model: string, openRouter: boolean, { task, input, schema, effort = 'medium', maxTokens = 16000, grounded = true, tail }: MessagesArgs): Record<string, unknown> {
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

interface Message {
  content: { type: string; text?: string }[];
  stop_reason: string;
  usage: { input_tokens?: number; output_tokens?: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number };
}

/** POST /v1/messages with a time limit per attempt and one retry on network errors, 429 and 5xx. */
export async function callMessages(e: CloudflareEnv, kind: AiKind, model: string, body: Record<string, unknown>): Promise<Message> {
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
