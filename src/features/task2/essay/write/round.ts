import type { FixTask } from '../FixFlow';
import { CUT } from '../InlineFix';
import type { CheckOut } from '@/core/essay/types';
import { wordStates } from '@/core/essay/matching';
import { CRITERION_STYLE, markStyle } from '@/features/task2/grading/scoring';
import { addedKey, smallTouch, type Anchor, type Anchors, type Texts } from '@/core/essay/anchors';
import type { Lit } from './LitArea';
import { doneStyle, type Note } from './Marked';
import { findAnchors, placeEdits, takeBack } from './typed';

/**
 * One way of fixing a text with comments, the same wherever students write (Luyện viết, a paragraph of Phát triển ý or Thử thách, Task 1, the
 * landing page's demo): each comment is fixed in its card, or the student types straight into the text and the marks follow the words.
 */
export interface Round {
  /** By comment key: the rewrite in its box, and what "Kiểm tra" said. */ edits: Record<string, string>; checks: Record<string, CheckOut>; solved: string[];
  /** Comments whose rewrite already stands in the texts. */ placed?: string[];
  /** The text is open for typing; what it reads now, once anything was typed. */ free?: boolean; final?: Texts;
  /** Where each comment stands, in the texts and in `final`. */ at?: Anchors; finalAt?: Anchors;
}
export const newRound = (): Round => ({ edits: {}, checks: {}, solved: [] });

/** The student rewrote the words of a comment in the text itself: it needs no second fix. A word or two touched there is not a rewrite. */
export function rewritten(was: string, a: Anchor | null | undefined, texts: Texts, own: string): boolean {
  if (a === null) return true;
  if (!a) return false;
  if (!texts[a.id]?.includes(a.quote)) return !(own && Object.values(texts).some((x) => x.includes(own)));
  return !(own && smallTouch(own, a.quote)) && !smallTouch(was, a.quote);
}

/** Everything a screen shows of a round: the comments as they stand in the texts now, the text with the rewrites in place, and which comments are fixed. */
export function viewRound(texts: Texts, given: FixTask[], r: Round) {
  const list = given.map((t) => ({ key: t.item.key, item: t.item })), isPlaced = (k: string) => !!r.placed?.includes(k);
  const anchors = findAnchors(list, texts, r.edits, isPlaced, r.at);
  const tasks = given.map((t) => { const a = anchors[t.item.key]; return a && !isPlaced(t.item.key) ? { ...t, item: { ...t.item, quote: a.quote, sectionId: a.id } } : t; });
  const toPlace = tasks.filter((t) => !isPlaced(t.item.key));
  const put = placeEdits(texts, toPlace, r.edits, anchors);
  const typed = r.final ? { texts: { ...put.texts, ...r.final }, at: r.finalAt || findAnchors(list, { ...put.texts, ...r.final }, r.edits, () => true) } : put;
  const now = r.final ? typed : { texts, at: anchors };
  const done = given.filter((t) => {
    const key = t.item.key, a = now.at[key], model = t.plan?.model || t.model || '';
    if (r.solved.includes(key)) return true;
    // Nothing was typed in the text yet: a comment can only be fixed in its box.
    if (t.item.add || !(r.at || r.final)) return false;
    if (rewritten(t.item.quote!, a, now.texts, (r.edits[key] || '').trim())) return true;
    // A one-word mistake put right by hand is a small touch, yet it is the whole fix.
    return !!a && !!model && a.quote !== t.item.quote && wordStates(model, a.quote + ' ').every((x) => x.s === 'ok');
  }).map((t) => t.item.key);
  return { anchors, tasks, toPlace, typed, done };
}

/** From typing back to the comments: what was typed stays, and a rewrite that hasn't passed yet goes back into its own box. */
export function closeTyping(texts: Texts, given: FixTask[], r: Round): { texts: Texts; round: Round } {
  const { typed, toPlace, done } = viewRound(texts, given, r);
  // A rewrite from its box that the student finished in the text stays there, fixed like any that passed "Kiểm tra".
  const solved = [...new Set([...r.solved, ...done.filter((k) => (r.edits[k] || '').trim())])];
  const back = takeBack(typed.texts, toPlace.filter((t) => !solved.includes(t.item.key)), r.edits, typed.at);
  return { texts: back.texts, round: { ...r, edits: back.edits, solved, free: false, final: undefined, finalAt: undefined, at: back.at, placed: solved } };
}

/** The marks of a text box while it is typed in: the comments in their colour, a fixed one in green, a sentence to add as a bar at its place. `ids` = the paragraphs in the box, joined by new lines. */
export function litsOf(ids: string[], typed: { texts: Texts; at: Anchors }, notes: Note[], x: { keyOf: (n: Note) => string; fixed: (key: string) => boolean; shown: (n: Note) => boolean; on: string | null }): Lit[] {
  const start = (id: string) => ids.slice(0, ids.indexOf(id)).reduce((n, i) => n + (typed.texts[i] || '').length + 1, 0);
  return notes.flatMap((n): Lit[] => {
    const key = x.keyOf(n), on = x.on === key, plus = typed.at[addedKey(key)], fixed = x.fixed(key), a = n.item.add && plus ? plus : typed.at[key];
    if (!a || !ids.includes(a.id) || (!fixed && !x.shown(n))) return [];
    const i = (typed.texts[a.id] || '').indexOf(a.quote);
    if (i < 0 || (n.item.add && fixed && !plus)) return [];
    const from = start(a.id) + i, to = from + a.quote.length;
    if (n.item.add && !fixed) return [{ key, from, to, after: true, style: { background: CRITERION_STYLE[n.crit].line, opacity: x.on && !on ? 0.4 : 1, boxShadow: on ? '0 0 0 2px #2F62C4' : 'none' } }];
    return [{ key, from, to, style: fixed ? doneStyle(on) : markStyle(n.crit, on, !!x.on && !on) }];
  });
}

/** The comments that sit on a paragraph while it is read: those shown now, any being fixed so its strike-through stays, and the fixes already standing in it, in green. */
export function marksOf(id: string, notes: Note[], anchors: Anchors, x: { keyOf: (n: Note) => string; placed: (key: string) => boolean; fixing: (key: string) => boolean; done: (key: string) => boolean; shown: (n: Note) => boolean }): Note[] {
  return notes.flatMap((n) => {
    const key = x.keyOf(n);
    // Rewritten by hand in the text: green too, like the fixes put there.
    if (!x.placed(key) && !(x.done(key) && !x.fixing(key) && !n.item.add)) return n.item.sectionId === id && (x.shown(n) || x.fixing(key)) ? [n] : [];
    const a = anchors[n.item.add ? addedKey(key) : key];
    return a?.id === id ? [{ ...n, fixed: true, item: { ...n.item, quote: a.quote, add: undefined, cut: undefined, reasons: undefined } }] : [];
  });
}

/** What "Kiểm tra" compares: a box left blank on struck words means "take them out". */
export const blankCut = (t: FixTask, edits: Record<string, string>) => (!t.item.add && !(edits[t.item.key] || '').trim() ? { ...edits, [t.item.key]: CUT } : edits);
