import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getUser } from '@/lib/auth';
import { getRun } from '@/lib/db/challenge';
import { proOf } from '@/lib/db/pro';
import { fail } from '@/lib/http';

/** The macros PDF lives in a private R2 bucket; this route hands it to Pro students and to anyone who earned it in Thử thách (Chép mẫu done). */
export async function GET(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  const { env } = await getCloudflareContext({ async: true });
  const allowed = !!(await proOf(env.DB, user.id)) || !!(await getRun(user.id))?.copyDoneAt;
  if (!allowed) return fail('forbidden', 403);
  const file = await env.DOCS.get('the-macros.pdf');
  if (!file) return fail('not_found', 404);
  return new Response(file.body, { headers: { 'Content-Type': 'application/pdf', 'Content-Length': String(file.size), 'Content-Disposition': 'attachment; filename="missbacxiu-the-macros.pdf"', 'Cache-Control': 'private, no-store' } });
}
