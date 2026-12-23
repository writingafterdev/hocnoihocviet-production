import test from 'node:test';
import assert from 'node:assert/strict';
import { contentKey } from '../src/features/attempts/content-key';
import type { Attempt } from '../src/core/attempt/types';

const base = { chains: [], checks: {}, stance: '', essay: { bodies: [], drafts: { intro: 'A.' }, seconds: 10, review: null, mode: 'free', notes: '' } } as unknown as Attempt;
const withEssay = (by: object) => ({ ...base, essay: { ...base.essay, ...by } }) as Attempt;

test('the band 8 version is saved as soon as it arrives, and so is what the student types beside it', () => {
  const row = { old: 'A.', new: 'B.', crit: 'tr', big: true, why: '' };
  const made = withEssay({ better: { key: '', top: [], sections: [{ id: 'intro', label: '', rows: [row] }] } });
  const typed = withEssay({ better: { key: '', top: [], sections: [{ id: 'intro', label: '', rows: [{ ...row, typed: 'My' }] }] } });
  assert.notEqual(contentKey(base), contentKey(made));
  assert.notEqual(contentKey(made), contentKey(typed));
});

test('the timer alone does not trigger a save', () => {
  assert.equal(contentKey(base), contentKey(withEssay({ seconds: 11 })));
});
