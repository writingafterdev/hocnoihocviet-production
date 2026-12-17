import { getAdmin } from '@/lib/admin';
import { getUser } from '@/lib/auth';
import { authorsFor, listGroup, listStaff, listThread } from '@/lib/db/chat';
import { fail, json } from '@/lib/http';

/** ?channel=group|dm|staff&after=<time>: the group, the signed-in student's private thread with the admin, or the admins' room (admins only). { me, messages, authors }. */
export async function GET(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  const url = new URL(request.url);
  const after = Number(url.searchParams.get('after')) || 0;
  const want = url.searchParams.get('channel');
  const admin = !!(await getAdmin(request));
  if (want === 'staff' && !admin) return fail('forbidden', 403);
  const messages = want === 'staff' ? await listStaff(after) : want === 'dm' ? await listThread(user.id, after) : await listGroup(after);
  const authors = await authorsFor(messages, [user.id]);
  return json({ me: { id: user.id, admin }, messages, authors });
}
