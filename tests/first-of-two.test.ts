import assert from 'node:assert/strict';
import { test } from 'node:test';
import { firstOfTwo } from '@/lib/ai/providers/vilao';

const after = <T,>(ms: number, v: T, bad = false) => new Promise<T>((ok, no) => setTimeout(() => (bad ? no(new Error('x')) : ok(v)), ms));
const run = async (first: { ms: number; bad?: boolean }, writing: boolean) => {
  const calls: number[] = [], t0 = Date.now();
  const got = await firstOfTwo((n) => { calls.push(Date.now() - t0); return n ? after(10, 'second') : after(first.ms, 'first', first.bad); }, 40, () => writing, 120);
  return { got, calls };
};

test('a fast reply: no second try', async () => {
  const r = await run({ ms: 10 }, false);
  assert.deepEqual([r.got, r.calls.length], ['first', 1]);
});

test('nothing written by the first mark: the second starts there', async () => {
  const r = await run({ ms: 200 }, false);
  assert.equal(r.got, 'second');
  assert.ok(r.calls[1] >= 35 && r.calls[1] < 100);
});

test('writing by the first mark: left alone, no second try if it ends before the late mark', async () => {
  const r = await run({ ms: 80 }, true);
  assert.deepEqual([r.got, r.calls.length], ['first', 1]);
});

test('writing but still not done at the late mark: the second starts', async () => {
  const r = await run({ ms: 250 }, true);
  assert.equal(r.got, 'second');
  assert.ok(r.calls[1] >= 110);
});

test('a failure starts the second at once, writing or not', async () => {
  const r = await run({ ms: 5, bad: true }, true);
  assert.equal(r.got, 'second');
  assert.ok(r.calls[1] < 35);
});
