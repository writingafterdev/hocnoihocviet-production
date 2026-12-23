import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closedFor, inScope, layerClosed, madeWorse, passedBefore } from '../src/features/task2/grading/layers';
import { callVilaoChain, firstOfTwo } from '../src/lib/ai/providers/vilao';
import { SignedOutError } from '../src/features/attempts/store';
import { draftsKey, holdScores, reopenLayers, requestLayers, requestRescore } from '../src/features/task2/grading/scoring';

const body1 = 'Taxes raise the price of fast food. Many families cook at home instead. This keeps children healthy.';
const sections = [{ id: 'intro', label: 'Mở bài' }, { id: 'body1', label: 'Thân bài 1' }, { id: 'conclusion', label: 'Kết bài' }];
const before = { intro: 'Fast food should be taxed.', body1, conclusion: 'In conclusion, a tax on fast food is needed.' };
const after = { ...before, body1: body1.replace('Many families cook at home instead.', 'Higher prices lead many families to cook at home instead.') };
const fixed = [{ before: 'Many families cook at home instead.', after: 'Higher prices lead many families to cook at home instead.', settled: { layer: 3, label: 'Thiếu lý do', problem: 'x', reply: 'ok' } }];
const item = (crit: string, n = 0) => ({ key: crit + n, sectionId: 'body1', where: '', quote: 'Many families cook at home instead.', word: '', label: 'Thiếu lý do ' + n, text: 'Người đọc chưa biết vì sao.' });
const review = (layer: number, crit: 'tr' | 'cc', count = 1, extra = {}) => ({
  source: 'ai', key: draftsKey(before), target: 8, ticket: 't0', scores: { tr: 7, cc: 7, lr: 7, gra: 7, band: 7 }, sections: sections.map((s) => ({ ...s, text: before[s.id as 'intro'] })),
  groups: ['tr', 'cc', 'lr', 'gra'].map((id) => ({ id, title: id, items: id === crit ? Array.from({ length: count }, (_, i) => item(crit, i)) : [] })), cascade: { layer, real: true, done: [], news: [], ...extra },
});
const marks = (tr: number, cc: number, lr = 7, gra = 7) => ({ criteria: { tr: { score: tr }, cc: { score: cc }, lr: { score: lr }, gra: { score: gra } }, summary: 's' });

/** Plays the server: says which parts were asked for, layer by layer. */
async function run(rev: unknown, drafts: Record<string, string>, places: unknown, scores: object, flows: Record<number, object> = {}) {
  const calls: string[] = [];
  const real = globalThis.fetch;
  globalThis.fetch = (async (_url: string, init: { body: string }) => {
    const b = JSON.parse(init.body);
    if (b.part === 'start') return Response.json({ ticket: 't' + b.layer, rounds: 1 });
    calls.push(b.part === 'scores' ? 'scores' : b.part + b.layer);
    const text = JSON.stringify(b.part === 'scores' ? scores : b.part === 'flow' ? flows[b.layer] || { paragraphs: [] } : { comments: [] });
    const events = [{ type: 'content_block_delta', delta: { type: 'text_delta', text } }, { type: 'message_delta', delta: { stop_reason: 'end_turn' } }, { type: 'message_stop' }];
    return new Response(events.map((x) => 'event: ' + x.type + '\ndata: ' + JSON.stringify(x) + '\n\n').join(''), { headers: { 'content-type': 'text/event-stream' } });
  }) as never;
  try { return { calls, out: await requestLayers({ id: 'p' } as never, sections as never, drafts, [], '', rev as never, places as never) }; } finally { globalThis.fetch = real; }
}
const comment = { paragraphs: [{ sectionId: 'body1', sentences: [{ sentence: 'This keeps children healthy.', keep: false, criterion: 'cc', label: 'Chưa nối ý', text: 'Người đọc chưa rõ vì sao.', fix: 'Home cooking keeps children healthy.', how: 'nói rõ' }], additions: [] }] };

const listed = (kind: string, quote: string, sectionId = 'body1') => ({ kind, sectionId, quote, note: 'x' });

test('no scoring between layers: the band stays the one of the last scored text, and that text is kept', async () => {
  const { calls, out } = await run({ ...review(3, 'tr'), problems: [listed('tr-khai-quat', 'Many families cook at home instead.')] }, after, fixed, marks(7, 7), { 4: comment });
  assert.deepEqual(calls, ['flow4']);
  assert.equal(out.cascade!.layer, 4);
  assert.equal(out.cascade!.real, false);
  assert.equal(out.cascade!.scored!.sections.find((x) => x.id === 'body1')!.text, body1);
  assert.equal(out.cascade!.scored!.scores.tr, 7);
  assert.equal(out.cascade!.notes![3][0].why, 'ok');
});

test('a layer the list has nothing for is skipped, without a call', async () => {
  const { calls, out } = await run({ ...review(1, 'tr', 0), problems: [listed('tr-khai-quat', 'This keeps children healthy.')] }, before, undefined, marks(7, 7), { 2: { paragraphs: [{ sectionId: 'body1', sentences: [{ sentence: 'This keeps children healthy.', keep: false, criterion: 'tr', label: 'Nói quá', text: 'Người đọc nghĩ ra ngoại lệ.', fix: 'This can help children stay healthy.', how: 'giới hạn lại' }], additions: [] }] } });
  assert.deepEqual(calls, ['flow2']);
  assert.ok(out.cascade!.done.includes(1));
});

test('ideas below the target with nothing listed are still read once', async () => {
  const { calls } = await run({ ...review(1, 'tr', 0), problems: [], scores: { tr: 7, cc: 8, lr: 8, gra: 8, band: 7.5 } }, before, undefined, marks(7, 7));
  assert.deepEqual(calls, ['flow3']);
});

test('from layer 4 on to the words: no scoring until the system has changed them', async () => {
  const { calls, out } = await run(review(4, 'cc'), after, fixed, marks(8, 8));
  assert.deepEqual(calls.sort(), ['gra5', 'lr5']);
  assert.equal(out.cascade!.real, false); // WriteScreen scores the final text
});

test('text changed outside the comments is read again, once', async () => {
  const own = { ...after, conclusion: 'In conclusion, taxes and free school meals are both needed.' };
  const { calls, out } = await run(review(4, 'cc'), own, fixed, marks(7, 7), { 4: { paragraphs: [{ sectionId: 'conclusion', sentences: [{ sentence: own.conclusion, keep: false, criterion: 'cc', label: 'Ý lạ', text: 'x', fix: 'In conclusion, a tax is needed.', how: 'nói rõ' }], additions: [] }, ...comment.paragraphs] } });
  assert.deepEqual(calls, ['flow4']);
  assert.deepEqual(out.cascade!.reread, [4]);
  // The untouched sentence of body 1 gets no new remark.
  assert.deepEqual(out.groups.flatMap((g) => g.items).map((x) => x.sectionId), ['conclusion']);
});

test('a layer whose comments all passed is closed, however many there were', () => {
  const many = Array.from({ length: 5 }, (_, i) => ({ before: 'b' + i, after: 'a' + i }));
  assert.equal(layerClosed({ layer: 1, comments: 5, fixed: many, changed: many }), true);
  assert.equal(layerClosed({ layer: 1, comments: 2, fixed: many.slice(0, 1), changed: [] }), false); // one was not passed
});

test('a second time through, comments stay on the listed places and the changed sentences', () => {
  const list = [{ sectionId: 'body1', quote: 'cook at home' }], changed = [{ after: 'A new sentence stands here.' }];
  assert.equal(inScope({ sectionId: 'body1', quote: 'Many families cook at home instead.' }, list, changed), true);
  assert.equal(inScope({ sectionId: 'body2', quote: 'A new sentence stands here.' }, list, changed), true);
  assert.equal(inScope({ sectionId: 'body1', quote: 'This keeps children healthy.' }, list, changed), false);
});

test('going on after the last layer is a second time through', () => {
  const r = reopenLayers({ ...review(6, 'tr', 0, { done: [1, 2, 3, 4, 5] }) } as never)!;
  assert.equal(r.cascade!.pass, 2);
  assert.equal(r.cascade!.layer, 2);
  assert.equal(reopenLayers({ ...review(6, 'tr', 0), problems: [listed('tr-quan-diem', 'Fast food should be taxed.', 'intro')] } as never)!.cascade!.layer, 1);
});

const was = { scores: { tr: 7, cc: 7, lr: 7, gra: 8, band: 7 }, sections: sections.map((s) => ({ ...s, text: before[s.id as 'intro'] })) };
const scored = (tr: number, cc: number, lr = 7, gra = 8) => ({ scores: { tr, cc, lr, gra, band: 0 }, summary: 's', praise: '', problems: [], criteria: { tr: { why: '', next: '' }, cc: { why: 'w', next: 'n', gap: 'g' }, lr: { why: '', next: '' }, gra: { why: '', next: '' } } }) as never;

test('a lower score without a place that got worse stays where it was; a higher one always counts', async () => {
  const out = await holdScores(was, scored(8, 6), sections, after, async () => ({ items: [{ crit: 'cc', worse: false, quote: '', why: '', gap: 'g2', next: 'n2' }], summary: 's2' }));
  assert.deepEqual(out.scores, { tr: 8, cc: 7, lr: 7, gra: 8, band: 7.5 });
  assert.equal(out.criteria!.cc.fell, undefined);
  assert.equal(out.criteria!.cc.gap, 'g2');
});

test('a lower score stands when it points at words the student changed', async () => {
  const item1 = { crit: 'cc', worse: true, quote: fixed[0].after, why: 'câu này…', gap: '', next: '' };
  const out = await holdScores(was, scored(7, 6), sections, after, async () => ({ items: [item1] }));
  assert.equal(out.scores.cc, 6);
  assert.equal(out.criteria!.cc.fell!.quote, fixed[0].after);
  // Words that stand in both versions can't be the reason.
  const same = await holdScores(was, scored(7, 6), sections, after, async () => ({ items: [{ ...item1, quote: 'This keeps children healthy.' }] }));
  assert.equal(same.scores.cc, 7);
});

test('no drop, or the very same text: nothing is asked', async () => {
  const no = async () => { throw new Error('asked'); };
  assert.equal((await holdScores(was, scored(7, 7), sections, after, no)).scores.cc, 7);
  assert.equal((await holdScores(was, scored(7, 6), sections, before, no)).scores.cc, 7);
});

test('signed out right after the scores: they are kept, the check on a lower band is just skipped', async () => {
  const out = await holdScores(was, scored(8, 6), sections, after, async () => { throw new SignedOutError(); });
  assert.deepEqual([out.scores.tr, out.scores.cc], [8, 7]);
});

test('madeWorse: only words that are in one version and not in the other', () => {
  assert.equal(madeWorse('“New words here.”', 'Old text.', 'Old text. New words here.'), true);
  assert.equal(madeWorse('Old text.', 'Old text.', 'Old text. New words here.'), false);
  assert.equal(madeWorse('', 'a', 'b'), false);
});

test('"Chấm lại bây giờ": comments stay, and an empty answer is asked for again by itself', async () => {
  const rev = await run(review(3, 'tr'), after, fixed, marks(7, 7), { 4: comment });
  const calls: string[] = [], real = globalThis.fetch;
  let fails = 1;
  globalThis.fetch = (async (_u: string, init: { body: string }) => {
    const b = JSON.parse(init.body);
    if (b.part === 'start') return Response.json({ ticket: 't9' });
    calls.push(b.part);
    const ev = fails-- > 0 ? [{ type: 'error' }] : [{ type: 'content_block_delta', delta: { type: 'text_delta', text: JSON.stringify(b.part === 'compare' ? { items: [{ crit: 'cc', worse: false }] } : marks(8, 6)) } }, { type: 'message_delta', delta: { stop_reason: 'end_turn' } }];
    return new Response(ev.map((x) => 'data: ' + JSON.stringify(x) + '\n\n').join(''));
  }) as never;
  try {
    const out = await requestRescore({ id: 'p' } as never, sections as never, after, [], '', rev.out);
    assert.deepEqual(calls, ['scores', 'scores', 'compare']);
    assert.deepEqual([out.scores.tr, out.scores.cc], [8, 7]);
    assert.equal(out.cascade!.real, true);
    assert.equal(out.cascade!.layer, 4);
    assert.equal(out.groups.flatMap((g) => g.items).length, rev.out.groups.flatMap((g) => g.items).length);
  } finally { globalThis.fetch = real; }
});

const later = <T,>(ms: number, v: T, bad = false) => new Promise<T>((ok, no) => setTimeout(() => (bad ? no(new Error(String(v))) : ok(v)), ms));
test('a slow answer is never cut off: a second try joins it and the first to answer wins', async () => {
  const asked: number[] = [];
  const go = (a: Promise<string>, b: () => Promise<string>, slow: number) => { asked.length = 0; return firstOfTwo((n) => { asked.push(n); return n ? b() : a; }, slow); };
  assert.equal(await go(later(5, 'first'), () => later(1, 'second'), 50), 'first');
  assert.deepEqual(asked, [0]);
  assert.equal(await go(later(40, 'slow first'), () => later(100, 'second'), 10), 'slow first');
  assert.deepEqual(asked, [0, 1]);
  assert.equal(await go(later(200, 'first'), () => later(5, 'second'), 10), 'second');
  // Failed at once: the second goes right away, and no third.
  assert.equal(await go(later(1, 'x', true), () => later(1, 'second'), 5000), 'second');
  await assert.rejects(go(later(1, 'x', true), () => later(1, 'both', true), 5000), /both/);
});

test('a small job whose first model fails is answered by the second one at once', async () => {
  const real = globalThis.fetch, models: string[] = [];
  globalThis.fetch = (async (_u: string, init: { body: string }) => { const m = JSON.parse(init.body).model as string; models.push(m); return Response.json({ choices: [{ message: { content: m.startsWith('chib') ? '' : '{"a":1}' }, finish_reason: 'stop' }] }); }) as never;
  try {
    const r = await callVilaoChain({ VILAO_API_KEY: 'x' } as never, false, { system: 's', input: 'i', maxTokens: 100, timeoutMs: 5000 });
    assert.equal(r.text, '{"a":1}');
    assert.deepEqual(models.map((m) => m.split('/')[0]), ['chib', 'creq']);
  } finally { globalThis.fetch = real; }
});

test('a passed sentence the score card still names: nothing asks to rewrite it, a sentence after it may be asked for', async () => {
  const passed = { layer: 2, again: true, label: 'x', problem: 'x', before: 'old', after: 'Many families cook at home instead.' };
  const rev = { ...review(3, 'tr', 0), problems: [], scores: { tr: 7, cc: 8, lr: 8, gra: 8, band: 7.5 }, criteria: { tr: { gap: 'Chưa nói vì sao “cook at home instead” rẻ hơn.', next: '' } } };
  const sentence = { sentence: 'Many families cook at home instead.', keep: false, criterion: 'tr', label: 'Viết lại', text: 'Chưa rõ.', how: 'viết lại câu này', fix: 'Families cook more.' };
  const add = { after: 'Many families cook at home instead.', sentence: 'This is cheaper.', fix: 'This is cheaper.', criterion: 'tr', label: 'Chưa nói vì sao rẻ hơn', text: 'Người đọc chưa biết vì sao nấu ở nhà rẻ hơn.', how: 'thêm một câu nói vì sao rẻ hơn' };
  const { calls, out } = await run({ ...rev, cascade: { ...rev.cascade, settled: [passed] } }, before, undefined, marks(7, 7), { 3: { paragraphs: [{ sectionId: 'body1', sentences: [sentence], additions: [add] }] } });
  assert.deepEqual(calls, ['flow3']);
  const got = out.groups.find((g) => g.id === 'tr')!.items;
  assert.deepEqual(got.map((i) => [i.label, !!i.add]), [['Chưa nói vì sao rẻ hơn', true]]);
});

test('a passed sentence opens once more when a later scoring finds something in it, then never again', () => {
  const text = 'One. Children keep a normal weight. Two.', x = { sectionId: 'b', quote: 'keep a normal weight' };
  const f = { layer: 2, before: 'This is good for them.', after: 'Children keep a normal weight.' };
  assert.equal(closedFor(2, x, [{ ...f, pass: 1 }], 1, text), true);
  assert.equal(closedFor(3, x, [{ ...f, pass: 1 }], 2, text), false);
  assert.equal(closedFor(2, x, [{ ...f, pass: 1, again: true }], 3, text), true);
  assert.equal(closedFor(4, x, [{ ...f, layer: 4 }], 3, text), true);
  assert.equal(passedBefore('Children keep a normal weight.', [f]), true);
  assert.equal(passedBefore('Two.', [f]), false);
});

test('a passed sentence is raised again when a changed one next to it no longer fits it, and only then', async () => {
  const passed = { layer: 4, label: 'x', problem: 'x', before: 'old', after: 'This keeps children healthy.' };
  const rev = review(3, 'tr');
  const flow = (label: string) => ({ 4: { paragraphs: [{ sectionId: 'body1', sentences: [{ sentence: 'This keeps children healthy.', keep: false, criterion: 'cc', label, text: 'x.', how: 'viết lại câu này', fix: 'Eating at home keeps them healthy.' }] }] } });
  const go = (label: string) => run({ ...rev, cascade: { ...rev.cascade, settled: [passed] } }, after, fixed, marks(7, 7), flow(label));
  assert.equal((await go('Chưa khớp với chỗ vừa sửa')).out.cascade!.layer, 4);
  assert.notEqual((await go('Chưa nối ý')).out.cascade!.layer, 4);
});
