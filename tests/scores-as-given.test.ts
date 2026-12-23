import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toProblems, toScores } from '../src/features/task2/grading/essay-parse';

const criteria = { tr: { score: 8 }, cc: { score: 8 }, lr: { score: 7 }, gra: { score: 8 } } as never;

test('the scores are the ones the grader gave, whatever the position check says', () => {
  for (const fit of ['ok', 'adjust', 'wrong']) assert.deepEqual(toScores({ position: { fit, asks: 'Đề hỏi khác' }, criteria }).scores, { tr: 8, cc: 8, lr: 7, gra: 8, band: 7.5 });
});

test('the notice about the prompt still shows beside the scores', () => {
  assert.equal(toScores({ position: { fit: 'adjust', asks: 'Đề hỏi khác' }, criteria }).missed, 'Đề hỏi khác');
  assert.equal(toScores({ position: { fit: 'wrong', asks: 'Đề hỏi khác' }, criteria }).misread?.asks, 'Đề hỏi khác');
});

test('listed problems keep a known type and words that are in the essay, each once', () => {
  const secs = [{ id: 'body1', text: 'People has too many works to do.' }, { id: 'body2', text: 'The first effect is on the health.' }];
  const p = (kind: string, sectionId: string, quote: string) => ({ kind, sectionId, quote, note: 'x' });
  const out = toProblems([p('lr-sai-nghia', 'body1', 'too many works'), p('lr-chinh-ta', 'body1', 'too many works'), p('cc-cau-rong', 'body1', 'The first effect is on the health.'), p('bịa', 'body1', 'People'), p('gra-chu-vi', 'body1', 'He go')], secs);
  assert.deepEqual(out.map((x) => [x.kind, x.sectionId]), [['lr-sai-nghia', 'body1'], ['cc-cau-rong', 'body2']]);
  assert.deepEqual(toProblems(undefined, secs), []);
});
