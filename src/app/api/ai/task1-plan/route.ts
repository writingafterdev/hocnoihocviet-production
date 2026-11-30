import { findTask1Prompt } from '@/content/task1';
import { getUser } from '@/lib/auth';
import { aiErrorResponse, AiError } from '@/lib/ai/claude';
import { aiTask1Plan, aiTask1PlanFromOutline, type Task1Outline, type Task1Plan } from '@/lib/ai/task1';
import type { Row } from '@/features/task1/engine';

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const idsOk = (ids: unknown): ids is string[] => Array.isArray(ids) && ids.length <= 40 && ids.every((x) => typeof x === 'string' && x.length <= 40);
const outlineOk = (o: unknown): o is Task1Outline => !!o && typeof o === 'object' && idsOk((o as Task1Outline).overview) && Array.isArray((o as Task1Outline).bodies) && (o as Task1Outline).bodies.length <= 4 && (o as Task1Outline).bodies.every((b) => b && typeof b.key === 'string' && /^b[1-4]$/.test(b.key) && idsOk(b.opts));
const rowsOk = (rows: unknown): rows is Row[] => Array.isArray(rows) && rows.length <= 20 && rows.every((r) => Array.isArray(r) && r.length <= 30 && r.every((e) => e && typeof e.id === 'string' && ['val', 'group', 'tip'].includes(e.k)));

/** Task 1 "Viết có hướng dẫn": the sample report from the student's plan, sentence by sentence. One "fix" use.
 * The plan is the outline from Chia đoạn (option ids), or, for attempts from the old chip flow, their findings. */
export async function POST(request: Request) {
  const user = await getUser(request);
  if (!user) return Response.json({ error: 'unauthorized' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  let body: { promptId: string; plan?: Task1Plan; outline?: Task1Outline };
  try { body = await request.json(); } catch { return json({ error: 'invalid' }, 400); }
  const pr = body && typeof body.promptId === 'string' ? findTask1Prompt(body.promptId) : null;
  if (pr && body.outline !== undefined) {
    if (!outlineOk(body.outline)) return json({ error: 'invalid' }, 400);
    try { return json({ sentences: await aiTask1PlanFromOutline(user.id, pr, body.outline) }); }
    catch (err) { return aiErrorResponse(err instanceof Error ? err : new AiError('upstream'), { route: 'task1-plan', userId: user.id }); }
  }
  const plan = body && body.plan;
  if (!pr || !plan || !rowsOk(plan.overview) || !Array.isArray(plan.bodies) || plan.bodies.length > 4 || !plan.bodies.every((b) => b && typeof b.key === 'string' && rowsOk(b.rows))) return json({ error: 'invalid' }, 400);
  try {
    return json({ sentences: await aiTask1Plan(user.id, pr, plan) });
  } catch (err) {
    return aiErrorResponse(err instanceof Error ? err : new AiError('upstream'), { route: 'task1-plan', userId: user.id });
  }
}
