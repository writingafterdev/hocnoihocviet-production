import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addedKey, moveAnchors, smallTouch, type Anchors, type Texts } from '../src/core/essay/anchors';
import { findAnchors, placeEdits, takeBack } from '../src/features/task2/essay/write/typed';
import { closeTyping, newRound, viewRound, type Round } from '../src/features/task2/essay/write/round';
import { applyEdits } from '../src/features/task2/essay/InlineFix';
import { withBodies } from '../src/features/task2/essay/write/sections';

const task = (key: string, sectionId: string, quote: string, extra = {}) => ({ item: { key, sectionId, quote, where: '', text: '', hidden: true, ...extra }, crit: 'tr', title: key, ask: [], ok: '' });
const A = 'Local problems are small.', B = 'Citizens trust the city.', C = 'Ilon Mask is not successful every time.', D = 'Every state should focus on local problems.';
const drafts: Texts = { intro: 'I agree.', body1: A + ' ' + B, body2: '', body3: 'Global issues cost a lot. ' + C + ' ' + D, conclusion: 'In short, I agree.' };
const tasks = [task('fixA', 'body1', A), task('addB', 'body1', A, { add: true, fix: 'x' }), task('c', 'body3', C), task('d', 'body3', D)];
const list = tasks.map((t) => ({ key: t.item.key, item: t.item }));
const start = () => findAnchors(list, drafts, {}, () => false);
const there = (t: Texts, at: Anchors) => { for (const a of Object.values(at)) if (a) assert.ok(t[a.id]?.includes(a.quote), JSON.stringify(a)); };

test('a blank line taken out renumbers the paragraphs, and the comments go with their sentences', () => {
  const next = withBodies(drafts, drafts.body1 + '\n' + drafts.body3);
  const at = moveAnchors(start(), drafts, next);
  assert.deepEqual(at.c, { id: 'body2', quote: C });
  assert.deepEqual(at.d, { id: 'body2', quote: D });
  there(next, at);
});

test('typing inside a marked sentence keeps it marked, letter by letter', () => {
  let t = drafts, at = start();
  const type = (body3: string) => { const n = { ...t, body3 }; at = moveAnchors(at, t, n); t = n; };
  type(t.body3.replace('Ilon', 'Ion')); type(t.body3.replace('Ion', 'Eon')); type(t.body3.replace('Eon', 'Elon'));
  assert.equal(at.c!.quote, C.replace('Ilon', 'Elon'));
  assert.equal(at.d!.quote, D);
  assert.ok(smallTouch(C, at.c!.quote));
  type(t.body3.replace(at.c!.quote, ''));
  assert.equal(at.c, null);
  there(t, at);
});

test('several places changed at once: a sentence left as it was keeps its comment', () => {
  const next = { ...drafts, body3: drafts.body3.replace('Global issues', 'Worldwide problems').replace('focus on', 'work on') };
  const at = moveAnchors(start(), drafts, next);
  assert.deepEqual(at.c, { id: 'body3', quote: C });
});

test('a sentence written again is a rewrite, a word is a touch', () => {
  assert.ok(!smallTouch(D, 'Governments should therefore spend their limited budget on local roads and clean air first.'));
  assert.ok(smallTouch(D, D.replace('state', 'country')));
});

test('a new line in the middle of a marked sentence keeps the longer part', () => {
  const next = withBodies(drafts, [drafts.body1, '', drafts.body3.replace('not successful', 'not\nsuccessful')].join('\n'));
  const at = moveAnchors(start(), drafts, next);
  there(next, at);
  assert.equal(at.d!.id, 'body4');
});

test('fixes put in the essay: same text as before, and a comment on a sentence that was replaced stays with the new one', () => {
  const edits = { fixA: 'Local problems are quick to solve.', c: '__cut__' };
  const put = placeEdits(drafts, tasks as never, edits, start());
  for (const id of Object.keys(drafts)) assert.equal(put.texts[id], applyEdits(drafts[id], tasks.filter((t) => t.item.sectionId === id) as never, edits));
  assert.equal(put.at.fixA!.quote, edits.fixA);
  assert.equal(put.at.addB!.quote, edits.fixA);
  assert.equal(put.at.c, null);
  there(put.texts, put.at);
});

test('back to the comments: a fix that has not passed goes to its box as last typed, its own words return, the others keep their place', () => {
  const edits = { fixA: 'Local problems are quick to solve.', addB: 'They also cut fuel use.', d: 'Governments should spend locally first.' };
  const put = placeEdits(drafts, tasks as never, edits, start());
  // The student corrects a word of the last fix and takes the blank line out.
  const one = withBodies(put.texts, put.texts.body1 + '\n' + put.texts.body3), typed = { ...one, body2: one.body2.replace('locally first', 'at home first') };
  const at = moveAnchors(moveAnchors(put.at, put.texts, one), one, typed);
  const back = takeBack(typed, tasks.filter((t) => t.item.key === 'd' || t.item.key === 'addB') as never, edits, at);
  assert.equal(back.edits.d, 'Governments should spend at home first.');
  assert.equal(back.edits.addB, edits.addB);
  assert.equal(back.texts.body2, drafts.body3);
  assert.equal(back.texts.body1, edits.fixA + ' ' + B);
  assert.equal(back.at[addedKey('addB')], undefined);
  assert.deepEqual(back.at.addB, { id: 'body1', quote: edits.fixA });
  there(back.texts, back.at);
});

test('an essay saved before places were kept finds them again', () => {
  const texts = withBodies(drafts, 'Local problems are quick to solve. ' + B + '\n' + drafts.body3);
  const at = findAnchors(list, texts, { fixA: 'Local problems are quick to solve.' }, (k) => k === 'fixA');
  assert.deepEqual(at.d, { id: 'body2', quote: D });
  assert.deepEqual(at.addB, { id: 'body1', quote: 'Local problems are quick to solve.' });
});

// The round every screen with comments shares (write/round).
const P = 'Because inhabitants have restricted access to clinics, they fall ill more often. This lead to higher costs.';
const drill = [task('p0', 'para', 'Because inhabitants'), { ...task('p1', 'para', 'lead'), crit: 'gra', model: 'leads' }] as never[];

test('one round everywhere: the word left over beside a fix can be deleted in the text, and the fix goes back to its box to be checked', () => {
  const r: Round = { ...newRound(), edits: { p0: 'Having' } };
  const v = viewRound({ para: P }, drill, r);
  assert.ok(v.typed.texts.para.startsWith('Having have restricted'));
  const next = { para: v.typed.texts.para.replace('Having have', 'Having') };
  const typed: Round = { ...r, free: true, final: next, finalAt: moveAnchors(v.typed.at, v.typed.texts, next) };
  assert.deepEqual(viewRound({ para: P }, drill, typed).done, []);
  const back = closeTyping({ para: P }, drill, typed);
  assert.equal(back.round.edits.p0, 'Having');
  assert.equal(back.texts.para, P.replace(' have', ''));
  const again = viewRound(back.texts, drill, back.round);
  assert.ok(again.typed.texts.para.startsWith('Having restricted access'));
  assert.deepEqual(again.done, []);
});

test('one round everywhere: a one-word mistake put right by hand is fixed, a comment nobody touched is not', () => {
  const v = viewRound({ para: P }, drill, newRound());
  assert.deepEqual(v.done, []);
  const next = { para: P.replace('lead', 'leads') };
  assert.deepEqual(viewRound({ para: P }, drill, { ...newRound(), free: true, final: next, finalAt: moveAnchors(v.typed.at, v.typed.texts, next) }).done, ['p1']);
});

test('one round everywhere: a passed fix stays in the text when typing ends, and is never put in twice', () => {
  const r: Round = { ...newRound(), edits: { p0: 'Since residents' }, solved: ['p0'], free: true };
  const back = closeTyping({ para: P }, drill, r);
  assert.ok(back.texts.para.startsWith('Since residents have'));
  const v = viewRound(back.texts, drill, back.round);
  assert.equal(v.typed.texts.para, back.texts.para);
  assert.deepEqual(v.done, ['p0']);
});

test('one round everywhere: a box fix finished by hand in the text stays fixed when another comment is opened', () => {
  const m = [{ ...(drill[0] as object), model: 'Having' }, drill[1]] as never[];
  const r: Round = { ...newRound(), edits: { p0: 'Having' } }, v = viewRound({ para: P }, m, r);
  const next = { para: v.typed.texts.para.replace('Having have', 'Having') };
  const typed: Round = { ...r, free: true, final: next, finalAt: moveAnchors(v.typed.at, v.typed.texts, next) };
  assert.deepEqual(viewRound({ para: P }, m, typed).done, ['p0']);
  const back = closeTyping({ para: P }, m, typed);
  assert.ok(back.texts.para.startsWith('Having restricted'));
  assert.deepEqual(viewRound(back.texts, m, back.round).done, ['p0']);
});
