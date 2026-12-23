/**
 * Task 2 grading as an event stream, trying each step in turn until one answers. A ping goes out every 15 s: a step can take
 * a minute or more, and without bytes for about 100 s the gateway drops the request. `name` is what the admin's
 * "Ai trả lời việc gì" records for the step that answered.
 */
import { fixCjk } from './cjk';
import { logKindUse } from './gemini';

export interface Step { name: string; run: () => Promise<{ text: string; stop: string; model?: string }> }

export function streamChain(e: CloudflareEnv, kind: string, steps: Step[], onFail?: () => Promise<void>): Response {
  const enc = new TextEncoder();
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const w = writable.getWriter();
  const send = (ev: unknown) => w.write(enc.encode('data: ' + JSON.stringify(ev) + '\n\n'));
  const ping = setInterval(() => { w.write(enc.encode(': ping\n\n')).catch(() => {}); }, 15_000);
  (async () => {
    try {
      let r: { text: string; stop: string } | null = null;
      for (const step of steps) {
        try {
          const got = await step.run();
          // Chinese characters in a reply are translated back, whichever model wrote it; if that fails the next model answers.
          got.text = await fixCjk(e, kind, got.text);
          console.log('ai_stream', kind, step.name, got.model || '');
          await logKindUse(e, kind, got.model || step.name);
          r = got;
          break;
        } catch (err) {
          console.warn('ai_chain_next', kind, step.name, err instanceof Error ? err.message : err);
        }
      }
      if (!r) throw new Error('all_steps_failed');
      await send({ type: 'content_block_delta', delta: { type: 'text_delta', text: r.text } });
      await send({ type: 'message_delta', delta: { stop_reason: r.stop } });
    } catch (err) {
      console.error('ai_stream_failed', kind, err instanceof Error ? err.message : err);
      await onFail?.().catch(() => {});
      await send({ type: 'error' }).catch(() => {});
    } finally {
      clearInterval(ping);
      await w.close().catch(() => {});
    }
  })();
  return new Response(readable, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store' } });
}
