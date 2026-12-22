import { STEP_MAX } from '@/core/chain/limits';
import { aiStepScan } from '@/lib/ai/chain-coach';
import { coachRoute } from '@/lib/ai/http';
import { fail } from '@/lib/http';

/** Quick drill, after Enter on a step: phrases used, better wording, the next question. */
export const POST = coachRoute('step-scan', (r) => {
  const index = Math.max(0, Math.min(11, Math.round(Number(r.body.index) || 0)));
  const step = typeof r.body.step === 'string' ? r.body.step.slice(0, STEP_MAX).trim() : '';
  if (!step) return fail('invalid', 400);
  const suggested = Array.isArray(r.body.suggested) ? r.body.suggested.filter((x): x is string => typeof x === 'string' && x.length <= 80).slice(0, 6) : [];
  return aiStepScan(r.userId, r.prompt, r.chain, index, step, suggested);
});
