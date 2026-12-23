import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newWords } from '../src/lib/ai/essay-fix';
import { applyLayerFixes, keepInLayer5, mergeNotes, notesOnOwnText, onPassed, openProblems, asksWhyAgain, oncePerParagraph, placesOfGaps } from '../src/features/task2/grading/layers';

const err = { kind: 'lr-collocation', quote: 'enough of sleep' };
const lift = (quote: string) => ({ kind: undefined, quote });

test('real mistakes always stay, better words are at most six and new sentence shapes three', () => {
  const lifts = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(lift);
  assert.deepEqual(keepInLayer5('lr', [...lifts, err], [], false).map((x) => x.quote), ['a', 'b', 'c', 'd', 'e', 'f', 'enough of sleep']);
  assert.equal(keepInLayer5('gra', lifts, [], false).length, 3);
});

test('a sentence that passed is only touched for a real mistake or a repeated word', () => {
  const passed = ['They get through ordinary tasks and never have enough of sleep.'];
  const twice = { kind: 'lr-lap-tu', quote: 'ordinary tasks' };
  assert.deepEqual(keepInLayer5('lr', [lift('get through ordinary tasks'), err, twice], passed, false), [err, twice]);
});

test('from the second round on only real mistakes', () => {
  assert.deepEqual(keepInLayer5('lr', [lift('bad things'), err], [], true), [err]);
  assert.deepEqual(keepInLayer5('gra', [lift('a structure')], [], true), []);
});

test('comments fixed in every round of a layer are kept once each', () => {
  const a = { label: 'A', text: 'một' }, b = { label: 'B', text: 'hai' };
  assert.deepEqual(mergeNotes(undefined, [a]), [a]);
  assert.deepEqual(mergeNotes([a], [a, b]), [a, b]);
});

test('a fix never drops the subject or doubles the full stop', () => {
  const put = (text: string, quote: string, fix: string) => applyLayerFixes({ a: text }, [{ id: 'lr', items: [{ sectionId: 'a', quote, fix }] }]).drafts.a;
  assert.equal(put('We sleep less, and it affect badly to our health.', 'it affect badly to', 'badly affects'), 'We sleep less, and it badly affects our health.');
  assert.equal(put('They work late.', 'They work', 'Many employees work'), 'Many employees work late.');
  assert.equal(put('They chat for hours, it make them cannot sleep.', 'hours, it make them cannot sleep', 'hours. This makes them unable to sleep.'), 'They chat for hours. This makes them unable to sleep.');
});

test('the notes name each place once, and only words the student wrote', () => {
  const drafts = { intro: 'This essay will discuss about the reasons on individual.', body1: 'Not sleeping enough have many bad effects.' };
  const old = { before: 'gone long ago' };
  const notes = [old, { before: 'discuss about' }, { before: 'many bad effects' }, { before: 'This essay will discuss about the reasons on individual.' }, { before: 'on individual' }, { before: 'Not sleeping enough have many bad effects.' }, { before: 'Not sleeping enough have' }, { before: 'sleep..' }, { before: undefined }];
  assert.deepEqual(notesOnOwnText([old], notes, drafts).map((n) => n.before), ['gone long ago', 'discuss about', 'many bad effects', 'on individual', 'Not sleeping enough have']);
});

test('a passed sentence stays passed after the system corrects a word in it', () => {
  const passed = 'They also can get some disease such as heart disease and obesity because tired people often eat more fast food and do not want to exercise.';
  const now = passed.replace('some disease', 'some diseases');
  const text = 'Their body will be weak. ' + now + ' The second effect is that they are often tired.';
  assert.equal(onPassed(now, passed, text), true);
  assert.equal(onPassed('Their body will be weak.', passed, text), false);
  assert.equal(onPassed(now, passed, 'Their body will be weak.'), false);
});

test('the list of weak places is carried on until the words are gone', () => {
  const p = (kind: string, quote: string) => ({ kind, sectionId: 'b', quote });
  const now = [p('gra-chu-vi', 'it become weaker')];
  const before = [p('gra-trat-tu', 'They also can get'), p('gra-chu-vi', 'so it become weaker'), p('tr-cau-thua', 'This make their parents worry.')];
  assert.deepEqual(openProblems(now, before, { b: 'so it become weaker. They also can get ill.' }).map((x) => x.quote), ['it become weaker', 'They also can get']);
  assert.deepEqual(openProblems(undefined, undefined, { b: 'x' }), []);
});

test('a sentence that gives its reason is not asked "vì sao" again', () => {
  const text = 'Because they lack energy, they choose sugary snacks. Sleep loss harms the heart. This is because blood pressure stays high. They get into a bad mood. They cannot concentrate. For example, a student may misread a question. The body cannot recover, so people catch colds.';
  const k = 'tr-y-chua-phat-trien';
  assert.equal(asksWhyAgain({ kind: k, quote: 'they choose sugary snacks' }, 'Chưa giải thích vì sao', text), true);
  assert.equal(asksWhyAgain({ kind: k, quote: 'Sleep loss harms the heart.' }, 'Thiếu bước giải thích', text), true);
  assert.equal(asksWhyAgain({ kind: k, quote: 'They get into a bad mood.' }, 'Chưa giải thích vì sao', text), false);
  assert.equal(asksWhyAgain({ kind: k, quote: 'They cannot concentrate.' }, 'Thiếu giải thích vì sao', text), true);
  assert.equal(asksWhyAgain({ kind: k, quote: 'The body cannot recover' }, 'Thiếu vì sao cần hồi phục', text), true);
  assert.equal(asksWhyAgain({ kind: 'tr-khai-quat', quote: 'they choose sugary snacks' }, 'vì sao', text), false);
});

test('opening sentences with linking words gets one comment per paragraph', () => {
  const x = (kind: string, sectionId: string, quote: string) => ({ kind, sectionId, quote });
  const list = [x('cc-lam-dung-tu-noi', 'body1', 'Firstly'), x('cc-dai-tu', 'body1', 'They'), x('cc-lam-dung-tu-noi', 'body1', 'Moreover'), x('cc-lam-dung-tu-noi', 'body2', 'Another problem')];
  assert.deepEqual(oncePerParagraph(list).map((i) => i.quote), ['Firstly', 'They', 'Another problem']);
});

test('a reason that does not hold is still commented on, a reason the grader overlooked is not', () => {
  const text = 'House prices would also fall, because they are very high in big cities.';
  const x = { kind: 'tr-y-chua-phat-trien', quote: 'because they are very high in big cities' };
  assert.equal(asksWhyAgain(x, 'Lý do chưa nói vì sao giá giảm', text), false);
  assert.equal(asksWhyAgain(x, 'Thiếu bước vì sao giá lại giảm', text), false);
  const whole = { kind: 'cc-nhay-coc', quote: text };
  assert.equal(asksWhyAgain(whole, 'Lý do chưa nói vì sao giá giảm', text), false);
  assert.equal(asksWhyAgain(whole, 'Thiếu lý do, chưa nói vì sao giá giảm', text), true);
});

test('a fix whose object became the subject does not get the old subject back', () => {
  const run = (text: string, quote: string, fix: string) => applyLayerFixes({ b: text }, [{ id: 'lr', items: [{ sectionId: 'b', quote, fix }] }]).drafts.b;
  assert.equal(run('We can see fast food advertisements on TV.', 'We can see fast food advertisements', 'Fast food advertisements appear'), 'Fast food advertisements appear on TV.');
  assert.equal(run('Every day we can see fast food advertisements on TV.', 'we can see fast food advertisements', 'fast food advertisements appear'), 'Every day fast food advertisements appear on TV.');
  assert.equal(run('In the end it affect badly to health.', 'it affect badly to', 'badly affects'), 'In the end it badly affects health.');
});

test('"Kiểm tra" is told which words are new, so it judges that place and no other', () => {
  const p = 'Droughts kill people. They say trees help. They reduce petrol use.';
  assert.equal(newWords(p, p.replace('They say trees help.', 'Experts say trees help.')), 'Experts say trees help.');
  assert.equal(newWords(p, p.replace('Droughts kill people.', 'Droughts kill people. They also destroy crops.')), 'They also destroy crops.');
  assert.equal(newWords(p, p.replace(' They say trees help.', '')), '');
});

test('what the score card says holds the band becomes a place to fix', () => {
  const drafts = { b1: 'Meals are very unhealthy food for children.', b2: 'A tax makes the price higher, so people will not want to buy it.' };
  const listed = [{ kind: 'tr-khai-quat', sectionId: 'b2', quote: 'people will not want to buy it', note: 'Nói như thể ai cũng thôi mua' }];
  const criteria = {
    tr: { gap: 'Ý thuế chưa nói ai bớt mua.', next: 'Nói rõ nhóm nào mua ít đi thay vì “people will not want to buy it”.' },
    lr: { gap: 'Chữ còn chung.', next: 'Đổi “very unhealthy food” thành “meals high in fat and sugar”, đừng lặp “health”.' },
    cc: { gap: 'x “A tax makes”', next: '' },
  };
  const got = placesOfGaps(listed, criteria, ['tr', 'lr'], drafts);
  assert.deepEqual(got.map((x) => [x.kind.slice(0, 2), x.quote, x.gap]), [['tr', 'people will not want to buy it', true], ['lr', 'very unhealthy food', true]]);
  assert.match(got[0].note, /^Nói như thể.*Nói rõ nhóm nào/);
  assert.deepEqual(placesOfGaps(listed, criteria, [], drafts), listed);
});

test('words the scoring named are changed even in a passed sentence; the second time through, passed sentences may be lifted', () => {
  const passed = ['restaurants cannot sell very unhealthy food to children any more.'];
  const it = { kind: 'lr-chung-chung', quote: 'very unhealthy food' };
  assert.deepEqual(keepInLayer5('lr', [it], passed, false), []);
  assert.deepEqual(keepInLayer5('lr', [it], passed, true, ['very unhealthy food']), [it]);
  assert.deepEqual(keepInLayer5('lr', [it], passed, false, [], true), [it]);
  assert.deepEqual(keepInLayer5('lr', [it], passed, true, [], true), []);
});
