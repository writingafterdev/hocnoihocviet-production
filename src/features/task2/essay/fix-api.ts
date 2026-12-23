/** Browser side of the fix round: check one fix (see /api/ai/essay-fix). */
import type { Prompt } from '@/content/prompts';
import { postAi } from '../../shared/ai/request';
import type { Chain } from '@/core/chain/types';
import { plainWords } from '@/core/essay/plain-words';
import type { CheckOut } from '@/core/essay/types';
export type { CheckOut };

export interface PlanTask { sectionId: string; criterion: 'tr' | 'cc' | 'lr' | 'gra'; quote: string; title: string; ask: string[]; starter: string; aim: string; model?: string; vi?: string; why?: string; how?: string }

const base = (prompt: Prompt, chains: Chain[]) => ({ promptId: prompt.id, chains: chains.map(({ check, ...c }) => c), stance: '' });

export function checkFix(prompt: Prompt, chains: Chain[], task: PlanTask, before: string, after: string): Promise<CheckOut> {
  return postAi<CheckOut>('essay-fix', { ...base(prompt, chains), action: 'check', task, before, after }).then((v) => ({ ...v, reply: plainWords(v.reply || ''), ask: plainWords(v.ask || '') }));
}


/** "Kiểm tra" on a comment from the hidden band 8 version: does the student's own sentence do what that one was written for, whatever its words? */
export function checkSame(prompt: Prompt, chains: Chain[], x: { old: string; sample: string; why: string; mine: string; paragraph: string }): Promise<CheckOut> {
  return postAi<CheckOut>('essay-fix', { ...base(prompt, chains), action: 'same', ...x }).then((v) => ({ ...v, reply: plainWords(v.reply || ''), ask: plainWords(v.ask || '') }));
}

export interface HelpItem { en: string; vi: string }
export interface HelpOut { move: string; phrases: HelpItem[]; frames: HelpItem[] }
/** "Gợi ý", on demand: collocations and sentence frames for the next sentence (never the idea). */
export function helpFix(prompt: Prompt, chains: Chain[], task: PlanTask, paragraph: string): Promise<HelpOut> {
  return postAi<HelpOut>('essay-fix', { ...base(prompt, chains), action: 'help', task, paragraph });
}
