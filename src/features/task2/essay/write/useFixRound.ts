import { useMemo, useState } from 'react';
import type { Prompt } from '@/content/prompts';
import type { EssayState } from '../../../attempts/store';
import { AI_ERROR_TEXT, AiRequestError } from '../../../shared/ai/request';
import type { Chain } from '../../chainlab/types';
import type { EssayReview } from '../../desk/scoring';
import { passes, type FixTask } from '../FixFlow';
import { checkFix } from '../fix-api';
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
    const after = applyEdits(before, [t], edits);
    const key = t.item.key;
    const verdict = (v: { solved: boolean; reply: string; ask: string }) => setEssay((e) => (e.fix ? { ...e, fix: { ...e.fix, checks: { ...e.fix.checks, [key]: v }, solved: v.solved ? [...e.fix.solved.filter((x) => x !== key), key] : e.fix.solved.filter((x) => x !== key) } } : e));
    // A sentence to cut: "Bỏ câu này" takes it out; nothing to check.
    if (t.item.cut) {
      setEssay((e) => (e.fix ? { ...e, fix: { ...e.fix, edits: { ...e.fix.edits, [key]: CUT }, checks: { ...e.fix.checks, [key]: { solved: true, reply: 'Đã bỏ câu này.', ask: '' } }, solved: [...e.fix.solved.filter((x) => x !== key), key] } } : e));
      return;
    }
    // Written along the hidden fix (the first-letter hints): solved at once, nothing to ask the AI.
    if (matchesFix(t, edits[key] || '')) { verdict({ solved: true, reply: 'Đã sửa đúng chỗ này.', ask: '' }); return; }
    // Vocabulary and grammar have one right fix: not matching it is not solved yet.
    if ((t.crit === 'lr' || t.crit === 'gra') && t.model) {
      verdict({ solved: false, reply: 'Chưa khớp cách sửa. Bấm "Gợi ý thêm" để xem chữ cái đầu của từng từ.', ask: '' });
      return;
    }
    // Ideas and flow in an AI review: checked by the AI, with the planned task or the comment itself.
    const task = (review?.source === 'ai' ? { sectionId: sec, criterion: t.crit as 'tr' | 'cc', quote: t.item.quote!, title: t.title, ask: t.ask, how: t.how, starter: t.starter || '', aim: t.item.text.replace(/\*\*/g, '') } : null);
    if (!task) {
      const ok = passes(t, after, before);
      verdict({ solved: ok, reply: ok ? t.ok : 'Câu mới còn ngắn quá. Làm theo cách sửa ở trên thay vì chỉ xoá câu cũ.', ask: '' });
      return;
    }
    setCheckingFix(key); setFixError('');
    try { verdict(await checkFix(prompt, chains, task, before, after)); }
    catch (e) { setFixError(e instanceof AiRequestError ? AI_ERROR_TEXT[e.code] : AI_ERROR_TEXT.network); }
    setCheckingFix(null);
  };

  return { tasks, taskOf, edits, solvedN, fixing, setEdit, checkTask, openFix, setOpenFix, checkingFix, fixError, setFixError };
}
