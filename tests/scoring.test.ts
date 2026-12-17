// Bands: the overall band is worked out the IELTS way, and grading replies become scores.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bandOf } from '@/features/task2/grading/scoring';
import { toScores } from '@/features/task2/grading/essay-parse';

test('bandOf rounds the average the IELTS way (.25 up to .5, .75 up to the next band)', () => {
  assert.equal(bandOf(7, 6, 6, 6), 6.5);
  assert.equal(bandOf(6, 6, 6, 5), 6);
  assert.equal(bandOf(7, 7, 7, 7), 7);
  assert.equal(bandOf(7, 7, 6, 6), 6.5);
});

test('toScores turns a grading reply into bands and trimmed text', () => {
  const r = toScores({ summary: ' Good. ', criteria: {
    tr: { score: 7, why: ' a ', next: 'b' }, cc: { score: 6, why: '', next: '' },
    lr: { score: 7, why: '', next: '' }, gra: { score: 6, why: '', next: '' } } });
  assert.deepEqual(r.scores, { tr: 7, cc: 6, lr: 7, gra: 6, band: 6.5 });
  assert.equal(r.summary, 'Good.');
  assert.equal(r.criteria.tr.why, 'a');
});
