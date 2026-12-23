import type { FixTask } from '../FixFlow';
import { applyEdits, CUT } from '../InlineFix';
import { addedKey, anchorIn, moveAnchors, type Anchors, type Texts } from '@/core/essay/anchors';

const typedIn = (edits: Record<string, string>, key: string) => { const x = (edits[key] || '').trim(); return x === CUT ? '' : x; };

/** The essay with every rewrite of this round in place (what `applyEdits` gives, paragraph by paragraph), and where each comment stands in it. */
export function placeEdits(texts: Texts, tasks: FixTask[], edits: Record<string, string>, anchors: Anchors): { texts: Texts; at: Anchors } {
  let now = { ...texts }, at = { ...anchors };
  for (const t of [...tasks.filter((x) => x.item.add), ...tasks.filter((x) => !x.item.add)]) {
    const id = t.item.sectionId!, key = t.item.key;
    if (now[id] === undefined) continue;
    const next = { ...now, [id]: applyEdits(now[id], [t], edits) };
    if (next[id] === now[id]) continue;
    at = moveAnchors(at, now, next, true);
    const mine = typedIn(edits, key);
    if (t.item.add) at[addedKey(key)] = { id, quote: mine };
    else at[key] = mine ? { id, quote: mine } : null;
    now = next;
  }
  return { texts: now, at };
}

/**
 * From typing in the whole essay back to the comments: a rewrite that hasn't passed yet leaves the essay and goes back into its own box, as the
 * student last had it, with the words it was for back in their place. `undo` = the comments to do that for.
 */
export function takeBack(texts: Texts, undo: FixTask[], edits0: Record<string, string>, anchors: Anchors): { texts: Texts; edits: Record<string, string>; at: Anchors } {
  let now = { ...texts }, at = { ...anchors };
  const edits = { ...edits0 };
  for (const t of undo) {
    const key = t.item.key;
    if (!typedIn(edits, key)) continue;
    const mine = at[t.item.add ? addedKey(key) : key], text = mine && now[mine.id];
    // The student took those words out while typing: nothing to put back.
    if (!mine || !text || !text.includes(mine.quote)) { edits[key] = ''; continue; }
    edits[key] = mine.quote;
    const i = text.indexOf(mine.quote), end = i + mine.quote.length;
    const next = { ...now, [mine.id]: t.item.add ? (text.slice(0, i).replace(/ $/, '') + text.slice(end)) : text.slice(0, i) + t.item.quote! + text.slice(end) };
    at = moveAnchors(at, now, next, true);
    if (t.item.add) delete at[addedKey(key)]; else at[key] = { id: mine.id, quote: t.item.quote! };
    now = next;
  }
  return { texts: now, edits, at };
}

/** Where every comment stands in `texts`: the places kept so far, and for a comment without one, the place its words (or the fix already standing there, `placed`) are found. */
export function findAnchors(notes: { key: string; item: { sectionId?: string; quote?: string; add?: boolean } }[], texts: Texts, edits: Record<string, string>, placed: (key: string) => boolean, kept?: Anchors): Anchors {
  const out: Anchors = {}, fixes = notes.filter((n) => !n.item.add && placed(n.key)).map((n) => ({ quote: n.item.quote || '', edit: typedIn(edits, n.key) }));
  for (const { key, item } of notes) {
    if (!item.quote || !item.sectionId) continue;
    const plus = addedKey(key), mine = placed(key) ? typedIn(edits, key) : '';
    out[key] = kept?.[key] !== undefined ? kept[key] : mine && !item.add ? anchorIn(texts, item.sectionId, mine) : anchorIn(texts, item.sectionId, item.quote, fixes);
    if (item.add && kept?.[plus] !== undefined) out[plus] = kept[plus];
    else if (item.add && mine) out[plus] = anchorIn(texts, item.sectionId, mine);
  }
  return out;
}
