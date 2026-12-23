/**
 * Dealing a student's Thử thách: 8 boxes (statements of Phát triển ý) and the sample essay they copy a paragraph from.
 * Pure (the random source is a parameter) so scripts/check-challenge.mjs can run it.
 */
import { STATEMENTS } from '@/content/statements';
import { findPrompt } from '@/content/prompts';
import { SAMPLE_IDS } from '@/content/samples';
import { findDrillStatement } from '@/content/drill';

export const DECK_SIZE = 8;
export const TRIAL_SIZE = 1;
/**
 * The 8 boxes everyone gets (19/12/2026: missbacxiu's choice, typed as they are on the web, so a box matches her macro document): statements of
 * her macros (ids "mac-…"). The order is the order of the boxes.
 */
export const DECK: readonly string[] = [
  'mac-B1-2', // Online learning platforms provide wider access to education.
  'mac-A3-2', // Demanding work schedules weaken family relationships.
  'mac-A1-1', // Living in extreme poverty often drives people to commit crimes.
  'mac-A10-2', // Overusing disposable packaging creates severe plastic pollution.
  'mac-A4a-4', // Influencer culture encourages young people to overspend on luxury brands.
  'mac-A5-1', // Global media gradually erodes local cultural identity.
  'mac-A3-6', // Working from home helps employees achieve a better work-life balance.
  'mac-A15a-6', // Early exposure to diverse peers helps children build strong social skills.
];
/** The one mạch ý of "Dùng thử cùng mình" (someone who bought the macro document): the same for everyone. */
export const TRIAL_BOX = 'mac-A1-1';

export type Rng = () => number;

/** The one mạch ý of "Dùng thử cùng mình". (`rng` and `avoid` stay in the signature so the callers did not change.) */
export function dealTrial(_rng: Rng, _avoid: ReadonlySet<string> = new Set()): string[] {
  return [TRIAL_BOX];
}

/** The 8 boxes: always the same 8 statements, in the same order. */
export function dealDeck(_rng: Rng, _avoid: ReadonlySet<string> = new Set()): string[] {
  return [...DECK];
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

/** Which box of a deck a chain is (same prompt, same two ends), or null. */
export function boxOf(deck: readonly string[], promptId: string, start: string, end: string): string | null {
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  return deck.find((id) => { const s = findDrillStatement(id); return !!s && s.promptId === promptId && same(s.start, start) && same(s.end, end); }) || null;
}
