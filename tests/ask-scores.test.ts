import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AiRequestError } from '../src/features/shared/ai/request';
import { askScores } from '../src/features/task2/grading/scoring';

const marks = (tr: number, cc: number, lr: number, gra: number) => ({ criteria: { tr: { score: tr }, cc: { score: cc }, lr: { score: lr }, gra: { score: gra } } });
// Seen 22/12/2026: Coherence nested in itself, Lexical Resource and Grammar missing. Read as it is, it would be band 4 for an essay of 7.5.
const cut = { criteria: { tr: { score: 7 }, cc: { cc: { score: 7 }, score: 7 } } };
const replies = (...list: Record<string, unknown>[]) => { let n = 0; return { call: async () => list[Math.min(n++, list.length - 1)], used: () => n }; };

test('a scores reply with criteria missing is asked again, never read as band 1', async () => {
  const r = replies(cut, cut, marks(7, 7, 7, 8));
  assert.deepEqual(await askScores(r.call), marks(7, 7, 7, 8));
  assert.equal(r.used(), 3);
});

test('when every reply is incomplete the grading fails instead of giving a wrong band', async () => {
  await assert.rejects(askScores(replies(cut).call));
});

test('the first complete reading stands, band 8 included', async () => {
  const r = replies(marks(8, 8, 8, 8), marks(7, 7, 7, 7));
  assert.deepEqual(await askScores(r.call), marks(8, 8, 8, 8));
  assert.equal(r.used(), 1);
});

test('an unreadable reply is asked again, a limit error is not', async () => {
  let n = 0;
  assert.deepEqual(await askScores(async () => { if (!n++) throw new AiRequestError('bad_output'); return marks(6, 6, 6, 6); }), marks(6, 6, 6, 6));
  let m = 0;
  await assert.rejects(askScores(async () => { m++; throw new AiRequestError('limit'); }));
  assert.equal(m, 1);
});
