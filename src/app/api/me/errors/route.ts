import { getUser } from '@/lib/auth';
import { deleteErrors, listErrors, saveErrors } from '@/lib/db/errors';
import { errorType } from '@/lib/error-types';
import { fail, json } from '@/lib/http';

const clean = (x: unknown, max: number) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim() : '').slice(0, max);

/** The student's Thư viện lỗi: every saved error type, newest first. */
export async function GET(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  return json({ items: await listErrors(user.id) });
}

/** { items: [{ id, kind, n, bad, good }] } → saved (free for everyone). 409 "full" when the library is full. */
export async function POST(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  let body: { items?: unknown };
  try { body = await request.json(); } catch { return fail('invalid', 400); }
  const list = Array.isArray(body.items) ? body.items.slice(0, 20) : [];
  const rows = list.flatMap((x: { id?: unknown; kind?: unknown; n?: unknown; bad?: unknown; good?: unknown }) => {
    const id = clean(x?.id, 120);
    return id && errorType(x?.kind) ? [{ id, kind: String(x.kind), n: Math.max(1, Math.min(99, Math.round(Number(x.n) || 1))), bad: clean(x.bad, 400), good: clean(x.good, 400) }] : [];
  });
  if (!rows.length) return fail('invalid', 400);
  if (!(await saveErrors(user.id, rows))) return fail('full', 409);
  return json({ ok: true });
}

/** { ids: string[] } → removed from the library. */
export async function DELETE(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  let body: { ids?: unknown };
  try { body = await request.json(); } catch { return fail('invalid', 400); }
  const ids = (Array.isArray(body.ids) ? body.ids : []).map((x) => clean(x, 120)).filter(Boolean).slice(0, 20);
  await deleteErrors(user.id, ids);
  return json({ ok: true });
}
