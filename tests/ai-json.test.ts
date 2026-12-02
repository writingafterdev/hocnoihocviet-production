// Reading model replies: the JSON is found in noisy text, cut-off replies are salvaged, and the plan check sends empty plans on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jsonPart, parseReply, salvage } from '@/lib/ai/json';
import { PLAN_BUDGET } from '@/lib/ai/budget-rules';

test('jsonPart finds the JSON inside other text', () => {
  assert.equal(jsonPart('noise {"a":1} tail'), '{"a":1}');
});

test('salvage keeps what a cut-off reply already has', () => {
  assert.deepEqual(salvage('{"a":1,"b":', ['a']), { a: 1, b: null });
});

test('parseReply reads a complete reply', () => {
  assert.deepEqual(parseReply('{"a":1}', 'end_turn', ['a']), { a: 1 });
});

test('the plan check rejects a plan with no sentences and passes one with sentences', () => {
  assert.equal(PLAN_BUDGET.check?.({ sentences: [] }), 'no sentences');
  assert.equal(PLAN_BUDGET.check?.({}), 'no sentences');
  assert.equal(PLAN_BUDGET.check?.({ sentences: [{ en: 'x' }] }), '');
});
