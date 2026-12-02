import { aiChainHint } from '@/lib/ai/chain-coach';
import { coachRoute } from '@/lib/ai/http';

/** "Bí? Gợi ý": one open question towards the next step. */
export const POST = coachRoute('chain-hint', (r) => {
  const asked = Array.isArray(r.body.asked) ? r.body.asked.filter((a): a is string => typeof a === 'string' && a.length <= 300).slice(-6) : [];
  return aiChainHint(r.userId, r.prompt, r.chain, asked);
});
