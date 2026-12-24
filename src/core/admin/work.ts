/** What the owner reads in Quản trị → Học viên: one student's essays with every version kept, and their mạch ý and paragraphs as sent. Pure: the API builds it, the page shows it. */
import type { Attempt } from '@/core/attempt/types';
import type { BandScores } from '@/core/essay/types';
import { CUT } from '@/core/essay/cut';
import { originalSections } from '@/core/essay/original';
import { quoteAt } from '@/core/essay/repeats';

export interface Section { id: string; label: string; text: string }
/** `mine`: what the student wrote in place of `quote`, once it passed. */
export interface WorkNote { crit: string; label: string; quote: string; text: string; fix: string; mine?: string }
export interface EssayVersion { id: string; name: string; scores: BandScores | null; summary: string; sections: Section[]; notes: WorkNote[] }
export interface EssayRow { id: string; promptId: string; prompt: string; mode: 'free' | 'guided'; createdAt: number; updatedAt: number; words: number; first: number | null; band: number | null; target: number | null; sample: boolean }
export interface EssayWork extends EssayRow { seconds: number; notes: string; chains: string[][]; versions: EssayVersion[] }

/** One "Kiểm tra" of a mạch ý, or a passed one saved before every check was kept (`checked` false: only the mistakes met on the way are known). */
export interface ChainTry { at: number; steps: string[]; notes: { label: string; text: string; fix: string }[]; good: boolean; checked: boolean; error?: string }
export interface ChainWork { key: string; ref: string; sentence: string; start: string; end: string; tries: ChainTry[] }
export interface ParagraphWork { at: number; sentence: string; text: string; notes: { label: string; quote: string; text: string; fix: string }[]; error?: string }
export interface StudentWork { student: { id: string; name: string; email: string; joined: string; plan: 'pro' | 'macro' | 'free' }; essays: EssayRow[]; /** Older essays were left out. */ more: boolean; chains: ChainWork[]; paragraphs: ParagraphWork[] }

const NOTE_LABEL: Record<string, string> = { jump: 'Nhảy cóc', repeat: 'Lặp lại ý', overclaim: 'Phóng đại', trait: 'Cần thêm đặc điểm', detail: 'Cần thêm chi tiết' };
export const noteLabel = (type: string) => NOTE_LABEL[type] || type;

const words = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0);
const textOf = (s: Section[]) => s.map((x) => x.text.trim()).join('\n');

const isGuided = (a: Attempt) => a.mode === 'guided' || a.chains.length > 0;

/** The essay as it reads now: the saved text, with the rewrites that passed in their cards put in place (they only join the saved text when the student hands it in again). */
export function currentSections(a: Attempt): Section[] {
  const e = a.essay, fix = e.fix, texts: Record<string, string> = { ...(e.drafts || {}) };
  if (fix?.edits) {
    const placed = new Set(fix.placed || []);
    for (const g of e.review?.groups || []) for (const it of g.items) {
      const key = g.id + ':' + it.key, mine = (fix.edits[key] || '').trim(), id = it.sectionId;
      if (!mine || !id || !it.quote || placed.has(key) || !fix.solved?.includes(key) || !texts[id]?.includes(it.quote)) continue;
      const i = it.add ? texts[id].indexOf(it.quote) : quoteAt(texts[id], it), end = i + it.quote.length;
      const put = it.add ? texts[id].slice(0, end) + ' ' + mine + texts[id].slice(end) : texts[id].slice(0, i) + (mine === CUT ? '' : mine) + texts[id].slice(end);
      texts[id] = mine === CUT ? put.replace(/[ \t]{2,}/g, ' ').trim() : put;
    }
  }
  if (fix?.final) {
    // Tự viết: the typed bodies replace the saved ones as a whole (there may be fewer paragraphs now).
    const body = (k: string) => /^body\d+$/.test(k);
    if (Object.keys(fix.final).some(body)) for (const k of Object.keys(texts)) if (body(k)) delete texts[k];
    Object.assign(texts, fix.final);
  }
  const bodies = isGuided(a) ? a.chains.map((c) => c.id) : Object.keys(texts).filter((k) => /^body\d+$/.test(k)).sort((x, y) => Number(x.slice(4)) - Number(y.slice(4)));
  return [
    { id: 'intro', label: 'Mở bài', text: texts.intro || '' },
    ...bodies.map((id, i) => ({ id, label: 'Thân bài ' + (i + 1), text: texts[id] || '' })),
    { id: 'conclusion', label: 'Kết bài', text: texts.conclusion || '' },
  ];
}

const plain = (t?: string) => (t || '').replace(/\*\*/g, '');

/**
 * Every version kept, oldest first: each graded text with its scores, then the text as it reads now when it was changed since (or never graded).
 * A comment goes with the first text that has the words it quotes: the ideas are commented on the text handed in, the words and grammar on the
 * text after the ideas were fixed, which may not have been graded yet.
 */
export function essayVersions(a: Attempt): EssayVersion[] {
  const e = a.essay, rv = e.review, graded: Omit<EssayVersion, 'id' | 'name'>[] = [];
  for (const h of e.history || []) {
    if (h.sections) graded.push({ scores: h.scores, summary: plain(h.summary), sections: h.sections, notes: (h.comments || []).map((c) => ({ crit: c.crit, label: c.label, quote: c.quote, text: plain(c.text), fix: plain(c.fix) })) });
  }
  if (rv?.sections) {
    // The first text handed in, when the history doesn't hold it.
    const cas = rv.cascade, first = cas?.original && !graded.length ? rv.sections.map((s, _i, all) => ({ ...s, text: originalSections(cas.original!, all)[s.id] || '' })) : null;
    if (first && textOf(first) !== textOf(rv.sections)) graded.push({ scores: cas?.first || null, summary: '', sections: first, notes: [] });
    graded.push({ scores: rv.scores, summary: plain(rv.summary), sections: rv.sections, notes: [] });
  }
  const out: EssayVersion[] = graded.map((v, i) => ({ ...v, id: 'v' + i, name: 'Chấm lần ' + (i + 1) }));
  const now = currentSections(a), last = out[out.length - 1];
  if (now.some((s) => s.text.trim()) && (!last || textOf(now) !== textOf(last.sections))) out.push({ id: 'now', name: last ? 'Đang sửa' : 'Đang viết', scores: null, summary: '', sections: now, notes: [] });
  if (!rv || !out.length) return out;

  const has = (v: EssayVersion, q?: string) => !!q && v.sections.some((s) => s.text.includes(q));
  const put = (n: WorkNote, to: EssayVersion) => { if (!out.some((v) => v.notes.some((x) => x.quote === n.quote && x.label === n.label && x.text === n.text))) to.notes.push(n); };
  for (const n of Object.values(rv.cascade?.notes || {}).flat()) {
    const at = out.find((v) => has(v, n.before)) || out.find((v) => has(v, n.after)) || out[0];
    put({ crit: '', label: n.label, quote: n.before || '', text: plain(n.text), fix: '', ...(n.after ? { mine: n.after } : {}) }, at);
  }
  const graders = out.filter((v) => v.id !== 'now'), tail = out[out.length - 1], fix = e.fix, saved = Object.values(e.drafts || {});
  for (const g of rv.groups) for (const it of g.items) {
    const mine = fix?.solved?.includes(g.id + ':' + it.key) ? (fix.edits?.[g.id + ':' + it.key] || '').trim() : '';
    const lastGraded = graders[graders.length - 1];
    // Quoted from the text of the last grading, or from the one being worked on since.
    const at = (lastGraded && has(lastGraded, it.quote) && lastGraded) || (it.quote && saved.some((t) => t.includes(it.quote!)) && tail) || lastGraded || tail;
    put({ crit: g.id, label: it.label || '', quote: it.quote || '', text: plain(it.text), fix: plain(it.fix), ...(mine ? { mine } : {}) }, at);
  }
  return out;
}

/** An essay for the list; null when nothing was written yet (neither the essay nor a mạch ý). */
export function essayRow(a: Attempt, prompt: string): EssayRow | null {
  const now = currentSections(a), n = now.reduce((s, x) => s + words(x.text), 0);
  if (!n && !a.chains.some((c) => (c.steps || []).slice(1).some((x) => x.trim()))) return null;
  const rv = a.essay.review;
  return {
    id: a.id, promptId: a.promptId, prompt, mode: isGuided(a) ? 'guided' : 'free', createdAt: a.createdAt, updatedAt: a.updatedAt, words: n,
    first: (a.essay.history || [])[0]?.scores.band ?? rv?.cascade?.first?.band ?? rv?.scores.band ?? null, band: rv?.scores.band ?? null, target: a.essay.target ?? null, sample: rv?.source === 'sample',
  };
}

export function essayWork(a: Attempt, prompt: string): EssayWork | null {
  const row = essayRow(a, prompt);
  return row && { ...row, seconds: a.essay.seconds || 0, notes: a.essay.notes || '', chains: a.chains.map((c) => (c.steps || []).filter((x) => x.trim())), versions: essayVersions(a) };
}

const norm = (t: string) => t.trim().replace(/\s+/g, ' ').toLowerCase();
export interface SentChain { at: number; ref: string; sentence: string; start: string; end: string; steps: string[]; notes: { type: string; text: string; fix?: string }[]; good: boolean; error?: string }
export interface PassedChain { at: number; ref: string; sentence: string; start: string; end: string; steps: string[]; errs: { label: string; text: string; fix: string }[] }

/** Every check of every mạch ý, one group per mạch ý (same start and end), the latest worked on first, its tries oldest first. A passed one saved apart is shown only when its check wasn't kept. */
export function groupChains(sent: SentChain[], passed: PassedChain[]): ChainWork[] {
  const groups = new Map<string, ChainWork>();
  const of = (c: { ref: string; sentence: string; start: string; end: string }) => {
    const key = c.start || c.end ? norm(c.start) + '|' + norm(c.end) : c.ref;
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { key, ref: c.ref, sentence: c.sentence, start: c.start, end: c.end, tries: [] }));
    if (!g.sentence) g.sentence = c.sentence;
    return g;
  };
  for (const c of sent) of(c).tries.push({ at: c.at, steps: c.steps, notes: c.notes.map((n) => ({ label: noteLabel(n.type), text: n.text, fix: n.fix || '' })), good: c.good, checked: true, ...(c.error ? { error: c.error } : {}) });
  for (const p of passed) {
    const g = of(p), same = p.steps.map(norm).join('|');
    if (g.tries.some((t) => t.checked && t.steps.map(norm).filter(Boolean).join('|') === same)) continue;
    g.tries.push({ at: p.at, steps: p.steps, notes: p.errs, good: true, checked: false });
  }
  const last = (g: ChainWork) => g.tries[g.tries.length - 1].at;
  groups.forEach((g) => g.tries.sort((a, b) => a.at - b.at));
  return [...groups.values()].sort((a, b) => last(b) - last(a));
}
