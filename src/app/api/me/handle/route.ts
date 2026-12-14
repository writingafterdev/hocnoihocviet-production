import { getUser } from '@/lib/auth';
import { ensureHandles, setHandle } from '@/lib/db/handle';
import { fail, json, readJson } from '@/lib/http';

/** The signed-in student's username (made on first look). */
export async function GET(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  return json({ username: (await ensureHandles([user.id]))[user.id] ?? null });
}

/** { username } → changes it. 400 not allowed (3–20 letters, digits, . and _), 409 someone has it. */
export async function PUT(request: Request) {
  const r = await readJson<{ username?: string }>(request, { maxBytes: 1024 });
  if (r instanceof Response) return r;
  const res = await setHandle(r.user.id, String(r.body.username ?? ''));
  if (res === 'invalid') return fail('invalid', 400);
  if (res === 'taken') return fail('taken', 409);
  return json({ username: (await ensureHandles([r.user.id]))[r.user.id] });
}
