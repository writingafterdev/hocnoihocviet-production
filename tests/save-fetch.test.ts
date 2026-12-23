import test from 'node:test';
import assert from 'node:assert/strict';
import { applyEdits, beforeFix } from '../src/features/task2/essay/InlineFix';
import { fitsKeepalive, saveFetch } from '../src/lib/save-fetch';

test('a save is measured in bytes: Vietnamese letters weigh 2 or 3 each', () => {
  assert.equal(fitsKeepalive('a'.repeat(50000)), true);
  assert.equal(fitsKeepalive('ế'.repeat(30000)), false);
});

test('a keepalive save the browser refuses is sent again as a normal one', async () => {
  const sent: (boolean | undefined)[] = [];
  const send = (async (_u: string, o: RequestInit) => { sent.push(o.keepalive); if (o.keepalive) throw new TypeError('Failed to fetch'); return new Response('{}'); }) as unknown as typeof fetch;
  assert.equal((await saveFetch('/x', { method: 'PUT', body: '{}' }, send)).status, 200);
  assert.deepEqual(sent, [true, undefined]);
  sent.length = 0;
  await saveFetch('/x', { method: 'PUT', body: 'ế'.repeat(30000) }, send);
  assert.deepEqual(sent, [undefined]);
});

test('a fix whose words were saved but not its tick can still be checked', () => {
  const t = { item: { key: 'k', quote: 'It is bad.' } } as unknown as Parameters<typeof beforeFix>[1];
  const was = 'One. It is bad. Two.', now = 'One. It harms children. Two.';
  assert.equal(beforeFix(was, t, 'It harms children.'), null);
  assert.equal(beforeFix(now, t, 'It harms children.'), was);
  assert.equal(applyEdits(was, [t], { k: 'It harms children.' }), now);
});
