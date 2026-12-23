// The same sentence twice is found by code; an example or a second sentence on one topic is not a repeat.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { doubles, quoteAt, repeatedIn, repeatsInBodies, sameSentence } from '@/core/essay/repeats';
import { applyLayerFixes, nextLayerFor } from '@/features/task2/grading/layers';
import { wholeScores } from '@/features/task2/grading/essay-parse';

const A = 'For instance, a clerk who finishes reports at midnight has only five hours of rest.';
test('a copied sentence is found, also with one word changed', () => {
  assert.equal(repeatsInBodies([{ id: 'body1', text: `Work is long. ${A} Phones matter too. ${A}` }]).length, 1);
  assert.ok(sameSentence(A, A.replace('five', 'four')));
});
test('an example, a related sentence and a short sentence are not repeats', () => {
  assert.equal(repeatedIn('People have urgent needs like feeding their families and paying the rent.', 'Many people have urgent needs that they must meet every month.'), null);
  assert.equal(repeatedIn('This is harmful.', 'This is harmful.'), null);
  assert.equal(repeatsInBodies([{ id: 'intro', text: A }, { id: 'conclusion', text: A }]).length, 0);
});
test('a system fix never puts in a sentence the essay already has', () => {
  const drafts = { body1: `${A} Phones is bad.` };
  assert.deepEqual(applyLayerFixes(drafts, [{ id: 'gra', items: [{ sectionId: 'body1', quote: 'Phones is bad.', fix: A }] }]).drafts, drafts);
  assert.equal(applyLayerFixes(drafts, [{ id: 'gra', items: [{ sectionId: 'body1', quote: 'Phones is', fix: 'Phones are' }] }]).drafts.body1, `${A} Phones are bad.`);
});
test('going on starts at the first layer that can raise a band', () => {
  assert.equal(nextLayerFor({ tr: 6, cc: 7, lr: 7, gra: 7 }, 7), 2);
  assert.equal(nextLayerFor({ tr: 7, cc: 7, lr: 6, gra: 7 }, 7), 5);
  assert.equal(nextLayerFor({ tr: 7, cc: 7, lr: 7, gra: 7 }, 7), 0);
});
test('criteria nested one brace too deep are put back; a missing one is left missing', () => {
  const s = (score: number) => ({ score, why: 'x' });
  const fixed = wholeScores({ criteria: { tr: s(5), cc: { tr: s(6), lr: s(7), gra: s(8) }, summary: 'S' } }) as { criteria: Record<string, { score: number }>; summary: string };
  assert.deepEqual(['tr', 'cc', 'lr', 'gra'].map((k) => fixed.criteria[k].score), [5, 6, 7, 8]);
  assert.equal(fixed.summary, 'S');
  const lost = { criteria: { tr: s(5), cc: { cc: {} }, lr: s(6), gra: s(6) } };
  assert.equal(wholeScores(lost), lost);
  // DeepSeek, 23/12/2026: the four scores are fine, the summary and the praise sit inside `criteria`.
  const late = wholeScores({ criteria: { tr: s(7), cc: s(7), lr: s(7), gra: s(7), summary: 'S', praise: 'P' } }) as { summary: string; praise: string };
  assert.equal(late.summary + late.praise, 'SP');
});

test('a comment that cuts a sentence written twice points at the later copy', () => {
  const text = `Work is long. ${A} Phones matter too. ${A}`;
  assert.equal(quoteAt(text, { quote: A, cut: true }), text.lastIndexOf(A));
  assert.equal(quoteAt(text, { quote: A }), text.indexOf(A));
  assert.equal(quoteAt(text, { quote: 'Phones matter too.', cut: true }), text.indexOf('Phones matter too.'));
  assert.equal(quoteAt(text, { quote: 'not here', cut: true }), -1);
});

test('a system fix that would say part of the sentence twice is left out', () => {
  const body = 'Firstly, people have an excessive workload. They must work overtime in the company and then bring work home, so they go to bed late.';
  const drafts = { body1: body };
  const bad = { sectionId: 'body1', quote: 'people have an excessive workload. They must work overtime', fix: 'Firstly, many employees must work overtime and then bring work home' };
  assert.deepEqual(applyLayerFixes(drafts, [{ id: 'lr', items: [bad] }]).drafts, drafts);
  assert.equal(doubles('They must work overtime ', 'at work', ' and then bring work home.', 'in the company'), true);
  assert.equal(doubles('Many people ', 'spend too much time on their phones', '.', 'use smartphone too much'), false);
  assert.equal(doubles('They ', 'must work late', ' in the company.'), false);
  assert.equal(doubles('He sleeps. ', 'He works late.', ' He works late at home.'), false);
});

test('a fix that says its own word twice is not put in', () => {
  assert.equal(doubles('They must ', 'work overtime at work', ' and then take work home.', 'work overtime in the company'), true);
  assert.equal(doubles('They ', 'work late', ' every day.', 'work until late'), false);
});
