// Thử thách's deal: the same 8 boxes for everyone (statements of the macro document, in a fixed order), the one box of "Dùng thử cùng mình",
// and a sample that exists. Run: node scripts/check-challenge.mjs
import { build } from 'esbuild';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const entry = `export { dealDeck, dealTrial, pickSample, DECK_SIZE, DECK, TRIAL_BOX } from './src/core/challenge/deal'; export { findDrillStatement } from './src/content/drill'; export { SAMPLE_IDS } from './src/content/samples'; export { plainSentence } from './src/content/statements';`;
const dir = mkdtempSync(join(tmpdir(), 'challenge-'));
const out = join(dir, 'deal.mjs');
await build({ stdin: { contents: entry, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error', alias: { '@': join(process.cwd(), 'src') } });
const E = await import(pathToFileURL(out).href);

let fails = 0;
const bad = (m) => { fails++; console.log('FAIL', m); };
const WANT = [
  'Online learning platforms provide wider access to education.',
  'Demanding work schedules weaken family relationships.',
  'Living in extreme poverty often drives people to commit crimes.',
  'Overusing disposable packaging creates severe plastic pollution.',
  'Influencer culture encourages young people to overspend on luxury brands.',
  'Global media gradually erodes local cultural identity.',
  'Working from home helps employees achieve a better work-life balance.',
  'Early exposure to diverse peers helps children build strong social skills.',
];
const deck = E.dealDeck(Math.random);
if (deck.length !== E.DECK_SIZE || new Set(deck).size !== deck.length) bad('size/dupes ' + deck);
deck.forEach((id, i) => { const s = E.findDrillStatement(id); if (!s) return bad('unknown box ' + id); if (E.plainSentence(s.sentence) !== WANT[i]) bad('box ' + (i + 1) + ' reads "' + E.plainSentence(s.sentence) + '"'); });
for (let n = 0; n < 200; n++) { if (E.dealDeck(Math.random, new Set(deck)).join() !== deck.join()) { bad('the deck changes between students'); break; } }
const samples = new Set();
for (let n = 0; n < 2000; n++) { const sm = E.pickSample(Math.random, deck); if (!E.SAMPLE_IDS.has(sm)) { bad('sample not in SAMPLE_IDS ' + sm); break; } samples.add(sm); }
if (samples.size < 20) bad('only ' + samples.size + ' different samples');
// "Dùng thử cùng mình": the one box for the people who bought the macro document.
const trial = E.dealTrial(Math.random, new Set());
const ts = trial.length === 1 ? E.findDrillStatement(trial[0]) : null;
if (!ts || E.plainSentence(ts.sentence) !== WANT[2]) bad('trial box is ' + trial);
console.log('samples seen', samples.size);
console.log(fails ? fails + ' failed' : 'all good');
process.exit(fails ? 1 : 0);
