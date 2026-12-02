import { findTask1Prompt } from '@/content/task1';
import { aiTask1Review } from '@/lib/ai/task1';
import { aiReply, fail, readJson } from '@/lib/http';

/** Task 1 "Nộp bài": the assessment of the report against the Task 1 criteria and the prompt's key features. One "essay" use. Admins only. */
export async function POST(request: Request) {
  const r = await readJson<{ promptId?: unknown; paragraphs?: unknown }>(request, { admin: true });
  if (r instanceof Response) return r;
  const pr = typeof r.body.promptId === 'string' ? findTask1Prompt(r.body.promptId) : null;
  const paras = Array.isArray(r.body.paragraphs) ? r.body.paragraphs.filter((t): t is string => typeof t === 'string' && !!t.trim()).map((t) => t.slice(0, 4000)).slice(0, 10) : [];
  if (!pr || !paras.length) return fail('invalid', 400);
  return aiReply('task1-review', r.user.id, async () => ({ review: await aiTask1Review(r.user.id, pr, paras) }));
}
