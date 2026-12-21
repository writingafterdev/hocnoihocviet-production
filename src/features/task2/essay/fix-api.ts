/** Browser side of the fix round: check one fix (see /api/ai/essay-fix). */
import type { Prompt } from '@/content/prompts';
import { postAi } from '../../shared/ai/request';
import type { Chain } from '@/core/chain/types';
import type { CheckOut } from '@/core/essay/types';
export type { CheckOut };

export interface PlanTask { sectionId: string; criterion: 'tr' | 'cc' | 'lr' | 'gra'; quote: string; title: string; ask: string[]; starter: string; aim: string; model?: string; vi?: string; why?: string; how?: string }

const base = (prompt: Prompt, chains: Chain[]) => ({ promptId: prompt.id, chains: chains.map(({ check, ...c }) => c), stance: '' });

export function checkFix(prompt: Prompt, chains: Chain[], task: PlanTask, before: string, after: string): Promise<CheckOut> {
  return postAi<CheckOut>('essay-fix', { ...base(prompt, chains), action: 'check', task, before, after });
}


export interface HelpItem { en: string; vi: string }
export interface HelpOut { move: string; phrases: HelpItem[]; frames: HelpItem[] }
/** "Gợi ý", on demand: collocations and sentence frames for the next sentence (never the idea). */
export function helpFix(prompt: Prompt, chains: Chain[], task: PlanTask, paragraph: string): Promise<HelpOut> {
  return postAi<HelpOut>('essay-fix', { ...base(prompt, chains), action: 'help', task, paragraph });
}
