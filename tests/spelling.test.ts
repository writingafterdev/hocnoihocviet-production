import test from 'node:test';
import assert from 'node:assert/strict';
import { wordStates } from '../src/core/essay/matching';

const ok = (target: string, typed: string) => wordStates(target, typed + ' ').every((x) => x.s === 'ok');

test('American spelling matches a British target and the other way round', () => {
  assert.ok(ok('Their behaviour at school improves.', 'Their behavior at school improves.'));
  assert.ok(ok('Their behavior at school improves.', 'Their behaviour at school improves.'));
  assert.ok(ok('Governments should organise campaigns.', 'Governments should organize campaigns.'));
  assert.ok(ok('The city centre is crowded.', 'The city center is crowded.'));
  assert.ok(ok('She travelled abroad.', 'She traveled abroad.'));
  assert.ok(ok('A strong defence matters.', 'A strong defense matters.'));
  assert.ok(ok('We should analyse the data.', 'We should analyze the data.'));
});

test('different words still do not match', () => {
  assert.ok(!ok('We advise caution.', 'We adviz caution.'));
  assert.ok(!ok('It takes an hour.', 'It takes an hor.'));
  assert.ok(!ok('Their behaviour improves.', 'Their behaviours improves.'));
  assert.ok(!ok('You should exercise often.', 'You should exercize often.'));
});

test('a word typed halfway is still on track', () => {
  const s = wordStates('Their behaviour improves.', 'Their behavi');
  assert.equal(s[1].s, 'part');
});
