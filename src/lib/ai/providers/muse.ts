/**
 * Muse Ember 1.1 (12/2026; it replaced Muse Spark 1.3 Contributor, which Meta stopped serving: model_not_found on every key) at low effort (about 22% cheaper than medium over 10 essays, 9 of 10 got the same band, measured on Spark) through OpenRouter, for Task 2 grading: first for an admin, after Gemini for everyone
 * else (see askStream). The key is the Cloudflare secret OPENROUTER_MUSE_KEY. A call takes 50-70 s.
 */
import { recordCost, recordTrial } from './cost';

export const MUSE_MODEL = 'meta/muse-ember-1.1';

export const museConfigured = (e: CloudflareEnv) => !!e.OPENROUTER_MUSE_KEY;

/** One chat completion on OpenRouter with the OPENROUTER_MUSE_KEY key (Muse by default; Haiku is the last step of grading). With `track`, every call is also logged to ai_trial (model, time, cost, tokens) to compare models. */
export async function callMuse(e: CloudflareEnv, { system, input, maxTokens, timeoutMs, model = MUSE_MODEL, effort = 'low', cheapest = false, track }: { system: string; input: string; maxTokens: number; timeoutMs: number; model?: string; effort?: 'minimal' | 'low'; /** Let OpenRouter pick the cheapest provider of the model (a model trial). */ cheapest?: boolean; track?: { userId: string; kind: string; label?: string; ref?: string } }) {
  const started = Date.now();
  let provider = '';
  const log = (ok: boolean, status: string, u: { usd?: number; input?: number; cached?: number; output?: number } = {}, stop = '') =>
    track ? recordTrial(e.DB, { userId: track.userId, kind: track.kind, model, ms: Date.now() - started, ok, status, usd: u.usd || 0, input: u.input || 0, cached: u.cached || 0, output: u.output || 0, stop, label: track.label, ref: track.ref, provider }) : Promise.resolve();
  let res: Response;
  try {
    res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + e.OPENROUTER_MUSE_KEY, 'content-type': 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({ model, ...(cheapest ? { provider: { sort: 'price' } } : {}), max_tokens: maxTokens, reasoning: { effort }, usage: { include: true }, messages: [{ role: 'system', content: system }, { role: 'user', content: input }] }),
    });
  } catch (err) { await log(false, err instanceof Error && err.name === 'TimeoutError' ? 'timeout' : 'network'); throw err; }
  const j = (await res.json().catch(() => ({}))) as { choices?: { message?: { content?: string }; finish_reason?: string }[]; usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number; prompt_tokens_details?: { cached_tokens?: number } }; id?: string; provider?: string; error?: unknown };
  provider = j.provider || '';
  const text = j.choices?.[0]?.message?.content || '';
  const used = { usd: Number(j.usage?.cost) || 0, input: j.usage?.prompt_tokens || 0, cached: j.usage?.prompt_tokens_details?.cached_tokens || 0, output: j.usage?.completion_tokens || 0 };
  // What OpenRouter billed for this call (dollars), one line per call: add them up to know what an essay cost.
  console.log('ai_cost', model, 'in', used.input, 'cached', used.cached, 'out', used.output, 'usd', j.usage?.cost ?? '?', (Date.now() - started) + 'ms', provider, j.id || '', res.status);
  // Billed even when the reply is empty or unusable.
  if (track) await recordCost(e.DB, track.userId, track.kind, used);
  const stop = j.choices?.[0]?.finish_reason === 'length' ? 'max_tokens' : 'end_turn';
  await log(res.ok && !!text, res.ok ? (text ? 'ok' : 'empty') : String(res.status), used, stop);
  if (!res.ok || !text) throw new Error('muse_http_' + res.status + (res.ok ? '_empty' : ''));
  return { text, stop, input: used.input, output: used.output };
}
