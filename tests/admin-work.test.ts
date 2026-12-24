import assert from 'node:assert/strict';
import { test } from 'node:test';
import { currentSections, essayRow, essayVersions, groupChains } from '@/core/admin/work';
import type { Attempt } from '@/core/attempt/types';

const scores = (band: number) => ({ band, tr: band, cc: band, lr: band, gra: band });
const item = (key: string, quote: string, more = {}) => ({ key, where: '', text: 'why', label: 'x', sectionId: 'body1', quote, ...more });
const base = (essay: object): Attempt => ({ id: 'a', promptId: 'p', mode: 'free', createdAt: 1, updatedAt: 2, chains: [], stance: '', essay: { bodies: [], drafts: {}, seconds: 0, review: null, ...essay } }) as Attempt;
const drafts = { intro: 'Intro here.', body1: 'He go home. It are late.', conclusion: 'The end.' };
const secs = (d: Record<string, string>) => [{ id: 'intro', label: 'Mở bài', text: d.intro }, { id: 'body1', label: 'Thân bài 1', text: d.body1 }, { id: 'conclusion', label: 'Kết bài', text: d.conclusion }];
const review = (more = {}) => ({ key: 'k', source: 'ai', scores: scores(6), sections: secs(drafts), groups: [{ id: 'gra', title: '', items: [item('w1', 'He go'), item('w2', 'It are')] }], ...more });

test('never graded: one version, as it reads now', () => {
  const v = essayVersions(base({ drafts }));
  assert.deepEqual(v.map((x) => x.name), ['Đang viết']);
  assert.equal(essayRow(base({}), 'q'), null);
});

test('rewrites that passed in their cards show in the text now; one that has not passed does not', () => {
  const a = base({ drafts, review: review(), fix: { view: 'fix', step: 0, solved: ['gra:w1'], before: drafts, edits: { 'gra:w1': 'He goes', 'gra:w2': 'It is' } } });
  assert.equal(currentSections(a)[1].text, 'He goes home. It are late.');
  assert.deepEqual(essayVersions(a).map((x) => x.name), ['Chấm lần 1', 'Đang sửa']);
});

test('a sentence the student took out leaves no mark behind', () => {
  const a = base({ drafts, review: review(), fix: { view: 'fix', step: 0, solved: ['gra:w1'], before: drafts, edits: { 'gra:w1': '__cut__' } } });
  assert.equal(currentSections(a)[1].text, 'home. It are late.');
});

test('typed in the whole essay: the typed bodies replace the saved ones', () => {
  const a = base({ drafts: { ...drafts, body2: 'Old.' }, review: review(), fix: { view: 'fix', step: 0, solved: [], before: drafts, final: { body1: 'New only.' } } });
  assert.deepEqual(currentSections(a).map((s) => s.text), ['Intro here.', 'New only.', 'The end.']);
});

test('graded, then changed and graded again: the first text comes back from the kept original', () => {
  const now = { ...drafts, body1: 'He goes home.' };
  const a = base({ drafts: now, review: review({ scores: scores(7), sections: secs(now), cascade: { layer: 1, done: [], news: [], original: secs(drafts).map((s) => s.label + '\n' + s.text).join('\n\n'), first: scores(6) } }) });
  const v = essayVersions(a);
  assert.deepEqual(v.map((x) => [x.name, x.scores?.band]), [['Chấm lần 1', 6], ['Chấm lần 2', 7]]);
  assert.equal(v[0].sections[1].text, drafts.body1);
  assert.equal(essayRow(a, 'q')?.first, 6);
});

test('mạch ý: checks of the same one are grouped oldest first; a passed one whose check was kept is not shown twice', () => {
  const c = { ref: 'mac-A1', sentence: 'S', start: 'Start', end: 'End' };
  const g = groupChains(
    [{ ...c, at: 20, steps: ['a', 'b'], notes: [], good: true }, { ...c, at: 10, steps: ['a'], notes: [{ type: 'jump', text: 't' }], good: false }],
    [{ ...c, ref: 'mac-A1-1', at: 21, steps: ['a', 'b'], errs: [] }, { ...c, ref: 'x', start: 'Other', at: 5, steps: ['z'], errs: [] }],
  );
  assert.deepEqual(g.map((x) => x.tries.map((t) => t.at)), [[10, 20], [5]]);
  assert.equal(g[0].tries[0].notes[0].label, 'Nhảy cóc');
});

test('each comment goes with the text that has its words: ideas on the first text, words and grammar on the one being fixed', () => {
  const now = { ...drafts, body1: 'He go home early. It are late.' };
  const a = base({ drafts: now, review: review({ groups: [{ id: 'gra', title: '', items: [item('w1', 'He go home early'), item('w2', 'It are late')] }], cascade: { layer: 0, done: [], news: [], original: '', notes: { 1: [{ label: 'idea', text: 't', before: 'He go home.', after: 'He go home early.' }] } } }),
    fix: { view: 'fix', step: 0, solved: ['gra:w1'], before: now, edits: { 'gra:w1': 'He goes home early' } } });
  const v = essayVersions(a);
  assert.deepEqual(v.map((x) => [x.name, x.notes.map((n) => n.quote)]), [['Chấm lần 1', ['He go home.', 'It are late']], ['Đang sửa', ['He go home early']]]);
  assert.equal(v[1].notes[0].mine, 'He goes home early');
});
