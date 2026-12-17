/**
 * Dealing a student's Thử thách: 8 blind boxes (statements of Phát triển ý) and the sample essay they copy a paragraph from.
 * Pure (the random source is a parameter) so scripts/check-challenge.mjs can run it.
 */
import { STATEMENTS, type Statement, type StatementKind } from '@/content/statements';
import { findPrompt } from '@/content/prompts';
import { SAMPLE_IDS } from '@/content/samples';

export const DECK_SIZE = 8;
export const TRIAL_SIZE = 3;
/** The 8 boxes: 2 causes, 4 impacts (one of them a cost), 2 solutions: every half of 4 gets one cause, two impacts and one solution. */
const HALF: StatementKind[] = ['cause', 'impact', 'impact', 'solution'];

export type Rng = () => number;
const shuffle = <T,>(a: readonly T[], rng: Rng): T[] => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };

/** Picks one statement of a kind (and tone) from a prompt not used yet, preferring ones the student has not finished. */
function taker(rng: Rng, avoid: ReadonlySet<string>) {
  const usedPrompts = new Set<string>();
  return (kind: StatementKind, tone: 'benefit' | 'cost' | null): Statement => {
    const ok = (s: Statement, strict: boolean) => s.kind === kind && (!tone || s.tone === tone) && !usedPrompts.has(s.promptId) && (!strict || !avoid.has(s.id));
    const pool = STATEMENTS.filter((s) => ok(s, true));
    const from = pool.length ? pool : STATEMENTS.filter((s) => ok(s, false));
    const s = from[Math.floor(rng() * from.length)];
    usedPrompts.add(s.promptId);
    return s;
  };
}

/** The 3 boxes of "Dùng thử cùng mình": one cause, one impact and one solution, from three different prompts, in a random order. */
export function dealTrial(rng: Rng, avoid: ReadonlySet<string> = new Set()): string[] {
  const take = taker(rng, avoid);
  return shuffle((['cause', 'impact', 'solution'] as StatementKind[]).map((k) => take(k, null)), rng).map((s) => s.id);
}

/**
 * 8 statement ids. Never two from one prompt; never one the student already finished (`avoid`) unless the pool ran dry;
 * the one cost impact falls in a random half.
 */
export function dealDeck(rng: Rng, avoid: ReadonlySet<string> = new Set()): string[] {
  const take = taker(rng, avoid);
  const costHalf = rng() < 0.5 ? 0 : 1;
  const halves = [0, 1].map((h) => {
    const toneOf = (i: number) => (HALF[i] !== 'impact' ? null : h === costHalf && i === 2 ? 'cost' : 'benefit');
    return shuffle(HALF.map((k, i) => take(k, toneOf(i))), rng);
  });
  return halves.flat().map((s) => s.id);
}

/**
 * The sample essay: any of the ones we have, but weighted toward the topics of the student's 8 boxes (a sample on the
 * same topic as more of their chains is likelier to be picked).
 */
export function pickSample(rng: Rng, deck: readonly string[]): string {
  const topics = new Map<string, number>();
  for (const id of deck) {
    const s = STATEMENTS.find((x) => x.id === id);
    const t = s && findPrompt(s.promptId)?.topic;
    if (t) topics.set(t, (topics.get(t) || 0) + 1);
  }
  const ids = [...SAMPLE_IDS].sort();
  const weight = (id: string) => 1 + 4 * (topics.get(findPrompt(id)?.topic || '') || 0);
  let r = rng() * ids.reduce((n, id) => n + weight(id), 0);
  for (const id of ids) { r -= weight(id); if (r <= 0) return id; }
  return ids[ids.length - 1];
}
