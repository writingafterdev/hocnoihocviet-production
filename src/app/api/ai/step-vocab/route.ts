import { aiStepVocab } from '@/lib/ai/chain-coach';
import { coachRoute } from '@/lib/ai/http';

/** Quick drill, "Gợi ý từ vựng" on one step. */
export const POST = coachRoute('step-vocab', (r) => {
  const index = Math.max(0, Math.min(11, Math.round(Number(r.body.index) || 0)));
  const question = typeof r.body.question === 'string' ? r.body.question.slice(0, 300) : '';
  return aiStepVocab(r.userId, r.prompt, r.chain, index, question, r.body.last === true);
});
