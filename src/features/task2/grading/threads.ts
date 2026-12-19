/**
 * Threads: every comment on the same sentence (ideas, flow, words, grammar) becomes ONE item with one rewrite, so a sentence
 * is fixed once and two comments never fight over the same words. The four grading calls still write their comments apart;
 * this puts them together afterwards, and one more call ("unify") writes the single rewrite where several fixes meet.
 */
import type { ReviewItem } from '@/core/chain/types';

const ORDER = ['tr', 'cc', 'lr', 'gra'];

/** What the "unify" call gets for one thread: the sentence, and each comment on it with its own fix. */
export interface UnifyIn {
  id: string;
  sentence: string;
  reasons: { crit: string; label: string; text: string; word?: string; fix?: string; cut?: boolean }[];
}
/** What it returns for one thread: one rewrite of the whole sentence, or `cut` when the sentence should go. */
export interface UnifyOut { id: string; fix: string; cut: boolean; vi?: string }

/** A criterion's comment, kept with the criterion it came from. */
export interface Placed { crit: string; item: ReviewItem }

/** Sentence bounds in a text, as [from, to). */
export function sentenceBounds(text: string): [number, number][] {
  const out: [number, number][] = [];
  const re = /[^.!?]*[.!?]+["')\]]*|[^.!?]+$/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const raw = m[0], a = m.index + (raw.length - raw.trimStart().length), b = m.index + raw.trimEnd().length;
    if (b > a) out.push([a, b]);
    if (m[0] === '') re.lastIndex++;
  }
  return out;
}

/** A "sentence" longer than this is a run-on (periods missing): comments in it keep their own words instead of the whole stretch. */
const MAX_SPAN = 300;

/** The sentences a comment's quote touches, as one range (its own words when the quote can't be placed, or the sentence is a run-on). */
function rangeOf(it: ReviewItem): [number, number] | null {
  const q = it.quote || '', snap = it.snap || '';
  const at = q ? snap.indexOf(q) : -1;
  if (at < 0 || !it.sectionId) return null;
  const end = at + q.length, ss = sentenceBounds(snap);
  const first = ss.find(([, b]) => at < b), last = [...ss].reverse().find(([a]) => end - 1 >= a);
  if (!first || !last) return [at, end];
  const from = Math.min(first[0], at), to = Math.max(last[1], end);
  // A student who forgets the full stops makes one "sentence" of a whole paragraph: every comment in it would be merged into one
  // thread that quotes all of it. Such a comment keeps just its own words.
  return to - from > MAX_SPAN && end - at <= MAX_SPAN ? [at, end] : [from, to];
}

interface Cluster { sectionId: string; from: number; to: number; members: Placed[] }

/** A thread drawn up from its comments: the item the panel shows, and what to ask "unify" (none when its fix is already settled). */
export interface Thread { placed: Placed; unify?: UnifyIn; local: string; cut: boolean }

const bandOrder = (c: string) => ORDER.indexOf(c);

/** The one rewrite that can be made without asking: a comment that rewrites the whole sentence, else every word fix applied in place. */
function localFix(sentence: string, offset: number, members: Placed[]): string {
  const whole = members.find((m) => !m.item.cut && m.item.fix && m.item.quote && m.item.snap!.indexOf(m.item.quote) <= offset && m.item.quote.length >= sentence.length - 2);
  if (whole) return whole.item.fix!;
  const edits = members
    .filter((m) => m.item.fix && m.item.quote && !m.item.cut)
    .map((m) => ({ at: m.item.snap!.indexOf(m.item.quote!) - offset, q: m.item.quote!, fix: m.item.fix! }))
    .filter((e) => e.at >= 0)
    .sort((a, b) => a.at - b.at);
  const kept: typeof edits = [];
  for (const e of edits) if (!kept.length || e.at >= kept[kept.length - 1].at + kept[kept.length - 1].q.length) kept.push(e);
  let out = sentence;
  for (const e of [...kept].reverse()) out = out.slice(0, e.at) + e.fix + out.slice(e.at + e.q.length);
  return out;
}

/**
 * Puts the comments of all criteria together by sentence. A sentence with one comment stays as it is; a sentence with
 * several becomes one thread item (`reasons` = each comment, `quote` = the sentence, `crit` = the first criterion that
 * has one). `sectionOrder` is the order of the essay's sections, so the items come out in reading order.
 */
export function buildThreads(byCrit: Record<string, ReviewItem[]>, sectionOrder: string[]): Thread[] {
  const every: Placed[] = ORDER.flatMap((crit) => (byCrit[crit] || []).map((item) => ({ crit, item })));
  // A new sentence to add (no words struck) never joins the comments on its anchor sentence: it stays a comment of its own, right after that sentence.
  const adds = every.filter((p) => p.item.add);
  const all = every.filter((p) => !p.item.add);
  const loose: Placed[] = [];
  const clusters: Cluster[] = [];
  const ranged = all.map((p) => ({ p, r: rangeOf(p.item) })).filter((x): x is { p: Placed; r: [number, number] } => {
    if (!x.r) loose.push(x.p);
    return !!x.r;
  });
  const secs = [...new Set(ranged.map((x) => x.p.item.sectionId!))];
  for (const sec of secs) {
    const mine = ranged.filter((x) => x.p.item.sectionId === sec).sort((a, b) => a.r[0] - b.r[0] || bandOrder(a.p.crit) - bandOrder(b.p.crit));
    let cur: Cluster | null = null;
    for (const x of mine) {
      if (cur && x.r[0] < cur.to) { cur.to = Math.max(cur.to, x.r[1]); cur.members.push(x.p); }
      else { cur = { sectionId: sec, from: x.r[0], to: x.r[1], members: [x.p] }; clusters.push(cur); }
    }
  }
  const threads: (Thread & { sec: number; at: number })[] = clusters.map((c) => {
    const sentence = c.members[0].item.snap!.slice(c.from, c.to);
    const sec = Math.max(0, sectionOrder.indexOf(c.sectionId));
    if (c.members.length === 1) {
      const p = c.members[0];
      return { placed: p, local: p.item.fix || '', cut: !!p.item.cut, sec, at: c.from };
    }
    const sorted = [...c.members].sort((a, b) => bandOrder(a.crit) - bandOrder(b.crit) || (b.item.quote?.length || 0) - (a.item.quote?.length || 0));
    const lead = sorted[0];
    const reasons = sorted.map((m) => {
      const own = m.item.quote && m.item.quote.length < sentence.length - 2;
      return { crit: m.crit, label: m.item.label || '', text: m.item.text, ...(m.item.kind ? { kind: m.item.kind } : {}), ...(own ? { word: m.item.quote } : {}), ...(m.item.fix ? { fix: m.item.fix } : {}), ...(m.item.cut ? { cut: true } : {}) };
    });
    // The whole sentence goes: nothing else to ask.
    const cutAll = sorted.some((m) => m.item.cut && m.item.quote && m.item.quote.length >= sentence.length - 2);
    const local = cutAll ? '' : localFix(sentence, c.from, c.members);
    const item: ReviewItem = {
      ...lead.item,
      key: 'th:' + lead.item.key,
      quote: sentence,
      snap: lead.item.snap,
      label: lead.item.label,
      text: reasons.map((r) => (r.label ? r.label + ': ' : '') + r.text).join(' '),
      fix: cutAll ? undefined : local,
      // The Vietnamese meaning belongs to the lead comment's own fix: it stays only while the thread's fix is that one.
      vi: !cutAll && local && local === lead.item.fix ? lead.item.vi : undefined,
      cut: cutAll || undefined,
      reasons,
    };
    const fixes = reasons.filter((r) => r.fix && !r.cut).length;
    return {
      placed: { crit: lead.crit, item }, local, cut: cutAll, sec, at: c.from,
      unify: !cutAll && fixes >= 1 ? { id: item.key, sentence, reasons: reasons.map(({ crit, label, text, word, fix, cut }) => ({ crit, label, text, ...(word ? { word } : {}), ...(fix ? { fix } : {}), ...(cut ? { cut } : {}) })) } : undefined,
    };
  });
  for (const p of adds) {
    const q = p.item.quote || '', end = (p.item.snap || '').indexOf(q) + q.length;
    threads.push({ placed: p, local: p.item.fix || '', cut: false, sec: Math.max(0, sectionOrder.indexOf(p.item.sectionId || '')), at: end + 0.5 });
  }
  threads.sort((a, b) => a.sec - b.sec || a.at - b.at);
  const rest: Thread[] = loose.map((p) => ({ placed: p, local: p.item.fix || '', cut: !!p.item.cut }));
  return [...threads, ...rest];
}

/** Writes what "unify" returned into the threads (a thread it didn't answer keeps its local rewrite). */
export function applyUnify(threads: Thread[], out: UnifyOut[]): Placed[] {
  const by = new Map(out.map((o) => [o.id, o]));
  return threads.map((t) => {
    const o = t.unify ? by.get(t.unify.id) : undefined;
    if (!o) return t.placed;
    if (o.cut) return { crit: t.placed.crit, item: { ...t.placed.item, fix: undefined, cut: true } };
    const fix = o.fix.trim();
    const lead = t.placed.item.reasons?.[0]?.fix;
    // The Vietnamese meaning of the new rewrite comes from the same call (the lead comment's own meaning when its fix was kept).
    const vi = fix === lead ? t.placed.item.vi : typeof o.vi === 'string' && o.vi.trim() ? o.vi.trim().slice(0, 1200) : undefined;
    return fix ? { crit: t.placed.crit, item: { ...t.placed.item, fix, cut: undefined, vi } } : t.placed;
  });
}

/** Whether a comment is about this criterion (a thread is about each criterion it has a reason for). */
export const touches = (it: ReviewItem, crit: string, own: string): boolean =>
  // 'lg' is the tab that holds Lexical Resource and Grammar together; 'sum' (the overall comment) has no comments on the essay.
  crit === 'sum' ? false : crit === 'lg' ? touches(it, 'lr', own) || touches(it, 'gra', own) : it.reasons ? it.reasons.some((r) => r.crit === crit) : own === crit;
