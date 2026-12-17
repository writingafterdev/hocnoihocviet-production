import { getMessage, removeMessage } from '@/lib/db/chat';
import { fail, json, readJson } from '@/lib/http';
import { pushToRooms } from '@/lib/chat/push';

/** { id }: someone takes back a message they wrote themselves (in the group or in their own thread to the admin). Never anyone else's, never the admins' room. */
export async function POST(request: Request) {
  const r = await readJson<{ id?: string }>(request, { maxBytes: 1024 });
  if (r instanceof Response) return r;
  const msg = r.body.id ? await getMessage(r.body.id) : null;
  if (!msg || msg.channel === 'staff' || msg.userId !== r.user.id) return fail('not_found', 404);
  await removeMessage(msg.id);
  await pushToRooms(msg.channel === 'group' ? ['group', 'admin'] : ['admin', 'dm-' + msg.threadId], { type: 'del', id: msg.id });
  return json({ ok: true });
}
