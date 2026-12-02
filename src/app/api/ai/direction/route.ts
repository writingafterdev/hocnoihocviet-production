import { findPrompt } from '@/content/prompts';
import { directionWording } from '@/lib/ai/direction';
import { aiReply, fail, readJson } from '@/lib/http';
import { directionQuestion } from '@/features/task2/essay/direction';

/** Chọn hướng bài: { promptId } → what each mạch ý does in each direction, for that prompt (shared by every student). */
export async function POST(request: Request) {
  const r = await readJson<{ promptId?: unknown }>(request);
  if (r instanceof Response) return r;
  const p = typeof r.body.promptId === 'string' ? findPrompt(r.body.promptId) : null;
  if (!p || !directionQuestion(p)) return fail('invalid', 400);
  return aiReply('direction', r.user.id, async () => ({ wording: await directionWording(r.user.id, p) }));
}
