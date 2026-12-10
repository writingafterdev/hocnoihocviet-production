/**
 * Muse Spark 1.3 Contributor (low effort: about 22% cheaper than medium over 10 essays, 9 of 10 got the same band, 12/2026) through OpenRouter, for Task 2 grading: first for an admin, after Gemini for everyone
 * else (see askStream). The key is the Cloudflare secret OPENROUTER_MUSE_KEY. A call takes 50-70 s.
 */
import { recordCost } from './cost';

export const MUSE_MODEL = 'meta/muse-spark-1.3-contributor';

export const museConfigured = (e: CloudflareEnv) => !!e.OPENROUTER_MUSE_KEY;

/** One chat completion on OpenRouter with the OPENROUTER_MUSE_KEY key (Muse by default; Haiku is the last step of grading). */
export async function callMuse(e: CloudflareEnv, { system, input, maxTokens, timeoutMs, model = MUSE_MODEL, effort = 'low', track }: { system: string; input: string; maxTokens: number; timeoutMs: number; model?: string; effort?: 'minimal' | 'low'; track?: { userId: string; kind: string } }) {
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + e.OPENROUTER_MUSE_KEY, 'content-type': 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({ model, max_tokens: maxTokens, reasoning: { effort }, usage: { include: true }, messages: [{ role: 'system', content: system }, { role: 'user', content: input }] }),
  });
  const j = (await res.json().catch(() => ({}))) as { choices?: { message?: { content?: string }; finish_reason?: string }[]; usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number; prompt_tokens_details?: { cached_tokens?: number } }; id?: string; error?: unknown };
  const text = j.choices?.[0]?.message?.content || '';
  // What OpenRouter billed for this call (dollars), one line per call: add them up to know what an essay cost.
  console.log('ai_cost', model, 'in', j.usage?.prompt_tokens || 0, 'cached', j.usage?.prompt_tokens_details?.cached_tokens || 0, 'out', j.usage?.completion_tokens || 0, 'usd', j.usage?.cost ?? '?', j.id || '', res.status);
  // Billed even when the reply is empty or unusable.
  if (track) await recordCost(e.DB, track.userId, track.kind, { usd: Number(j.usage?.cost) || 0, input: j.usage?.prompt_tokens || 0, cached: j.usage?.prompt_tokens_details?.cached_tokens || 0, output: j.usage?.completion_tokens || 0 });
  if (!res.ok || !text) throw new Error('muse_http_' + res.status + (res.ok ? '_empty' : ''));
  return { text, stop: j.choices?.[0]?.finish_reason === 'length' ? 'max_tokens' : 'end_turn', input: j.usage?.prompt_tokens || 0, output: j.usage?.completion_tokens || 0 };
}
