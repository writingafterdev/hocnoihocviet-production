// Task 1 checks on the real prompts: every prompt has hints, each hint's finding passes, and known findings pass or fail as they should.
// Then the hand-written question sets (content/task1-choose): structure, chart references, and every number against the data.
// Run: node scripts/check-task1.mjs
import { build } from 'esbuild';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const entry = `export * from './src/features/task1/engine'; export { TASK1_PROMPTS, findTask1Prompt } from './src/content/task1'; export { CHOOSE, chooseOf, expandCells } from './src/content/task1-choose';`;
const dir = mkdtempSync(join(tmpdir(), 'task1-'));
const out = join(dir, 'engine.mjs');
await build({ stdin: { contents: entry, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error' });
const E = await import(pathToFileURL(out).href);
writeFileSync(join(dir, 'done'), '');

let fails = 0;
const V = (id) => ({ k: 'val', id }), G = (id) => ({ k: 'group', id }), T = (id) => ({ k: 'tip', id });
const expect = (pid, row, ok, label) => {
  const pr = E.findTask1Prompt(pid), j = E.judge(pr, row);
  if (j.ok !== ok) { fails++; console.log('FAIL', pid, label || JSON.stringify(row.map((e) => e.id)), '→', j.text); }
  else if (ok) E.sentenceOf(pr, row, false); // must not throw
};

for (const pr of E.TASK1_PROMPTS) {
  const hs = E.hintsOf(pr);
  if (!hs.length) { fails++; console.log('FAIL no hints for', pr.id); }
  console.log(pr.id, '·', hs.length, 'hints:', hs.map((h) => h.feat.label).join(' | '));
}

// Known findings
expect('t1-cinema', [G('a>item:y1524'), T('cao nhất')], true);
expect('t1-cinema', [G('a'), T('tăng')], true);
expect('t1-cinema', [V('a.y1524.0'), V('a.y1524.5'), T('tăng mạnh'), T('rồi'), V('a.y1524.6'), T('giảm'), T('rồi'), V('a.y1524.10'), T('đạt đỉnh')], true, 'chain');
expect('t1-cinema', [V('a.y1524.0'), V('a.y1524.5'), T('tăng'), T('rồi'), V('a.y714.6'), T('giảm')], false, 'chain switches actor');
expect('t1-cinema', [V('a.y714.0'), V('a.y714.5'), T('tăng'), T('rồi'), V('a.y714.6'), T('vượt qua'), G('a>item:y2535')], true, 'chain ends overtaking');
expect('t1-cinema', [V('a.y1524.0'), T('mạnh'), V('a.y1524.5')], false, 'degree alone');
expect('t1-china-food', [G('a>item:salt'), T('giảm đều')], true);
expect('t1-china-food', [G('a>item:meat'), T('gấp đôi')], true);
expect('t1-china-food', [G('a>item:fish'), T('cao nhất')], true);
expect('t1-china-food', [V('a.salt.5'), T('bằng nhau'), V('a.meat.5')], true);
expect('t1-china-food', [G('a>item:meat'), T('vượt qua'), G('a>item:salt')], false, 'meat only meets salt');
expect('t1-uk-forest', [G('a>item:paper'), T('tăng')], true);
expect('t1-uk-forest', [G('a>item:pulp'), T('vượt qua'), G('a>item:sawn')], true);
expect('t1-uk-forest', [V('a.pulp.0'), V('a.pulp.1'), T('giảm'), T('rồi'), V('a.pulp.2'), T('tăng')], true, 'pulp falls then rises');
expect('t1-women-work', [G('a>item:iceland'), T('cao nhất')], true);
expect('t1-women-work', [G('a>item:canada'), T('ổn định')], true);
expect('t1-women-work', [G('a>item:turkey'), T('thấp nhất')], true);
expect('t1-women-work', [G('a>item:germany'), T('tăng đều')], true);
expect('t1-household-devices', [G('a>item:mobile'), T('cao nhất')], false, 'mobile ties computer in 1995');
expect('t1-household-devices', [G('a>item:tablet'), T('tăng mạnh')], true, 'tablet starts in 2000');
expect('t1-household-devices', [V('a.tablet.0'), T('chạm đáy')], false, 'no figure in 1995');
expect('t1-household-devices', [G('a>item:computer'), T('vượt qua'), G('a>item:mp3')], true);
expect('t1-household-devices', [G('a>item:tablet'), T('vượt qua'), G('a>item:mp3')], true);
expect('t1-household-devices', [G('a>item:mobile'), T('tăng nhiều nhất')], true);
expect('t1-household-devices', [G('a>item:computer'), T('tăng nhiều nhất')], false, 'mobile rose a bit more');

// Bars by category: the biggest gap in one group, and two equal bars of one colour
expect('t1-sports-males', [V('a.play.4'), T('cao hơn'), V('a.watch.4')], true, 'Fishing: participating above watching');
expect('t1-sports-males', [V('a.watch.0'), T('bằng nhau'), V('a.watch.5')], true, 'watching football = horse riding');
expect('t1-sports-males', [G('a>item:watch'), T('cao hơn'), G('a>item:play')], false, 'watching above everywhere (not at Fishing)');
expect('t1-fruit-veg', [G('a>item:women'), T('cao nhất')], true);
expect('t1-fruit-veg', [G('a'), T('tăng')], true);

// Pies over two years: the biggest fall, a tie for the biggest rise (both count), one overtaking the other
expect('t1-europe-spending', [G('a>item:food'), T('giảm nhiều nhất')], true);
expect('t1-europe-spending', [G('a>item:housing'), T('tăng nhiều nhất')], true, 'housing +10, tied');
expect('t1-europe-spending', [G('a>item:luxury'), T('tăng nhiều nhất')], true, 'luxury +10, tied');
expect('t1-europe-spending', [G('a>item:travel'), T('tăng nhiều nhất')], false, 'travel +9');
expect('t1-europe-spending', [G('a>item:housing'), T('vượt qua'), G('a>item:food')], true);
expect('t1-car-sales', [G('a>item:sedan'), T('cao nhất')], true);
expect('t1-charity-money', [V('a.food.0'), T('phần lớn')], true);

// New tips: where a line starts or ends, against the average, sums, forecasts
expect('t1-urban-population', [V('a.africa.0'), T('bắt đầu ở')], true);
expect('t1-urban-population', [V('a.africa.1'), T('bắt đầu ở')], false, 'not the first year');
expect('t1-living-alone', [V('a.a55.2'), T('bắt đầu ở')], true, '55-64 starts in 1950 (no figure before)');
expect('t1-urban-population', [V('a.latam.2'), T('kết thúc ở'), T('dự kiến')], true, 'ends in the forecast year');
expect('t1-urban-population', [G('a>item:latam'), T('trên trung bình')], true);
expect('t1-urban-population', [G('a>item:africa'), T('dưới trung bình')], true);
expect('t1-urban-population', [V('a.world.1'), T('trên trung bình')], false, 'world 48 vs average 49');
expect('t1-urban-population', [G('a>item:asia'), T('tăng'), T('dự kiến')], true);
expect('t1-urban-population', [V('a.world.0'), V('a.world.1'), T('tăng'), T('dự kiến')], false, 'no forecast figure in it');
expect('t1-library-survey', [V('a.ftp.0'), V('a.ptp.0'), T('cộng lại'), T('gần một nửa')], true, '25 + 16 = 41');
expect('t1-health-spending', [V('a.jp.1'), V('a.jp.2'), T('cộng lại'), T('bằng nhau'), V('a.jp.0')], true, 'public + private = total');
expect('t1-australia-visitors', [V('a.cn.1'), V('a.jp.1'), T('cộng lại'), T('cao hơn'), V('a.uk.1')], false, '550,000 is below 640,000');
expect('t1-health-spending', [G('a>item:fr'), T('cao nhất')], true);
{ const j = E.judge(E.findTask1Prompt('t1-urban-population'), [G('a>item:asia'), T('tăng')]); if (!j.ok || !j.note || !j.note.warn) { fails++; console.log('FAIL forecast note missing', JSON.stringify(j)); } }

// Every hint's own recipe must be judged true where the hint can be turned into a row
for (const pr of E.TASK1_PROMPTS) for (const h of E.hintsOf(pr)) {
  const p = pr.parts.find((x) => x.id === h.part), item = (n) => p.items.find((x) => x.name === n);
  let row = null;
  if (h.feat.all) row = [G(p.id), T(h.feat.tip)];
  else if (['cao nhất', 'thấp nhất'].includes(h.feat.tip) && h.feat.items.length === 1 && !/trừ/.test(h.feat.label)) row = [G(p.id + '>item:' + item(h.feat.items[0]).id), T(h.feat.tip)];
  else if (h.feat.tip === 'vượt qua' || h.feat.tip === 'ngược chiều') row = [G(p.id + '>item:' + item(h.feat.items[0]).id), T(h.feat.tip), G(p.id + '>item:' + item(h.feat.items[1]).id)];
  else if (h.feat.tip === 'đạt đỉnh') row = [V(h.ids[0]), T('đạt đỉnh')];
  if (row) expect(pr.id, row, true, 'hint: ' + h.feat.label);
}

// ---------- The question sets ----------
const bad = (pid, msg) => { fails++; console.log('FAIL', pid, msg); };
const viNums = (t) => (t.match(/\d{1,3}(?:\.\d{3})+|\d+(?:,\d+)?/g) || []).map((x) => (/^\d{1,3}(\.\d{3})+$/.test(x) ? +x.replace(/\./g, '') : +x.replace(',', '.')));
const enNums = (t) => (t.match(/\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?/g) || []).map((x) => +x.replace(/,/g, ''));
const r1 = (v) => Math.round(v * 10) / 10;
for (const pr of E.TASK1_PROMPTS) {
  const raw = E.CHOOSE[pr.id];
  if (!raw) { bad(pr.id, 'no question set'); continue; }
  const set = E.chooseOf(pr);
  // Numbers the texts may use: the data, labels and names, sums and gaps within a part, small counts, and the set's own extras.
  const ok = new Set([...(raw.nums || []), 100, ...Array.from({ length: 11 }, (_, i) => i)]);
  const addText = (t) => (t.match(/\d+/g) || []).forEach((x) => ok.add(+x));
  pr.parts.forEach((p) => {
    addText(p.title); p.axis.labels.forEach(addText); p.items.forEach((it) => addText(it.name));
    const yrs = p.axis.labels.map(Number).filter((x) => x > 1000); yrs.forEach((x) => yrs.forEach((y) => ok.add(Math.abs(x - y))));
    const vals = Object.values(p.data).flat().filter((v) => v !== null);
    vals.forEach((v) => { ok.add(r1(v)); vals.forEach((w) => { ok.add(r1(Math.abs(v - w))); ok.add(r1(v + w)); }); });
  });
  const units = new Set(set.units.map((u) => u.key));
  const items = new Set(pr.parts.flatMap((p) => p.items.map((it) => p.id + '.' + it.id)));
  const ids = new Set();
  const checkNums = (where, t, parse) => parse(t).forEach((n) => { if (!ok.has(r1(n))) bad(pr.id, `${where}: ${n} is not in the chart ("${t.slice(0, 70)}")`); });
  const checkQ = (where, q) => {
    if (!q.opts.some((o) => o.ok)) bad(pr.id, where + ' "' + q.q + '": no right option');
    q.opts.forEach((o) => {
      if (ids.has(o.id)) bad(pr.id, 'duplicate option id ' + o.id); ids.add(o.id);
      if (o.ok && (!o.en || !o.vi)) bad(pr.id, o.id + ': a right option needs en and vi');
      if (!o.ok && !o.why) bad(pr.id, o.id + ': a wrong option needs why');
      o.who.forEach((w) => { if (!units.has(w) && !items.has(w)) bad(pr.id, o.id + ': unknown chip ' + w); });
      [...o.spot, ...o.ring].forEach((pat) => { if (!E.expandCells(pr, [pat]).length) bad(pr.id, o.id + ': no cell for ' + pat); });
      checkNums(o.id, o.text, viNums); checkNums(o.id + ' why', o.why, viNums); checkNums(o.id + ' vi', o.vi, viNums); checkNums(o.id + ' en', o.en, enNums);
    });
  };
  raw.overview.forEach((q) => checkQ('overview', q));
  set.units.forEach((u) => { if (!u.cells.length) bad(pr.id, 'unit ' + u.key + ' has no cells'); });
  let walkKeys = Object.keys(raw.walk);
  if (raw.main) {
    const grouped = raw.main.groups.flatMap((g) => g.members), all = [...raw.main.correct, ...grouped];
    if (all.length !== units.size || !all.every((k) => units.has(k)) || new Set(all).size !== all.length) bad(pr.id, 'Mục chính: correct + group members must cover every unit once');
    set.units.forEach((u) => { if (!raw.main.why[u.key]) bad(pr.id, 'Mục chính: no why for ' + u.key); else if (raw.main.why[u.key][0] !== raw.main.correct.includes(u.key)) bad(pr.id, 'Mục chính: why disagrees for ' + u.key); });
    raw.main.groups.forEach((g) => checkNums('group ' + g.key, g.preview, viNums));
    Object.values(raw.main.why).forEach(([, t]) => checkNums('main why', t, viNums));
    walkKeys = [...raw.main.correct, ...raw.main.groups.map((g) => g.key)];
    if (Object.keys(raw.walk).sort().join() !== [...walkKeys].sort().join()) bad(pr.id, 'walk keys ' + Object.keys(raw.walk) + ' ≠ ' + walkKeys);
  } else if (walkKeys.some((k) => !units.has(k))) bad(pr.id, 'walk keys must be units without Mục chính');
  Object.entries(raw.walk).forEach(([k, qs]) => { if (!qs.length) bad(pr.id, 'no questions for ' + k); qs.forEach((q) => checkQ('walk ' + k, q)); });
  raw.ways.forEach((w) => {
    const all = [...w.d1, ...w.d2];
    if (all.length !== walkKeys.length || !walkKeys.every((k) => all.includes(k))) bad(pr.id, 'way ' + w.way + ' must place every item or group once');
    if (raw.chartOf) [w.d1, w.d2].forEach((d) => { if (new Set(d.map((k) => raw.chartOf[k])).size > 1) bad(pr.id, 'way ' + w.way + ' mixes charts'); });
    checkNums('way', w.s1 + ' ' + w.s2, viNums);
  });
  if (raw.chartOf && walkKeys.some((k) => !raw.chartOf[k])) bad(pr.id, 'chartOf misses a walk key');
  console.log(pr.id, '·', raw.overview.length, 'overview groups ·', walkKeys.length, 'items ·', Object.values(raw.walk).flat().length, 'walk groups ·', raw.ways.length, 'ways');
}

console.log(fails ? fails + ' failed' : 'all Task 1 checks passed');
process.exit(fails ? 1 : 0);
