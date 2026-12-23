import { useMemo, useState } from 'react';
import type { Prompt } from '@/content/prompts';
import type { EssayState } from '../../../attempts/store';
import { aiErrorText } from '../../../shared/ai/request';
import type { Chain } from '@/core/chain/types';
import type { EssayReview } from '@/features/task2/grading/scoring';
import { passes, type FixTask } from '../FixFlow';
import { checkFix, checkSame, helpFix } from '../fix-api';
import { applyEdits, beforeFix, CUT, matchesFix } from '../InlineFix';
import type { Note } from './Marked';
import { repeatedIn } from '@/core/essay/repeats';
import { typedOut } from '@/core/essay/matching';
import { type Anchors, type Texts } from '@/core/essay/anchors';
import { findAnchors, placeEdits } from './typed';
import { rewritten } from './round';

/** Every comment that quotes the essay is fixed in place ("Sửa" on its card); guiding questions come with the idea/flow ones. */
const isFixable = (n: Note) => !!n.item.quote && !!n.item.sectionId;
/** The comment carries its own fix (and questions) from the grading, so they belong together. */
const ownFix = (n: Note) => !!(n.item.fix || n.item.how || n.item.ask?.length || n.item.task?.model);
export const fixKey = (n: Note) => n.crit + ':' + n.item.key;
/** The comment as a fix task: its own fix, meaning and questions from the grading (or the comment's words as the question). */
const taskFor = (n: Note): FixTask => {
  const item = { ...n.item, key: fixKey(n) };
  const own = { item, crit: n.crit, title: n.item.label || 'Sửa', how: n.item.how || undefined, ask: n.item.ask?.length ? n.item.ask : n.item.task?.ask || [], starter: n.item.task?.starter, ok: n.item.task?.ok || 'Đã sửa xong chỗ này.', model: n.item.copy ? n.item.fix : n.item.hidden ? undefined : n.item.task?.model || n.item.fix, vi: n.item.task?.vi || n.item.vi };
  if (ownFix(n) || n.crit === 'lr' || n.crit === 'gra') return own;
  // A comment graded before comments carried their own fix: its explanation stands in as the question.
  return { ...own, ask: own.ask.length || own.how ? own.ask : [n.item.text.replace(/\*\*/g, '')] };
};

/**
 * The fix round after grading: each comment that quotes the essay becomes a task, rewritten in place and checked
 * (by its hidden fix, or by the AI for ideas and flow).
 */
export function useFixRound({ notes, anchors, free, sending, essay, setEssay, review, prompt, chains }: {
  notes: Note[]; /** Where each comment stands in the drafts. */ anchors: Anchors; free?: boolean; sending: boolean; essay: EssayState; setEssay: (fn: (e: EssayState) => EssayState) => void; review: EssayReview | null | undefined; prompt: Prompt; chains: Chain[];
}) {
  /** The comment open for rewriting, the one being checked, and the last error. */
  const [openFix, setOpenFix] = useState<string | null>(null);
  const [checkingFix, setCheckingFix] = useState<string | null>(null);
  const [fixError, setFixError] = useState('');

  const tasks = useMemo(() => (sending ? [] : notes.filter(isFixable).map(taskFor)), [notes, sending]);
  const taskOf = (n: Note) => tasks.find((t) => t.item.key === fixKey(n)) || null;
  const edits = essay.fix?.edits || {};
  /** The fixes still to be put in the essay: those already standing in the drafts are left out. */
  const toPlace = tasks.filter((t) => !essay.fix?.placed?.includes(t.item.key));
  /** The essay as the student sees it when it is open for typing: the drafts with the rewrites of this round in place and whatever they typed since, and where each comment stands in it. */
  const typed = useMemo((): { texts: Texts; at: Anchors } => {
    const fix = essay.fix;
    if (!fix) return { texts: essay.drafts, at: anchors };
    const put = placeEdits(essay.drafts, toPlace, fix.edits || {}, anchors);
    if (!fix.final) return put;
    // Tự viết: the student may have added or removed paragraphs in the single Thân bài box.
    const isBody = (k: string) => /^body\d+$/.test(k), own = !!free && Object.keys(fix.final).some(isBody);
    const texts = { ...Object.fromEntries(Object.entries(put.texts).filter(([k]) => !(own && isBody(k)))), ...fix.final };
    return { texts, at: fix.finalAt || findAnchors(notes.map((n) => ({ key: fixKey(n), item: n.item })), texts, fix.edits || {}, () => true) };
  }, [essay.fix, essay.drafts, anchors, tasks]); // eslint-disable-line react-hooks/exhaustive-deps
  /** A sentence the student already rewrote in the essay by hand needs no second fix from its comment; a word or two touched there is not a rewrite. */
  const byHand = (t: FixTask) => {
    if (!(t.item.hidden || t.item.copy) || t.item.add || !essay.fix) return false;
    const at = essay.fix.final ? typed.at : anchors, texts = essay.fix.final ? typed.texts : essay.drafts, a = at[t.item.key];
    // The polished sentence typed straight into the essay, even when only a word of it was new.
    if (t.item.copy && a && typedOut(t.item.fix!, a.quote)) return true;
    return rewritten(notes.find((n) => fixKey(n) === t.item.key)?.orig ?? t.item.quote!, a, texts, (edits[t.item.key] || '').trim());
  };
  const doneFix = (t: FixTask) => !!essay.fix && (essay.fix.solved.includes(t.item.key) || byHand(t));
  const solvedN = tasks.filter(doneFix).length;
  /** Comments whose words are struck through in the essay: open for fixing, rewritten, or solved. */
  const fixing: Record<string, { edit: string; open: boolean }> = {};
  toPlace.forEach((t) => { const k = t.item.key; if (openFix === k || (edits[k] || '').trim() || essay.fix?.solved.includes(k)) fixing[k] = { edit: edits[k] || '', open: openFix === k }; });
  // What "Kiểm tra" passed is closed: a late key press in its box can't replace it (or bring a cut sentence back).
  const setEdit = (key: string, v: string) => setEssay((e) => (e.fix && !e.fix.solved.includes(key) ? { ...e, fix: { ...e.fix, edits: { ...e.fix.edits, [key]: v } } } : e));

  const checkTask = async (t: FixTask) => {
    const fix = essay.fix;
    if (!fix || checkingFix) return;
    const sec = t.item.sectionId!, key = t.item.key;
    const back = beforeFix(essay.drafts[sec] || '', t, edits[key] || ''), before = back ?? (essay.drafts[sec] || '');
    // The box left blank on a struck sentence means "take it out". Where the comment asked for a rewrite instead, "Kiểm tra" judges whether cutting it fits.
    const blank = !t.item.add && !(edits[key] || '').trim();
    const after = applyEdits(before, [t], blank ? { ...edits, [key]: CUT } : edits);
    const verdict = (v: { solved: boolean; reply: string; ask: string }) => setEssay((e) => (e.fix ? { ...e, fix: { ...e.fix, ...(blank && v.solved ? { edits: { ...e.fix.edits, [key]: CUT } } : {}), checks: { ...e.fix.checks, [key]: v }, solved: v.solved ? [...e.fix.solved.filter((x) => x !== key), key] : e.fix.solved.filter((x) => x !== key) } } : e));
    // A sentence to cut, outside an AI review: "Bỏ câu này" takes it out; nothing to check. In an AI review it is the normal box: blank = cut, or a rewrite that "Kiểm tra" judges.
    if (t.item.cut && review?.source !== 'ai') {
      setEssay((e) => (e.fix ? { ...e, fix: { ...e.fix, edits: { ...e.fix.edits, [key]: CUT }, checks: { ...e.fix.checks, [key]: { solved: true, reply: 'Đã bỏ câu này.', ask: '' } }, solved: [...e.fix.solved.filter((x) => x !== key), key] } } : e));
      return;
    }
    // The comment asked for this sentence to go and it went: that is the whole fix, there is nothing to judge.
    if (blank && t.item.cut) { verdict({ solved: true, reply: 'Đã bỏ câu này.', ask: '' }); return; }
    // A sentence the essay already has is never a fix (found by code). Places still waiting to be fixed are left out: those words may go.
    if (!blank && back === null) {
      const others = Object.fromEntries(tasks.filter((x) => x.item.key !== key && !x.item.add).map((x) => [x.item.key, fix.solved.includes(x.item.key) ? edits[x.item.key] || '' : CUT]));
      const rest = Object.entries(essay.drafts).map(([id, text]) => applyEdits(text, tasks.filter((x) => x.item.sectionId === id && !(x.item.key === key && t.item.add)), { ...edits, ...others, [key]: CUT })).join('\n');
      const twice = repeatedIn(edits[key] || '', rest);
      if (twice) { verdict({ solved: false, reply: 'Câu “' + (twice.length > 90 ? twice.slice(0, 87) + '…' : twice) + '” đã có sẵn trong bài rồi nè.', ask: 'viết một câu nói thêm điều mới, hoặc để trống ô này nếu chỗ đó không cần nữa nha' }); return; }
    }
    // Written along the hidden fix (the first-letter hints): solved at once, nothing to ask the AI.
    if ((t.item.hidden || t.item.copy) && !blank && !t.item.add && (edits[key] || '').trim() === t.item.quote!.trim()) { verdict({ solved: false, reply: 'Câu này vẫn y như cũ nè.', ask: t.how || '' }); return; }
    // From the hidden band 8 version: the student's sentence is compared with the idea of that one, among the fixes that already passed.
    if (t.item.hidden && !blank && t.item.fix) {
      setCheckingFix(key); setFixError('');
      try {
        const paragraph = applyEdits(before, toPlace.filter((x) => x.item.sectionId === sec && (x.item.key === key || fix.solved.includes(x.item.key))), edits);
        verdict(await checkSame(prompt, chains, { old: t.item.add ? '' : t.item.quote!.slice(0, 1500), sample: t.item.fix.slice(0, 800), why: (t.title + '. ' + t.item.text + ' Cần làm: ' + (t.how || '')).slice(0, 800), mine: edits[key].trim().slice(0, 1000), paragraph }));
      } catch (e) { setFixError(aiErrorText(e)); }
      setCheckingFix(null);
      return;
    }
    // A sentence to type out: all of it right is done at once; anything else is the student's own wording, which the AI judges.
    if (!blank && (t.item.copy ? typedOut(t.item.fix!, edits[key]) : matchesFix(t, edits[key] || ''))) { verdict({ solved: true, reply: 'Đã sửa đúng chỗ này.', ask: '' }); return; }
    // Anything else, in an AI review, the AI judges: ideas and flow against the comment, and a vocabulary or grammar fix
    // in the student's own words on whether it is correct (the suggested fix is only one right way).
    const task = (review?.source === 'ai' ? { sectionId: sec, criterion: t.crit as 'tr' | 'cc' | 'lr' | 'gra', quote: t.item.quote!.slice(0, 600), title: t.title.slice(0, 100), ask: t.ask.slice(0, 3).map((q) => q.slice(0, 400)), how: t.item.add ? ('Học sinh THÊM một câu mới ngay sau câu trích (câu trích được giữ nguyên, không bị thay). ' + (t.how || '')).slice(0, 480) : t.how, starter: (t.starter || '').slice(0, 200), aim: t.item.text.replace(/\*\*/g, '').replace(/\n*GHI NHỚ:[\s\S]*$/, '').slice(0, 800), ...(t.model && (t.crit === 'lr' || t.crit === 'gra') ? { model: t.model.slice(0, 800) } : {}) } : null);
    if (!task) {
      const ok = passes(t, after, before);
      verdict({ solved: ok, reply: ok ? t.ok : 'Câu mới còn ngắn quá. Làm theo cách sửa ở trên thay vì chỉ xoá câu cũ.', ask: '' });
      return;
    }
    setCheckingFix(key); setFixError('');
    try { verdict(await checkFix(prompt, chains, task, before, after)); }
    catch (e) { setFixError(aiErrorText(e)); }
    setCheckingFix(null);
  };

  /** "Gợi ý", only when asked: collocations and sentence frames for the next sentence of this comment's paragraph. */
  const helpTask = (t: FixTask) => {
    const sec = t.item.sectionId!;
    const task = { sectionId: sec, criterion: t.crit as 'tr' | 'cc' | 'lr' | 'gra', quote: (t.item.quote || '').slice(0, 600), title: t.title.slice(0, 100), ask: t.ask.slice(0, 3).map((q) => q.slice(0, 400)), how: t.item.add ? ('Học sinh THÊM một câu mới ngay sau câu trích (câu trích được giữ nguyên, không bị thay). ' + (t.how || '')).slice(0, 480) : t.how, starter: (t.starter || '').slice(0, 200), aim: t.item.text.replace(/\*\*/g, '').slice(0, 800), ...(t.item.hidden && t.item.fix ? { model: t.item.fix.slice(0, 800) } : {}) };
    return helpFix(prompt, chains, task, essay.drafts[sec] || '');
  };

  return { tasks, toPlace, typed, doneFix, taskOf, edits, solvedN, fixing, setEdit, checkTask, helpTask, openFix, setOpenFix, checkingFix, fixError, setFixError };
}
