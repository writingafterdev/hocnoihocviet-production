import test from 'node:test';
import assert from 'node:assert/strict';
import { dropUnsaved, keepUnsaved, markOf, takeUnsaved } from '../src/features/attempts/unsaved';

const store: Record<string, string> = {};
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: new Proxy(store, { get: (t, k: string) => (k === 'getItem' ? (x: string) => t[x] ?? null : k === 'setItem' ? (x: string, v: string) => { t[x] = v; } : k === 'removeItem' ? (x: string) => { delete t[x]; } : t[k]) }) });
const work = { id: 'a1', essay: { drafts: { intro: 'Mới, band 8.' } } };

test('scores that arrived after the sign-out come back while the server still holds the version before them', () => {
  keepUnsaved(work, ['v1', null]);
  assert.deepEqual(takeUnsaved('a1', 'v1'), work);
  // Read, not taken away: it goes only once the server has it.
  assert.deepEqual(takeUnsaved('a1', 'v1'), work);
  dropUnsaved('a1');
  assert.equal(takeUnsaved('a1', 'v1'), null);
});

test('a save that reached the server without its answer still counts as the version it was made from', () => {
  keepUnsaved(work, ['v1', 'v2']);
  assert.deepEqual(takeUnsaved('a1', 'v2'), work);
});

test('an essay changed on another device since is never written over, and the old copy is thrown away', () => {
  keepUnsaved(work, ['v1']);
  assert.equal(takeUnsaved('a1', 'v3 from the phone'), null);
  assert.equal(takeUnsaved('a1', 'v1'), null);
});

test('a copy is for its own essay, for seven days; old ones are cleared when a new one is kept', () => {
  keepUnsaved(work, ['v1']);
  assert.equal(takeUnsaved('b2', 'v1'), null);
  const k = Object.keys(store)[0]; store[k] = JSON.stringify({ ...JSON.parse(store[k]), at: Date.now() - 8 * 86_400_000 });
  keepUnsaved({ id: 'c3' }, ['x']);
  assert.deepEqual(Object.keys(store), [k.replace('a1', 'c3')]);
  assert.notEqual(markOf('ab'), markOf('ba'));
});
