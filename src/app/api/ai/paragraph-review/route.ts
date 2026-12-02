import { readAiRequest } from '@/lib/ai/http';
import { aiParagraphReview } from '@/lib/ai/paragraph-review';
import { aiReply, fail } from '@/lib/http';
import type { Chain } from '@/features/task2/chainlab/types';

/** "Nhận xét đoạn văn" in the drill: idea and flow comments on the paragraph, as fix tasks. No score. One "fix" use. */
export async function POST(request: Request) {
  const r = await readAiRequest<{ promptId: string; chains: Chain[]; stance: string; sentence: string; text: string }>(request);
  if (r instanceof Response) return r;
  const { chains, sentence, text } = r.body;
  if (chains.length !== 1 || typeof sentence !== 'string' || sentence.length > 600 || typeof text !== 'string' || !text.trim() || text.length > 4000) return fail('invalid', 400);
  return aiReply('paragraph-review', r.userId, async () => ({ tasks: await aiParagraphReview(r.userId, r.prompt, chains[0], sentence, text) }));
}
