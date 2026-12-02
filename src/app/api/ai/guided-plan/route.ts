import { aiGuidedPlan } from '@/lib/ai/guided-essay';
import { readAiRequest } from '@/lib/ai/http';
import { aiReply, fail } from '@/lib/http';
import type { Chain } from '@/features/task2/chainlab/types';
import { MAX_BODIES } from '@/features/task2/essay/direction';

/** "Viết có hướng dẫn": the sample essay (or the drill's paragraph) from the student's chains, sentence by sentence. One "fix" use. */
export async function POST(request: Request) {
  const r = await readAiRequest<{ promptId: string; chains: Chain[]; stance: string; sentence?: string }>(request);
  if (r instanceof Response) return r;
  if (!r.body.chains.length || r.body.chains.length > MAX_BODIES) return fail('invalid', 400);
  // `sentence`: the drill's statement; the plan is then one paragraph from its single chain.
  const sentence = typeof r.body.sentence === 'string' ? r.body.sentence.slice(0, 600) : '';
  return aiReply('guided-plan', r.userId, async () => ({
    sentences: await aiGuidedPlan(r.userId, r.prompt, sentence ? r.body.chains.slice(0, 1) : r.body.chains, sentence || undefined, sentence ? '' : String(r.body.stance || '').slice(0, 400)),
  }));
}
