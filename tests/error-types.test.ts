// Error types: each grading comment is filed under a known type of its criterion, for "Lần sau" and Thư viện lỗi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanKind, ERROR_TYPES, kindRules } from '@/lib/error-types';
import { toFlowItems, toItems } from '@/features/task2/grading/essay-parse';

const sections = [{ id: 'b1', label: 'Thân bài 1', text: 'Government should invest in schools. They do a decision.' }];
const c = (quote: string, kind: string) => ({ criterion: 'gra', sectionId: 'b1', quote, label: 'x', kind, text: 'vì sao', fix: 'y', chainId: '', step: -1 });

test('type ids are unique and every criterion has types', () => {
  assert.equal(new Set(ERROR_TYPES.map((t) => t.id)).size, ERROR_TYPES.length);
  for (const k of ['tr', 'cc', 'lr', 'gra']) assert.ok(ERROR_TYPES.some((t) => t.crit === k));
  for (const t of ERROR_TYPES) { assert.ok(t.rule.length > 10, t.id + ' has a rule'); assert.ok(t.example.includes('✓') || t.example.length > 10, t.id + ' has an example'); }
});

test('the grader cannot file a comment under the merged-away type', () => {
  assert.equal(cleanKind('tr-thieu-can-cu', 'tr'), undefined);
});

test('cleanKind keeps a known type of the criterion and drops anything else', () => {
  assert.equal(cleanKind('gra-mao-tu', 'gra'), 'gra-mao-tu');
  assert.equal(cleanKind('gra-mao-tu', 'lr'), undefined);
  assert.equal(cleanKind('khac', 'gra'), undefined);
  assert.equal(cleanKind('bịa', ['tr', 'cc']), undefined);
  assert.equal(cleanKind('cc-nhay-coc', ['tr', 'cc']), 'cc-nhay-coc');
  assert.equal(cleanKind(undefined, 'tr'), undefined);
});

test('toItems carries the kind of a comment, and none when the AI sent a wrong one', () => {
  const items = toItems('gra', { comments: [c('Government should invest', 'gra-mao-tu'), c('do a decision', 'lr-collocation')] }, sections, []);
  assert.equal(items[0].kind, 'gra-mao-tu');
  assert.equal(items[1].kind, undefined);
});

test('toFlowItems keeps kinds of its two criteria', () => {
  const out = toFlowItems({ paragraphs: [{ sectionId: 'b1', sentences: [{ sentence: 'They do a decision.', keep: false, criterion: 'cc', label: 'x', kind: 'cc-dai-tu', text: 't', fix: 'f', how: 'viết lại', join: 0 }] }] }, sections, []);
  assert.equal(out.cc[0].kind, 'cc-dai-tu');
});

test('kindRules lists only the types of the asked criteria', () => {
  const r = kindRules(['lr']);
  assert.ok(r.includes('lr-collocation') && !r.includes('gra-mao-tu'));
});

test('the short reply: sound sentences carry only their first words, empty fields are left out', () => {
  const text = 'Many people sleep late every night. This is bad. It is not good. They feel tired at work.';
  const out = toFlowItems({ paragraphs: [{ sectionId: 'b1', sentences: [
    { sentence: 'Many people sleep late', keep: true },
    { sentence: 'This is bad.', keep: false, criterion: 'tr', label: 'Hai câu nói lặp', text: 'Hai câu cùng một ý.', fix: 'This harms their health.', how: 'gộp hai câu này', join: 1 },
    { sentence: 'It is not good.', keep: false },
    { sentence: 'They feel tired at', keep: true },
  ] }] }, [{ id: 'b1', label: 'Thân bài 1', text }] as never, []);
  assert.equal(out.tr.length, 1);
  assert.equal(out.tr[0].quote, 'This is bad. It is not good.');
  assert.equal(out.cc.length, 0);
});
