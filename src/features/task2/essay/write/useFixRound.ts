import { useMemo, useState } from 'react';
import type { Prompt } from '@/content/prompts';
import type { EssayState } from '../../../attempts/store';
import { aiErrorText } from '../../../shared/ai/request';
import type { Chain } from '@/core/chain/types';
import type { EssayReview } from '@/features/task2/grading/scoring';
import { passes, type FixTask } from '../FixFlow';
import { checkFix, helpFix } from '../fix-api';
import { applyEdits, CUT, matchesFix } from '../InlineFix';
import type { Note } from './Marked';

/** Every comment that quotes the essay is fixed in place ("Sửa" on its card); guiding questions come with the idea/flow ones. */
const isFixable = (n: Note) => !!n.item.quote && !!n.item.sectionId;
/** The comment carries its own fix (and questions) from the grading, so they belong together. */
const ownFix = (n: Note) => !!(n.item.fix || n.item.how || n.item.ask?.length || n.item.task?.model);
export const fixKey = (n: Note) => n.crit + ':' + n.item.key;
/** The comment as a fix task: its own fix, meaning and questions from the grading (or the comment's words as the question). */
const taskFor = (n: Note): FixTask => {
  const item = { ...n.item, key: fixKey(n) };
  const own = { item, crit: n.crit, title: n.item.label || 'Sửa', how: n.item.how || undefined, ask: n.item.ask?.length ? n.item.ask : n.item.task?.ask || [], starter: n.item.task?.starter, ok: n.item.task?.ok || 'Đã sửa xong chỗ này.', model: n.item.task?.model || n.item.fix, vi: n.item.task?.vi || n.item.vi };
  if (ownFix(n) || n.crit === 'lr' || n.crit === 'gra') return own;
  // A comment graded before comments carried their own fix: its explanation stands in as the question.
  return { ...own, ask: own.ask.length || own.how ? own.ask : [n.item.text.replace(/\*\*/g, '')] };
};

/**
 * The fix round after grading: each comment that quotes the essay becomes a task, rewritten in place and checked
 * (by its hidden fix, or by the AI for ideas and flow).
 */
export function useFixRound({ notes, sending, essay, setEssay, review, prompt, chains }: {
  notes: Note[]; sending: boolean; essay: EssayState; setEssay: (fn: (e: EssayState) => EssayState) => void; review: EssayReview | null | undefined; prompt: Prompt; chains: Chain[];
}) {
  /** The comment open for rewriting, the one being checked, and the last error. */
  const [openFix, setOpenFix] = useState<string | null>(null);
  const [checkingFix, setCheckingFix] = useState<string | null>(null);
  const [fixError, setFixError] = useState('');

  const tasks = useMemo(() => (sending ? [] : notes.filter(isFixable).map(taskFor)), [notes, sending]);
  const taskOf = (n: Note) => tasks.find((t) => t.item.key === fixKey(n)) || null;
  const edits = essay.fix?.edits || {};
  const solvedN = essay.fix ? tasks.filter((t) => essay.fix!.solved.includes(t.item.key)).length : 0;
  /** Comments whose words are struck through in the essay: open for fixing, rewritten, or solved. */
  const fixing: Record<string, { edit: string; open: boolean }> = {};
  tasks.forEach((t) => { const k = t.item.key; if (openFix === k || (edits[k] || '').trim() || essay.fix?.solved.includes(k)) fixing[k] = { edit: edits[k] || '', open: openFix === k }; });
  const setEdit = (key: string, v: string) => setEssay((e) => (e.fix ? { ...e, fix: { ...e.fix, edits: { ...e.fix.edits, [key]: v } } } : e));

  const checkTask = async (t: FixTask) => {
    const fix = essay.fix;
    if (!fix || checkingFix) return;
    const sec = t.item.sectionId!, before = essay.drafts[sec] || '';
    const key = t.item.key;
    // The box left blank on a struck sentence means "take it out": "Kiểm tra" still judges whether cutting it fits.
    const blank = !t.item.add && !(edits[key] || '').trim();
    const after = applyEdits(before, [t], blank ? { ...edits, [key]: CUT } : edits);
    const verdict = (v: { solved: boolean; reply: string; ask: string }) => setEssay((e) => (e.fix ? { ...e, fix: { ...e.fix, ...(blank && v.solved ? { edits: { ...e.fix.edits, [key]: CUT } } : {}), checks: { ...e.fix.checks, [key]: v }, solved: v.solved ? [...e.fix.solved.filter((x) => x !== key), key] : e.fix.solved.filter((x) => x !== key) } } : e));
    // A sentence to cut, outside an AI review: "Bỏ câu này" takes it out; nothing to check. In an AI review it is the normal box (blank = cut, or a rewrite) and "Kiểm tra" judges it.
    if (t.item.cut && review?.source !== 'ai') {
      setEssay((e) => (e.fix ? { ...e, fix: { ...e.fix, edits: { ...e.fix.edits, [key]: CUT }, checks: { ...e.fix.checks, [key]: { solved: true, reply: 'Đã bỏ câu này.', ask: '' } }, solved: [...e.fix.solved.filter((x) => x !== key), key] } } : e));
      return;
    }
    // Written along the hidden fix (the first-letter hints): solved at once, nothing to ask the AI.
    if (!blank && matchesFix(t, edits[key] || '')) { verdict({ solved: true, reply: 'Đã sửa đúng chỗ này.', ask: '' }); return; }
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
    const task = { sectionId: sec, criterion: t.crit as 'tr' | 'cc' | 'lr' | 'gra', quote: (t.item.quote || '').slice(0, 600), title: t.title.slice(0, 100), ask: t.ask.slice(0, 3).map((q) => q.slice(0, 400)), how: t.item.add ? ('Học sinh THÊM một câu mới ngay sau câu trích (câu trích được giữ nguyên, không bị thay). ' + (t.how || '')).slice(0, 480) : t.how, starter: (t.starter || '').slice(0, 200), aim: t.item.text.replace(/\*\*/g, '').slice(0, 800) };
    return helpFix(prompt, chains, task, essay.drafts[sec] || '');
  };

  return { tasks, taskOf, edits, solvedN, fixing, setEdit, checkTask, helpTask, openFix, setOpenFix, checkingFix, fixError, setFixError };
}
