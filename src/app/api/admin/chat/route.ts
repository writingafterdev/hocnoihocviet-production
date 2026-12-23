import { getAdmin, notFound } from '@/lib/admin';
import { authorsFor, getMessage, listBoard, listThread, listThreads, removeMessage, setStatus, setTag, STATUSES, TAGS, type Status, type Tag } from '@/lib/db/chat';
import { fail, json, readJson } from '@/lib/http';
import { pushToRooms } from '@/lib/chat/push';

/** ?view=threads: the last message of every student's private chat · ?view=thread&id=<student>&after=<time>: one of those chats · ?view=board: the cards of the board. Admin only. */
export async function GET(request: Request) {
  if (!(await getAdmin(request))) return notFound();
  const q = new URL(request.url).searchParams;
  const view = q.get('view'), id = q.get('id') || '';
  if (view === 'thread' && !id) return fail('invalid', 400);
  const messages = view === 'board' ? await listBoard() : view === 'thread' ? await listThread(id, Number(q.get('after')) || 0) : await listThreads();
  return json({ messages, authors: await authorsFor(messages, [...(id ? [id] : []), ...messages.flatMap((m) => (m.threadId ? [m.threadId] : []))]) });
}

/** { action: 'tag', id, tag } · { action: 'status', id, status } · { action: 'delete', id }. Writing to a student goes through /api/chat/send. */
export async function POST(request: Request) {
  const r = await readJson<{ action?: string; id?: string; tag?: string | null; status?: string }>(request, { admin: true, maxBytes: 8 * 1024 });
  if (r instanceof Response) return r;
  const b = r.body;
  const msg = b.id ? await getMessage(b.id) : null;
  if (!msg) return fail('not_found', 404);
  // The admins' own room is nobody else's business: no tags, no board, and only its own room hears about it.
  const rooms = msg.channel === 'staff' ? ['staff'] : msg.channel === 'group' ? ['group', 'admin'] : ['admin', 'dm-' + msg.threadId];
  if (msg.channel === 'staff' && b.action !== 'delete') return fail('invalid', 400);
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
