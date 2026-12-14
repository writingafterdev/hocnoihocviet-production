import { getAdmin, notFound } from '@/lib/admin';
import { addMessage, authorsOf, getMessage, peopleOf, listBoard, listInbox, MAX_LEN, removeMessage, setStatus, setTag, STATUSES, TAGS, type Status, type Tag } from '@/lib/db/chat';
import { fail, json, readJson } from '@/lib/http';
import { pushToRooms } from '@/lib/chat/push';

/** ?view=inbox|board: every private message sent to the admin (with the admin's replies), or the cards of the board. Admin only. */
export async function GET(request: Request) {
  if (!(await getAdmin(request))) return notFound();
  const board = new URL(request.url).searchParams.get('view') === 'board';
  const messages = board ? await listBoard() : await listInbox();
  return json({ messages, authors: await authorsOf(peopleOf(messages)) });
}

/** { action: 'reply', threadId, body } · { action: 'tag', id, tag } · { action: 'status', id, status } · { action: 'delete', id }. */
export async function POST(request: Request) {
  const r = await readJson<{ action?: string; id?: string; threadId?: string; body?: string; tag?: string | null; status?: string }>(request, { admin: true, maxBytes: 8 * 1024 });
  if (r instanceof Response) return r;
  const b = r.body;
  if (b.action === 'reply') {
    const body = String(b.body ?? '').trim();
    if (!b.threadId || !body || body.length > MAX_LEN) return fail('invalid', 400);
    const msg = await addMessage({ channel: 'dm', threadId: b.threadId, userId: r.user.id, body });
    if (!msg) return fail('rate', 429);
    const authors = await authorsOf(peopleOf([msg]));
    await pushToRooms(['dm-' + b.threadId, 'admin'], { type: 'msg', msg, authors });
    return json({ message: msg, authors });
  }
  const msg = b.id ? await getMessage(b.id) : null;
  if (!msg) return fail('not_found', 404);
  const rooms = msg.channel === 'group' ? ['group', 'admin'] : ['admin', 'dm-' + msg.threadId];
  if (b.action === 'tag') {
    const tag = b.tag == null ? null : (TAGS as string[]).includes(b.tag) ? (b.tag as Tag) : undefined;
    if (tag === undefined) return fail('invalid', 400);
    await setTag(msg.id, tag);
    await pushToRooms(['admin'], { type: 'tag', id: msg.id, tag });
    return json({ ok: true });
  }
  if (b.action === 'status') {
    if (!(STATUSES as string[]).includes(b.status ?? '')) return fail('invalid', 400);
    await setStatus(msg.id, b.status as Status);
    return json({ ok: true });
  }
  if (b.action === 'delete') {
    await removeMessage(msg.id);
    await pushToRooms(rooms, { type: 'del', id: msg.id });
    return json({ ok: true });
  }
  return fail('invalid', 400);
}
