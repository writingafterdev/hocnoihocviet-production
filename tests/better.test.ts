import test from 'node:test';
import assert from 'node:assert/strict';
import { shortCrits, toNotes, toSample, toWords } from '../src/features/task2/grading/better';
import { typedOut } from '../src/core/essay/matching';
import { applyEdits } from '../src/features/task2/essay/InlineFix';
import type { FixTask } from '../src/features/task2/essay/FixFlow';

const sections = [{ id: 'intro', label: 'Mở bài', text: 'It is popular. I agree with this. It is good.' }];
const note = (old: string, now: string, more = {}) => ({ id: 'intro', old, after: '', new: now, crit: 'tr', label: 'Tên', why: 'Vì sao.', how: 'Làm gì.', ...more });
const read = (notes: unknown[], top: string[] = []) => toNotes({ top, notes }, sections);
const items = (notes: unknown[]) => read(notes)!.groups.flatMap((g) => g.items).sort((a, b) => a.at! - b.at!);

test('each difference is a comment that hides its band 8 words, in the order of the essay', () => {
  const got = items([note('It is good.', '', { how: '' }), note('It is popular.', 'Fast food is popular.', { crit: 'cc', why: '**y**' })]);
  assert.deepEqual(got.map((x) => [x.at, x.quote, x.fix, x.hidden, x.cut, x.text]), [[1, 'It is popular.', 'Fast food is popular.', true, undefined, 'y'], [2, 'It is good.', undefined, true, true, 'Vì sao.']]);
  assert.equal(got[1].how, 'Bỏ câu này.');
  assert.ok(got.every((x) => !(x.text + x.how + x.label).includes('Fast food')));
});

test('an added sentence stands after the one it answers; a sentence is commented on once; a place that is not in the essay is left out', () => {
  const got = items([note('', 'B.', { after: 'It is popular.' }), note('It is popular.', 'A.'), note('It is popular. I agree with this.', 'C.'), note('Not there.', 'D.'), note('', 'E.', { after: 'It is popular.' })]);
  assert.deepEqual(got.map((x) => [x.quote, x.fix, !!x.add]), [['It is popular.', 'A.', false], ['It is popular.', 'B.', true]]);
});

test('nothing left to compare is an answer; an unreadable reply is not', () => {
  assert.equal(items([]).length, 0);
  assert.equal(toNotes({ sections: [] }, sections), null);
  assert.equal(read([note('Not there.', 'D.')]), null);
  assert.equal(read([note('It is popular.', 'A.')], ['a', 'b', 'c', 'd'])!.top.length, 3);
});

test('a rewrite, the sentence added after it and a cut all land in the essay at once', () => {
  const tasks = items([note('It is popular.', 'A.'), note('', 'B.', { after: 'It is popular.' }), note('It is good.', '')]).map((item) => ({ item, crit: 'tr', title: '', ask: [], ok: '' }) as unknown as FixTask);
  const edits = Object.fromEntries(tasks.map((t, i) => [t.item.key, ['Fast food is everywhere.', 'This worries doctors.', '__cut__'][i]]));
  assert.equal(applyEdits(sections[0].text, tasks, edits), 'Fast food is everywhere. This worries doctors. I agree with this.');
});

test('only the criteria still under band 8 are handed to the next version', () => {
  assert.deepEqual(shortCrits({ tr: 7, cc: 8, lr: 7, gra: 8 }), ['tr', 'lr']);
  assert.deepEqual(shortCrits({ tr: 8, cc: 9, lr: 8, gra: 8 }), []);
});

test('each polished sentence is a comment to type out, in the order of the essay; what is not in the essay is left out', () => {
  const got = toWords({ fixes: [{ id: 'zz', old: 'It is good.', new: 'It is useful.', crit: 'gra', label: 'Từ chung', why: 'y' }, { id: 'intro', old: 'It is popular.', new: 'It is widespread.', crit: 'lr' }, { id: 'intro', old: 'It is popular. I agree with this.', new: 'Z.' }, { id: 'intro', old: 'Not there.', new: 'X.' }] }, sections)!;
  const all = got.flatMap((g) => g.items.map((x) => [g.id, x.at, x.quote, x.fix, x.copy, !!x.hidden]));
  assert.deepEqual(all, [['lr', 1, 'It is popular.', 'It is widespread.', true, false], ['gra', 2, 'It is good.', 'It is useful.', true, false]]);
  assert.equal(toWords({}, sections), null);
  assert.equal(toWords({ fixes: [] }, sections)!.flatMap((g) => g.items).length, 0);
});

test('a sentence counts as typed out only with every word right, none missing and none added', () => {
  const now = 'Many countries, however, have realised this.';
  assert.ok(typedOut(now, 'many countries however have realized this'));
  assert.ok(!typedOut(now, 'Many country, however, have realised this.'));
  assert.ok(!typedOut(now, 'Many countries, however, have realised'));
  assert.ok(!typedOut(now, now + ' It is good.'));
  assert.ok(!typedOut(now, ''));
});

test('the band 8 version needs every paragraph', () => {
  const two = [...sections, { id: 'body1', label: 'Thân bài 1', text: 'X.' }];
  assert.equal(toSample({ sections: [{ id: 'intro', text: 'A.' }] }, two), null);
  assert.match(toSample({ sections: [{ id: 'body1', text: 'B.' }, { id: 'intro', text: 'A.' }] }, two)!, /A\.[\s\S]*B\./);
});
