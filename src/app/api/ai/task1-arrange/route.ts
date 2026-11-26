import { findTask1Prompt } from '@/content/task1';
import { getUser } from '@/lib/auth';
import { aiErrorResponse, AiError } from '@/lib/ai/claude';
import { aiTask1Arrange } from '@/lib/ai/task1';
import { judge, type Row } from '@/features/task1/engine';

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const idxList = (x: unknown, n: number) => (Array.isArray(x) ? x.filter((i) => Number.isInteger(i) && i >= 0 && i < n) : []) as number[];

/** ② Chia đoạn Gợi ý: { promptId, found: Row[], current } → a way to divide the findings and the plan it gives. One "hint" use. */
export async function POST(request: Request) {
  const user = await getUser(request);
  if (!user) return json({ error: 'unauthorized' }, 401);
  let b: { promptId?: unknown; found?: unknown; current?: { overview?: unknown; bodies?: Record<string, unknown> } };
  try { b = await request.json(); } catch { return json({ error: 'invalid' }, 400); }
  const pr = typeof b?.promptId === 'string' ? findTask1Prompt(b.promptId) : null;
  const rows = (Array.isArray(b?.found) ? b.found : []).slice(0, 30) as Row[];
  if (!pr || rows.length < 2 || !rows.every((r) => Array.isArray(r) && r.length <= 12 && r.every((e) => e && typeof e.k === 'string' && typeof e.id === 'string' && e.id.length <= 80))) return json({ error: 'invalid' }, 400);
  // Only findings the checks pass: the student's list is checked again so the AI never works from a made-up one.
  if (!rows.every((r) => judge(pr, r).ok)) return json({ error: 'invalid' }, 400);
  const n = rows.length, cur = b.current || {};
  const current = { overview: idxList(cur.overview, n), bodies: Object.fromEntries(['b1', 'b2', 'b3'].map((k) => [k, idxList(cur.bodies?.[k], n)])) };
  try {
    return json({ arrangement: await aiTask1Arrange(user.id, pr, rows, current) });
  } catch (err) {
    return aiErrorResponse(err instanceof Error ? err : new AiError('upstream'), { route: 'task1-arrange', userId: user.id });
  }
}
