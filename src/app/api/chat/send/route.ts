import { getAdmin } from '@/lib/admin';
import { addMessage, authorsFor, MAX_IMAGES, MAX_LEN } from '@/lib/db/chat';
import { fail, json, readJson } from '@/lib/http';
import { pushToRooms } from '@/lib/chat/push';

/** { channel: 'group' | 'dm' | 'staff' (admins only), body, replyTo? (the id of a message in the same place) }: a student writes to the group, or to the admin (their own private thread). */
export async function POST(request: Request) {
  const r = await readJson<{ channel?: string; body?: string; replyTo?: string; images?: unknown }>(request, { maxBytes: 8 * 1024 });
  if (r instanceof Response) return r;
  const body = String(r.body.body ?? '').trim();
  const images = Array.isArray(r.body.images) ? r.body.images.filter((i): i is string => typeof i === 'string').slice(0, MAX_IMAGES) : [];
  if ((!body && !images.length) || body.length > MAX_LEN) return fail('invalid', 400);
  const dm = r.body.channel === 'dm';
  const staff = r.body.channel === 'staff';
  if (staff && !(await getAdmin(request))) return fail('forbidden', 403);
  const msg = await addMessage({ channel: staff ? 'staff' : dm ? 'dm' : 'group', threadId: dm ? r.user.id : null, userId: r.user.id, body, replyTo: typeof r.body.replyTo === 'string' ? r.body.replyTo : null, images });
  if (!msg) return fail('rate', 429);
  const authors = await authorsFor([msg]);
  await pushToRooms(staff ? ['staff'] : dm ? ['dm-' + r.user.id, 'admin'] : ['group'], { type: 'msg', msg, authors });
  return json({ message: msg, authors });
}
