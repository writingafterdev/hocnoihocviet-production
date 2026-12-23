import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boxOf, DECK } from '../src/core/challenge/deal';
import { findDrillStatement } from '../src/content/drill';
import { chainsOfMacro } from '../src/content/drill';
import { aiErrorText, AiRequestError } from '../src/features/shared/ai/request';

test('every box of the Thử thách is found from the chain the browser sends', () => {
  for (const id of DECK) { const s = findDrillStatement(id)!; assert.equal(boxOf(DECK, s.promptId, s.start, s.end), id); }
});

test('the other chains of a box\'s macro are not boxes, so B and C stay locked', () => {
  const others = chainsOfMacro('B1').filter((c) => !DECK.includes(c.id));
  assert.ok(others.length > 0);
  for (const c of others) assert.equal(boxOf(DECK, c.promptId, c.start, c.end), null);
});

test('a refused call always says something', () => {
  assert.match(aiErrorText(new AiRequestError('locked')), /tài liệu/);
  assert.ok(aiErrorText(new AiRequestError('something-new' as never)));
});
