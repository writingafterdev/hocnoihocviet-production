// Thử thách's deal: 8 boxes (2 causes, 4 impacts with one cost, 2 solutions; one per prompt, a half of each kind mix), a sample that exists,
// nothing the student already finished, and the sample leaning to the boxes' topics. Run: node scripts/check-challenge.mjs
import { build } from 'esbuild';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const entry = `export { dealDeck, dealTrial, pickSample, DECK_SIZE } from './src/features/challenge/deal'; export { STATEMENTS } from './src/content/statements'; export { SAMPLE_IDS } from './src/content/samples'; export { findPrompt } from './src/content/prompts';`;
const dir = mkdtempSync(join(tmpdir(), 'challenge-'));
const out = join(dir, 'deal.mjs');
await build({ stdin: { contents: entry, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error', alias: { '@': join(process.cwd(), 'src') } });
const E = await import(pathToFileURL(out).href);

let fails = 0;
const bad = (m) => { fails++; console.log('FAIL', m); };
const byId = new Map(E.STATEMENTS.map((s) => [s.id, s]));
const seen = new Set(), samples = new Set(), firstIds = new Set();
for (let n = 0; n < 2000; n++) {
  const deck = E.dealDeck(Math.random);
  if (deck.length !== E.DECK_SIZE || new Set(deck).size !== deck.length) { bad('size/dupes ' + deck); continue; }
  const ss = deck.map((id) => byId.get(id));
  if (ss.some((s) => !s)) { bad('unknown id ' + deck); continue; }
  if (new Set(ss.map((s) => s.promptId)).size !== ss.length) bad('two boxes from one prompt: ' + deck);
  for (const half of [ss.slice(0, 4), ss.slice(4)]) {
    const k = half.map((s) => s.kind).sort().join();
    if (k !== 'cause,impact,impact,solution') bad('half kinds ' + k);
  }
  if (ss.filter((s) => s.tone === 'cost').length !== 1) bad('cost impacts: ' + ss.filter((s) => s.tone === 'cost').length);
  deck.forEach((id) => seen.add(id)); firstIds.add(deck[0]);
  const sm = E.pickSample(Math.random, deck);
  if (!E.SAMPLE_IDS.has(sm)) bad('sample not in SAMPLE_IDS ' + sm);
  samples.add(sm);
}
// A student's finished boxes never come back while the pool has others.
const avoid = new Set(E.STATEMENTS.slice(0, 300).map((s) => s.id));
for (let n = 0; n < 300; n++) if (E.dealDeck(Math.random, avoid).some((id) => avoid.has(id))) { bad('dealt a finished box'); break; }
// Variety: many different boxes and samples across students.
if (seen.size < 200) bad('only ' + seen.size + ' different boxes in 2000 deals');
if (samples.size < 20) bad('only ' + samples.size + ' different samples');
// The sample leans toward the boxes' topics: a deck of one topic picks that topic's samples more than their share.
const topicOf = (id) => E.findPrompt(byId.get(id).promptId)?.topic;
const edu = E.STATEMENTS.filter((s) => topicOf(s.id) === 'Education').slice(0, 8).map((s) => s.id);
let hit = 0; for (let n = 0; n < 2000; n++) if (E.findPrompt(E.pickSample(Math.random, edu))?.topic === 'Education') hit++;
const share = [...E.SAMPLE_IDS].filter((id) => E.findPrompt(id)?.topic === 'Education').length / E.SAMPLE_IDS.size;
console.log('boxes seen', seen.size, '· samples seen', samples.size, '· Education deck → Education sample', (hit / 20).toFixed(0) + '%', 'vs', (share * 100).toFixed(0) + '% by chance');
if (hit / 2000 <= share) bad('the sample does not lean to the boxes topics');
// "Dùng thử cùng mình": 3 boxes, one cause, one impact, one solution, three different prompts, none the student already finished.
for (let n = 0; n < 2000; n++) {
  const avoid = new Set(E.STATEMENTS.filter(() => Math.random() < 0.3).map((s) => s.id));
  const deck = E.dealTrial(Math.random, avoid);
  const st = deck.map((id) => byId.get(id));
  if (deck.length !== 3 || st.some((x) => !x)) { bad('trial deck is not 3 known boxes'); break; }
  if ([...st.map((x) => x.kind)].sort().join() !== 'cause,impact,solution') { bad('trial kinds: ' + st.map((x) => x.kind)); break; }
  if (new Set(st.map((x) => x.promptId)).size !== 3) { bad('trial repeats a prompt'); break; }
  if (deck.some((id) => avoid.has(id))) { bad('trial dealt a finished box'); break; }
}
console.log(fails ? fails + ' failed' : 'all good');
process.exit(fails ? 1 : 0);
