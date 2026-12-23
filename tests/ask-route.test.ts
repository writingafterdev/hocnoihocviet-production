// Which provider answers what (lib/ai/ask.ts): grading is Vilao alone, a free account's small jobs start at Gemini, a paid account's at Vilao, and each takes over for the other.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ask, askStream } from '@/lib/ai/ask';

const row = { bind: () => row, first: async () => null, all: async () => ({ results: [] }), run: async () => ({ meta: { changes: 1 } }) };
const DB = { prepare: () => row, batch: async () => [] };
const setEnv = (o: object) => { (globalThis as Record<symbol, unknown>)[Symbol.for('__cloudflare-context__')] = { env: { DB, ...o }, ctx: {}, cf: {} }; };
const BOTH = { VILAO_API_KEY: 'v', GEMINI_API_KEYS: 'g' };

/** Runs one call with a pretend network and says which providers were asked, in order. `down`: the ones that answer with an error. */
async function asked(env: object, free: boolean, down: string[], call: () => Promise<unknown>) {
  const real = globalThis.fetch, mode = process.env.NODE_ENV, seen: string[] = [];
  // Outside local development an account with no Pro row is a free one.
  (process.env as Record<string, string>).NODE_ENV = free ? 'production' : 'development';
  setEnv(env);
  globalThis.fetch = (async (url: string) => {
    const who = /vilao/.test(String(url)) ? 'vilao' : /googleapis/.test(String(url)) ? 'gemini' : String(url);
    if (seen[seen.length - 1] !== who) seen.push(who);
    return down.includes(who) ? new Response('no', { status: 400 }) : Response.json({ choices: [{ message: { content: '{"a":1}' }, finish_reason: 'stop' }], usage: {} });
  }) as never;
  let out: unknown, error = '';
  try { out = await call(); if (out instanceof Response) out = await out.text(); } catch (err) { error = (err as Error).message; }
  finally { globalThis.fetch = real; (process.env as Record<string, string | undefined>).NODE_ENV = mode; }
  return { seen, out, error };
}
const schema = { type: 'object', required: ['a'], properties: { a: { type: 'number' } } };
const small = () => ask({ userId: 'u', kind: 'translate', task: 't', input: 'i', schema, grounded: false, counted: false });
const task1 = () => ask({ userId: 'u', kind: 'task1', task: 't', input: 'i', schema, grounded: false, counted: false });

test('a paid account: Vilao first, Gemini when Vilao fails', async () => {
  assert.deepEqual((await asked(BOTH, false, [], small)).seen, ['vilao']);
  const r = await asked(BOTH, false, ['vilao'], small);
  assert.deepEqual([r.seen, r.out], [['vilao', 'gemini'], { a: 1 }]);
});

test('a free account: Gemini first, Vilao when there is no Gemini', async () => {
  assert.deepEqual((await asked(BOTH, true, [], small)).seen, ['gemini']);
  const r = await asked({ VILAO_API_KEY: 'v' }, true, [], small);
  assert.deepEqual([r.seen, r.out], [['vilao'], { a: 1 }]);
});

test('grading asks Vilao alone, for free and paid, even when it fails', async () => {
  for (const free of [true, false]) {
    assert.deepEqual((await asked(BOTH, free, [], task1)).seen, ['vilao']);
    const bad = await asked(BOTH, free, ['vilao'], task1);
    assert.deepEqual(bad.seen, ['vilao']);
    assert.ok(bad.error);
    const essay = await asked(BOTH, free, [], () => askStream({ userId: 'u', kind: 'essay', label: 'scores', task: 't', input: 'i', schema, grounded: false }));
    assert.deepEqual(essay.seen, ['vilao']);
    assert.match(String(essay.out), /content_block_delta/);
  }
});

test('grading without a Vilao key says so and calls nobody', async () => {
  const r = await asked({ GEMINI_API_KEYS: 'g' }, false, [], task1);
  assert.deepEqual([r.seen, r.error], [[], 'not_configured']);
});

test('grading asks the combo; a broken reply goes to another group, not back to the combo (Vilao would send the stored one again)', async () => {
  const { callVilaoChain, vilaoVnd } = await import('@/lib/ai/providers/vilao');
  const real = globalThis.fetch, models: string[] = [];
  globalThis.fetch = (async (_u: string, init: { body: string }) => {
    const m = JSON.parse(init.body).model as string; models.push(m);
    return Response.json({ model: 'deepseek-v4.1-flash', choices: [{ message: { content: m === 'deepsek' ? '{"a":"cut' : '{"a":1}' }, finish_reason: 'stop' }], usage: {} });
  }) as never;
  try {
    const r = await callVilaoChain({ VILAO_API_KEY: 'x' } as never, true, { system: 's', input: 'i', maxTokens: 100, timeoutMs: 5000 });
    assert.deepEqual([r.text, models], ['{"a":1}', ['deepsek', 'creq/deepseek-v4.1-flash-req']]);
  } finally { globalThis.fetch = real; }
  const u = { input: 1000, output: 100 };
  assert.deepEqual(['deepsek/deepseek-v4.1-flash', 'deepsek/deepseek-v4.1-flash-req', 'chib/deepseek-v4.1-flash', 'creq/deepseek-v4.1-flash-req'].map((m) => vilaoVnd(m, u)), [8, 12, 3, 12]);
});
