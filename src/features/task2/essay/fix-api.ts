/** Browser side of the fix round: check one fix (see /api/ai/essay-fix). */
import type { Prompt } from '@/content/prompts';
import { postAi } from '../../shared/ai/request';
import type { Chain } from '@/core/chain/types';

export interface PlanTask { sectionId: string; criterion: 'tr' | 'cc' | 'lr' | 'gra'; quote: string; title: string; ask: string[]; starter: string; aim: string; model?: string; vi?: string; why?: string; how?: string }
export interface CheckOut { solved: boolean; reply: string; ask: string }

const base = (prompt: Prompt, chains: Chain[]) => ({ promptId: prompt.id, chains: chains.map(({ check, ...c }) => c), stance: '' });

export function checkFix(prompt: Prompt, chains: Chain[], task: PlanTask, before: string, after: string): Promise<CheckOut> {
  return postAi<CheckOut>('essay-fix', { ...base(prompt, chains), action: 'check', task, before, after });
}

