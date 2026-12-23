import test from 'node:test';
import assert from 'node:assert/strict';
import { changesOf, pieces } from '../src/core/essay/changes';

const n = (before: string, after: string) => ({ label: 'x', text: 'y', before, after });
const join = (ps: { kind: string; text: string }[], not: string) => ps.filter((p) => p.kind !== not).map((p) => p.text).join(' ');

test('a rewrite that was polished later shows the first words and the ones standing now, at their place', () => {
  const texts = { intro: 'Food is common. I agree with this view.', body1: 'Shops near schools harm pupils.' };
  const notes = { 1: [n('Food is bad.', 'Shops near school is bad for student.')], 5: [n('Food is popular.', 'Food is common.'), n('Shops near school is bad for student.', 'Shops near schools harm pupils.')] };
  assert.deepEqual(changesOf(texts, notes, [1, 2, 3]).map((c) => [c.before, c.after, c.at]), [['Food is bad.', 'Shops near schools harm pupils.', { section: 'body1', from: 0, to: 31 }]]);
  assert.deepEqual(changesOf(texts, notes, [5]).map((c) => [c.before, c.after]), [['Food is popular.', 'Food is common.'], ['Shops near school is bad for student.', 'Shops near schools harm pupils.']]);
});

test('two polish rounds are one change; typed over is left out; a cut sentence has no place; one place is one change', () => {
  const texts = { intro: 'C one. D two joined.' };
  assert.deepEqual(changesOf(texts, { 5: [n('A one.', 'B one.'), n('B one.', 'C one.'), n('Q.', 'Gone now.')] }, [5]).map((c) => [c.before, c.after, c.notes.length]), [['A one.', 'C one.', 2]]);
  const cut = changesOf(texts, { 1: [n('Exercise daily.', '')] }, [1]);
  assert.deepEqual([cut[0].before, cut[0].at], ['Exercise daily.', undefined]);
  const both = changesOf(texts, { 1: [n('x one.', 'S1.'), n('x two.', 'S2.')], 5: [n('S1. S2.', 'D two joined.')] }, [1]);
  assert.deepEqual(both.map((c) => [c.before, c.after, c.notes.length]), [['x one. x two.', 'D two joined.', 2]]);
});

test('a rewrite of two sentences, polished one sentence at a time, is still one change', () => {
  const texts = { body1: 'Teams train weekly. They are therefore less inactive. Some disagree.', conclusion: 'A ban is wrong. These gains outweigh the sadness.' };
  const polish = [n('Teams practise weekly.', 'Teams train weekly.'), n('Therefore they sit less.', 'They are therefore less inactive.'), n('These benefits are bigger.', 'These gains outweigh the sadness.')];
  const notes = { 1: [n('They never get sick.', 'Teams practise weekly. Therefore they sit less.'), n('It is good.', 'A ban is wrong. These benefits are bigger.')], 5: polish };
  assert.deepEqual(changesOf(texts, notes, [1, 2, 3]).map((c) => [c.before, c.after, c.at!.section]), [
    ['They never get sick.', 'Teams train weekly. They are therefore less inactive.', 'body1'],
    ['It is good.', 'A ban is wrong. These gains outweigh the sadness.', 'conclusion'],
  ]);
  assert.equal(changesOf(texts, notes, [5]).length, 3);
});

test('kept words stay plain when most of the sentence is kept; otherwise the sentence is struck whole', () => {
  const a = 'For example, many students buy fried chicken and coke after school because their parents are busy.', b = a.replace('coke', 'sugary drinks');
  assert.deepEqual(pieces(a, b).map((p) => p.kind + ':' + p.text), ['same:For example, many students buy fried chicken and', 'old:coke', 'new:sugary drinks', 'same:after school because their parents are busy.']);
  assert.deepEqual(pieces('It is bad for you.', 'Such meals damage public health.').map((p) => p.kind), ['old', 'new']);
  for (const [x, y] of [[a, b], ['The government can also put a tax on fast food.', 'The government can also impose a tax on fast food, raising its price.']]) {
    assert.equal(join(pieces(x, y), 'new'), x); assert.equal(join(pieces(x, y), 'old'), y);
  }
  assert.deepEqual(pieces('', 'New.').map((p) => p.kind), ['new']);
});
