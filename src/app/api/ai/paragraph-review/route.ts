import { readAiRequest } from '@/lib/ai/http';
import { aiParagraphReview } from '@/lib/ai/paragraph-review';
import { inChallenge } from '@/lib/ai/in-challenge';
import { aiReply, fail } from '@/lib/http';
import { markParagraphReviewed } from '@/lib/db/challenge';
import type { Chain } from '@/features/task2/chainlab/types';

/** "Nhận xét đoạn văn" in the drill: idea and flow comments on the paragraph, as fix tasks. No score. One "fix" use. */
export async function POST(request: Request) {
  const r = await readAiRequest<{ promptId: string; chains: Chain[]; stance: string; sentence: string; text: string }>(request);
  if (r instanceof Response) return r;
  const { chains, sentence, text } = r.body;
  if (chains.length !== 1 || typeof sentence !== 'string' || sentence.length > 600 || typeof text !== 'string' || !text.trim() || text.length > 4000) return fail('invalid', 400);
  return aiReply('paragraph-review', r.userId, () => inChallenge(r.userId, r.prompt.id, async () => {
    const tasks = await aiParagraphReview(r.userId, r.prompt, chains[0], sentence, text);
    // Thử thách step 4 closes only on a paragraph the AI reviewed (the server notes the very text it read).
    await markParagraphReviewed(r.userId, r.prompt.id, sentence, text).catch(() => {});
    return { tasks };
  }));
}
