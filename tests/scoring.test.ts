// Bands: the overall band is worked out the IELTS way, and grading replies become scores.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bandOf } from '@/features/task2/grading/scoring';
import { toScores } from '@/features/task2/grading/essay-parse';

test('bandOf rounds the average down to a half band, as ForumFlash does', () => {
  assert.equal(bandOf(7, 6, 6, 6), 6);
  assert.equal(bandOf(7, 8, 7, 7), 7);
  assert.equal(bandOf(8, 8, 7, 8), 7.5);
  assert.equal(bandOf(8, 8, 8, 8), 8);
  assert.equal(bandOf(6, 6, 6, 5), 5.5);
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
