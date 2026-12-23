import { getAdmin } from '@/lib/admin';
import { addMessage, authorsFor, feedbackFor, MAX_IMAGES, MAX_LEN, userExists } from '@/lib/db/chat';
import { fail, json, readJson } from '@/lib/http';
import { pushToRooms } from '@/lib/chat/push';

/** { channel: 'group' | 'dm' | 'staff' (admins only), body, replyTo? (the id of a message in the same place) }: a student writes to the group, or to the admin (their own private thread). `to` (admins only): the student whose private thread the admin writes in; with `aboutFeedback`, the message answers the feedback they left and carries it. */
export async function POST(request: Request) {
  const r = await readJson<{ channel?: string; body?: string; to?: string; replyTo?: string; images?: unknown; aboutFeedback?: unknown }>(request, { maxBytes: 8 * 1024 });
  if (r instanceof Response) return r;
  const body = String(r.body.body ?? '').trim();
  const images = Array.isArray(r.body.images) ? r.body.images.filter((i): i is string => typeof i === 'string').slice(0, MAX_IMAGES) : [];
  if ((!body && !images.length) || body.length > MAX_LEN) return fail('invalid', 400);
  const dm = r.body.channel === 'dm';
  const staff = r.body.channel === 'staff';
  if (staff && !(await getAdmin(request))) return fail('forbidden', 403);
  const to = dm && typeof r.body.to === 'string' ? r.body.to : '';
  if (to && !(await getAdmin(request))) return fail('forbidden', 403);
  if (to && !(await userExists(to))) return fail('not_found', 404);
  const thread = dm ? to || r.user.id : null;
  const msg = await addMessage({ channel: staff ? 'staff' : dm ? 'dm' : 'group', threadId: thread, userId: r.user.id, body, replyTo: typeof r.body.replyTo === 'string' ? r.body.replyTo : null, images, feedback: to && r.body.aboutFeedback === true ? await feedbackFor(to) : null });
  if (!msg) return fail('rate', 429);
  const authors = await authorsFor([msg]);
  await pushToRooms(staff ? ['staff'] : dm ? ['dm-' + thread, 'admin'] : ['group'], { type: 'msg', msg, authors });
  return json({ message: msg, authors });
}
