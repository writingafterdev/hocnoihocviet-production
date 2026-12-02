// Viết có hướng dẫn: the rough khung, typing feedback, hints and the meaning chunks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roughFrame } from '@/lib/ai/guided-essay';
import { chunkSpans, hint, hintLetters, wordStates } from '@/features/task2/guided/matching';

test('roughFrame keeps a khung that is already rough', () => {
  assert.equal(roughFrame('When … , … to … instead of …'), 'When … , … to … instead of …');
});

test('roughFrame cuts a full sentence down to its joining words', () => {
  assert.equal(roughFrame('Since many families cannot afford tuition, governments should cover the cost, which would widen access.'), 'Since … , … , which … .');
  assert.equal(roughFrame('Not only does remote study save travel time, but it also allows workers to attend classes.'), 'Not only … , but … also … to … .');
});

test('roughFrame keeps at most 5 fixed words', () => {
  const out = roughFrame('When and but to while so that which who and but to while');
  assert.ok(out.split(/\s+/).filter((w) => /[a-z]/i.test(w)).length <= 5, out);
});

test('wordStates marks right, partly typed and untyped words', () => {
  assert.deepEqual(wordStates('Governments should pay', 'Governments shou').map((w) => w.s), ['ok', 'part', null]);
});

test('hint shows the first letters and masks the rest', () => {
  assert.equal(hintLetters('education'), 1);
  assert.equal(hint('education'), 'e********');
});

test('chunkSpans finds each English chunk in order, or gives up', () => {
  assert.deepEqual(chunkSpans('Cheap flights help students travel', [{ en: 'Cheap flights' }, { en: 'help students travel' }]), [[0, 1], [2, 4]]);
  assert.equal(chunkSpans('Cheap flights help students travel', [{ en: 'expensive trains' }]), null);
});
