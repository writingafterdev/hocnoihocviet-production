/** "Sửa bài cùng mình": the comments on the student's essay, written from a band 8 version of it that they never see. */
import { parseReply, stripStray } from '@/lib/ai/json';
import { CRITERIA } from '@/core/essay/criteria';
import { plainWords } from '@/core/essay/plain-words';
import type { EssayReview } from '@/core/essay/types';
import type { Chain, PromptSpec, ReviewGroup, ReviewItem } from '@/core/chain/types';
import { AiRequestError, postAi, postAiStream } from '../../shared/ai/request';
import { LAYER_COUNT } from './layers';
import { adviceOfScores, draftsKey, retried, reviewBody, type EssaySection } from './scoring';

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const plain = (v: unknown) => plainWords(str(v).replace(/\*\*/g, ''));

/** The band 8 version, every paragraph of it, as one text; null when one is missing. */
export function toSample(raw: unknown, sections: { id: string; text: string }[]): string | null {
  const list = (raw as { sections?: { id?: unknown; text?: unknown }[] } | null)?.sections;
  if (!Array.isArray(list)) return null;
  const parts = sections.filter((s) => s.text.trim()).map((s) => ({ id: s.id, text: str(list.find((x) => x?.id === s.id)?.text) }));
  return parts.length && parts.every((p) => p.text) ? parts.map((p) => `<section id="${p.id}">\n${p.text}\n</section>`).join('\n') : null;
}

/**
 * The comparison as comments on the student's essay, in reading order; null when it can't be read, no comments when nothing is missing. Every comment keeps
 * its band 8 words in `fix`, marked `hidden`. Left out: a place that isn't in the essay word for word, and a second comment on a sentence that already has one.
 */
export function toNotes(raw: unknown, sections: { id: string; label: string; text: string }[]): { top: string[]; groups: ReviewGroup[] } | null {
  const o = raw as { notes?: unknown; top?: unknown } | null;
  if (!o || !Array.isArray(o.notes)) return null;
  const given = (o as { paths?: unknown }).paths;
  const paths = new Map((Array.isArray(given) ? (given as Record<string, unknown>[]) : []).map((p) => [str(p?.id), { aim: plain(p?.aim).replace(/\.$/, ''), steps: Array.isArray(p?.steps) ? p.steps.map(plain).filter(Boolean) : [] }]));
  const pathOf = (id: string, step: unknown) => {
    const p = paths.get(id);
    if (!p?.aim || !p.steps.length) return {};
    const at = (Array.isArray(step) ? step : [step]).map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= p.steps.length);
    return at.length ? { path: { ...p, at } } : {};
  };
  const found: { crit: string; sec: number; from: number; to: number; add: boolean; item: Omit<ReviewItem, 'key' | 'at'> }[] = [];
  for (const x of o.notes as Record<string, unknown>[]) {
    const old = str(x?.old), quote = old || str(x?.after), now = str(x?.new), why = plain(x?.why), how = plain(x?.how), add = !old;
    if (!quote || (!why && !how) || (add && !now) || old === now) continue;
    const named = sections.findIndex((s) => s.id === str(x?.id) && s.text.includes(quote)), sec = named >= 0 ? named : sections.findIndex((s) => s.text.includes(quote));
    if (sec < 0) continue;
    const from = sections[sec].text.indexOf(quote), to = from + quote.length;
    if (found.some((f) => f.sec === sec && (add || f.add ? f.add && add && f.to === to : from < f.to && f.from < to))) continue;
    found.push({ crit: str(x?.crit) === 'cc' ? 'cc' : 'tr', sec, from, to, add, item: { ...pathOf(sections[sec].id, x?.step), where: sections[sec].label, sectionId: sections[sec].id, quote, label: plain(x?.label) || (add ? 'Thiếu một bước' : now ? 'Cần viết lại' : 'Câu thừa'), text: why, how: how || (now ? undefined : 'Bỏ câu này.'), hidden: true, ...(now ? { fix: now } : { cut: true }), ...(add ? { add: true } : {}) } });
  }
  if (o.notes.length && !found.length) return null;
  found.sort((a, b) => a.sec - b.sec || a.to - b.to || Number(a.add) - Number(b.add));
  const items = found.map((f, i) => ({ crit: f.crit, item: { ...f.item, key: 'h' + (i + 1), at: i + 1 } as ReviewItem }));
  return { top: (Array.isArray(o.top) ? o.top.map(plain).filter(Boolean) : []).slice(0, 3), groups: CRITERIA.map(([id, title]) => ({ id, title, items: items.filter((x) => x.crit === id).map((x) => x.item) })) };
}

/** The criteria still under band 8. What the scoring says about the others is the way to band 9, and following it would send the student back to sentences that are fine. */
export const shortCrits = (scores: { tr: number; cc: number; lr: number; gra: number }): string[] => (['tr', 'cc', 'lr', 'gra'] as const).filter((c) => !(scores[c] >= 8));

/** One part of a Pro essay already graded, streamed: "layer" keeps it from taking a new grading from the month. */
async function ask<T>(part: 'sample' | 'better' | 'polish', crits: string[], read: (raw: unknown, sections: { id: string; label: string; text: string }[]) => T | null, spec: PromptSpec, sections: EssaySection[], drafts: Record<string, string>, chains: Chain[], stance: string, review: EssayReview, more: object = {}): Promise<T> {
  const body = { ...reviewBody(spec, sections, drafts, chains, stance, review.target || 8), layer: LAYER_COUNT };
  const started = await postAi<{ ticket?: string }>('essay-review', { ...body, part: 'start', prevTicket: review.ticket, again: true });
  if (!started.ticket) throw new AiRequestError('bad_output');
  const named = review.key === draftsKey(drafts) ? (review.problems || []).filter((x) => crits.includes(x.kind.split('-')[0])) : [];
  return retried(() => postAiStream('essay-review', { ...body, part, ticket: started.ticket, advice: adviceOfScores(review.criteria as never, crits), ...(named.length ? { problems: named } : {}), ...more }).then(({ text, stop }) => {
    let out: T | null = null;
    try { out = read(parseReply<unknown>(stripStray(text), stop, [part === 'polish' ? 'fixes' : part === 'better' ? 'notes' : 'sections']), body.sections); } catch { /* unreadable: asked again */ }
    if (!out) console.warn('essay_part_unread', part, stop, text.length);
    if (!out) throw new AiRequestError('bad_output');
    return out;
  }));
}

/** Comments come back three times at most; after that the essay can still be edited and scored again. */
export const NOTE_ROUNDS = 3;
/** The band 8 version of the essay, written once and used in every round. */
export const requestSample = (spec: PromptSpec, sections: EssaySection[], drafts: Record<string, string>, chains: Chain[], stance: string, review: EssayReview): Promise<string> =>
  ask('sample', shortCrits(review.scores), toSample, spec, sections, drafts, chains, stance, review);
/** The comments on ideas and flow: every place where the essay falls short of the band 8 version. A `later` round is measured by the same version, so no new demands appear. */
export const requestBetter = async (spec: PromptSpec, sections: EssaySection[], drafts: Record<string, string>, chains: Chain[], stance: string, review: EssayReview, sample: string, later: boolean) =>
  ({ ...(await ask('better', ['tr', 'cc'], toNotes, spec, sections, drafts, chains, stance, review, { sample, ...(later ? { narrow: true } : {}) })), key: draftsKey(drafts) });

/**
 * The word and grammar fixes as comments on the essay, in reading order: the student writes each sentence again, with its polished one behind "Gợi ý". Null when it can't be
 * read. Left out: a sentence that isn't in the essay word for word, one that stays the same, and a second fix on the same sentence.
 */
export function toWords(raw: unknown, sections: { id: string; label: string; text: string }[]): ReviewGroup[] | null {
  const list = (raw as { fixes?: unknown } | null)?.fixes;
  if (!Array.isArray(list)) return null;
  const found: { crit: string; sec: number; from: number; to: number; item: Omit<ReviewItem, 'key' | 'at'> }[] = [];
  for (const x of list as Record<string, unknown>[]) {
    const old = str(x?.old), now = str(x?.new);
    if (!old || !now || old === now) continue;
    const named = sections.findIndex((s) => s.id === str(x?.id) && s.text.includes(old)), sec = named >= 0 ? named : sections.findIndex((s) => s.text.includes(old));
    if (sec < 0) continue;
    const from = sections[sec].text.indexOf(old), to = from + old.length;
    if (found.some((f) => f.sec === sec && from < f.to && f.from < to)) continue;
    found.push({ crit: str(x?.crit) === 'gra' ? 'gra' : 'lr', sec, from, to, item: { where: sections[sec].label, sectionId: sections[sec].id, quote: old, fix: now, ...(str(x?.vi) ? { vi: str(x.vi) } : {}), copy: true, label: plain(x?.label) || 'Từ và ngữ pháp', text: plain(x?.why) } });
  }
  if (list.length && !found.length) return null;
  found.sort((a, b) => a.sec - b.sec || a.from - b.from);
  const items = found.map((f, i) => ({ crit: f.crit, item: { ...f.item, key: 'w' + (i + 1), at: i + 1 } as ReviewItem }));
  return CRITERIA.map(([id, title]) => ({ id, title, items: items.filter((x) => x.crit === id).map((x) => x.item) }));
}
/** Words and grammar, once the ideas and the flow are fixed: the sentences for the student to write again. */
export const requestWords = (spec: PromptSpec, sections: EssaySection[], drafts: Record<string, string>, chains: Chain[], stance: string, review: EssayReview, sample = '') =>
  ask('polish', ['lr', 'gra'], toWords, spec, sections, drafts, chains, stance, review, sample ? { sample } : {});
