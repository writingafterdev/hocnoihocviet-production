import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readStream, StreamError } from '@/lib/ai/providers/sse';

const enc = new TextEncoder();
const delta = (d: object, extra: object = {}) => 'data: ' + JSON.stringify({ model: 'm', choices: [{ index: 0, delta: d }], ...extra }) + '\n\n';
/** Sends the pieces `every` ms apart; `open` leaves the connection open after them. */
const body = (parts: (string | Uint8Array)[], every = 0, open = false) => new ReadableStream<Uint8Array>({
  async start(c) {
    for (const p of parts) { if (every) await new Promise((r) => setTimeout(r, every)); try { c.enqueue(typeof p === 'string' ? enc.encode(p) : p); } catch { return; } }
    if (!open) try { c.close(); } catch { /* already cancelled */ }
  },
});
const fails = async (p: Promise<unknown>, status: string) => assert.rejects(p, (e) => e instanceof StreamError && e.status === status);

test('the pieces are joined, with the usage and the reason to stop; the thinking is left out', async () => {
  const r = await readStream(body([': ping\n\n', delta({ reasoning_content: 'hmm' }), delta({ content: '{"a":' }), delta({ content: '1}' }),
    'data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 9, completion_tokens: 5, prompt_tokens_details: { cached_tokens: 4 } } }) + '\n\ndata: [DONE]\n\n']), 1000);
  assert.equal(r.text, '{"a":1}'); assert.equal(r.finish, 'stop'); assert.equal(r.model, 'm');
  assert.deepEqual(r.usage, { input: 9, cached: 4, output: 5 });
});

test('a chunk cut in the middle of a Vietnamese letter still reads right', async () => {
  const all = enc.encode(delta({ content: 'mạch ý của bạn' }) + 'data: [DONE]\n\n');
  for (let k = 1; k < all.length; k += 7) assert.equal((await readStream(body([all.slice(0, k), all.slice(k)]), 1000)).text, 'mạch ý của bạn');
});

test('a connection cut half way is a failed call, never half a reply', async () => {
  await fails(readStream(body([delta({ content: '{"a":' })]), 1000), 'dropped');
  await fails(readStream(body([]), 1000), 'dropped');
});

test('an error inside the stream is a failed call', async () => {
  await fails(readStream(body([delta({ content: 'x' }), 'data: {"error":{"message":"upstream"}}\n\n']), 1000), 'stream_error');
});

test('a model that writes nothing is given up, pings or not; one that keeps thinking is not', async () => {
  let cut = 0;
  await fails(readStream(body([], 0, true), 60, () => { cut++; }), 'stalled');
  await fails(readStream(body(Array(20).fill(': ping\n\n'), 15, true), 80, () => { cut++; }), 'stalled');
  assert.equal(cut, 2);
  const r = await readStream(body([...Array(12).fill(delta({ reasoning_content: 'x' })), delta({ content: 'ok' }), 'data: [DONE]\n\n'], 15), 80);
  assert.equal(r.text, 'ok');
});
