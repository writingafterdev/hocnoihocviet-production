import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getUser } from '@/lib/auth';
import { doneBoxes, getRun } from '@/lib/db/challenge';
import { proOf } from '@/lib/pro/orders';
import { fail } from '@/lib/http';

/** The macros PDF lives in a private R2 bucket; this route hands it to Pro students and to anyone who earned it in Thử thách: the first four boxes passed the AI check (kept on the server), then Chép mẫu. */
export async function GET(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  const { env } = await getCloudflareContext({ async: true });
  let allowed = !!(await proOf(env.DB, user.id));
  // Someone who bought the document already has it.
  if (!allowed) allowed = !!(await env.DB.prepare('select 1 x from buyer where email = ?').bind((user.email || '').toLowerCase()).first().catch(() => null));
  if (!allowed) {
    const run = await getRun(user.id);
    if (run?.copyDoneAt) { const done = new Set(await doneBoxes(user.id, run)); allowed = run.deck.filter((id) => done.has(id)).length >= 4; }
  }
  if (!allowed) return fail('forbidden', 403);
  const file = await env.DOCS.get('the-macros.pdf');
  if (!file) return fail('not_found', 404);
  return new Response(file.body, { headers: { 'Content-Type': 'application/pdf', 'Content-Length': String(file.size), 'Content-Disposition': 'attachment; filename="missbacxiu-the-macros.pdf"', 'Cache-Control': 'private, no-store' } });
}
