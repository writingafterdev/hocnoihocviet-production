import { getAdmin } from '@/lib/admin';
import { getUser } from '@/lib/auth';
import { authorsOf, listGroup, listThread, peopleOf } from '@/lib/db/chat';
import { fail, json } from '@/lib/http';

/** ?channel=group|dm&after=<time>: the group, or the signed-in student's private thread with the admin. { me, messages, authors }. */
export async function GET(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  const url = new URL(request.url);
  const after = Number(url.searchParams.get('after')) || 0;
  const channel = url.searchParams.get('channel') === 'dm' ? 'dm' : 'group';
  const messages = channel === 'dm' ? await listThread(user.id, after) : await listGroup(after);
  const authors = await authorsOf([user.id, ...peopleOf(messages)]);
  return json({ me: { id: user.id, admin: !!(await getAdmin(request)) }, messages, authors });
}
