import assert from 'node:assert/strict';
import { test } from 'node:test';
import { closesAt, openAt } from '@/core/challenge/open';

const at = Date.parse('2026-12-24T13:00:00Z'), v = '2026-12-24T13:00:00Z';

test('the switch: closed, open, never set', () => {
  assert.equal(openAt('0', at), false);
  assert.equal(openAt('1', at), true);
  assert.equal(openAt(null, at), true);
  assert.equal(closesAt('1', at), null);
});

test('a closing time: open until 20:00 in Vietnam, closed from then on', () => {
  assert.equal(openAt(v, at - 1000), true);
  assert.equal(closesAt(v, at - 1000), v);
  assert.equal(openAt(v, at), false);
  assert.equal(openAt(v, at + 86_400_000), false);
  assert.equal(closesAt(v, at), null);
});
