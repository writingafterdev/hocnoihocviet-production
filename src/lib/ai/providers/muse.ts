/**
 * Admin-only grading on Muse Spark 1.3 Contributor (medium), through OpenRouter. The key is the Cloudflare secret
 * OPENROUTER_MUSE_KEY. The reply is sent as the same event stream as Gemini's, with a ping every 15 s (a Muse call takes
 * 50-70 s, and without bytes for about 100 s the gateway drops the request). When Muse can't answer, `fallback` (Gemini) does.
 */
import { logKindUse } from './gemini';

export const MUSE_MODEL = 'meta/muse-spark-1.3-contributor';

export const museConfigured = (e: CloudflareEnv) => !!e.OPENROUTER_MUSE_KEY;

async function callMuse(e: CloudflareEnv, { system, input, maxTokens, timeoutMs }: { system: string; input: string; maxTokens: number; timeoutMs: number }) {
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + e.OPENROUTER_MUSE_KEY, 'content-type': 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({ model: MUSE_MODEL, max_tokens: maxTokens, reasoning: { effort: 'medium' }, usage: { include: true }, messages: [{ role: 'system', content: system }, { role: 'user', content: input }] }),
  });
  const j = (await res.json().catch(() => ({}))) as { choices?: { message?: { content?: string }; finish_reason?: string }[]; usage?: { prompt_tokens?: number; completion_tokens?: number }; error?: unknown };
  const text = j.choices?.[0]?.message?.content || '';
  if (!res.ok || !text) throw new Error('muse_http_' + res.status + (res.ok ? '_empty' : ''));
  return { text, stop: j.choices?.[0]?.finish_reason === 'length' ? 'max_tokens' : 'end_turn', input: j.usage?.prompt_tokens || 0, output: j.usage?.completion_tokens || 0 };
}

export function streamMuse(e: CloudflareEnv, args: { system: string; input: string; maxTokens: number; kind?: string }, fallback: () => Promise<{ text: string; stop: string; model?: string }>): Response {
  const enc = new TextEncoder();
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const w = writable.getWriter();
  const send = (ev: unknown) => w.write(enc.encode('data: ' + JSON.stringify(ev) + '\n\n'));
  const ping = setInterval(() => { w.write(enc.encode(': ping\n\n')).catch(() => {}); }, 15_000);
  (async () => {
    try {
      let r: { text: string; stop: string };
      try {
        const m = await callMuse(e, { ...args, timeoutMs: 200_000 });
        console.log('ai_stream', 'muse', 'in=' + m.input, 'out=' + m.output);
        await logKindUse(e, args.kind, MUSE_MODEL);
        r = m;
      } catch (err) {
        console.warn('ai_muse_fallback', err instanceof Error ? err.message : err);
        const g = await fallback();
        await logKindUse(e, args.kind, g.model || 'gemini');
        r = g;
      }
      await send({ type: 'content_block_delta', delta: { type: 'text_delta', text: r.text } });
      await send({ type: 'message_delta', delta: { stop_reason: r.stop } });
    } catch (err) {
      console.error('ai_stream_failed', 'muse', err instanceof Error ? err.message : err);
      await send({ type: 'error' }).catch(() => {});
    } finally {
      clearInterval(ping);
      await w.close().catch(() => {});
    }
  })();
  return new Response(readable, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store' } });
}
