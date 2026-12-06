import { getUser } from '@/lib/auth';
import { deleteUser } from '@/lib/db/account';
import { fail, json } from '@/lib/http';

/** { confirm: <the account's email> } → deletes the signed-in student's account and everything they wrote. Cannot be undone. */
export async function DELETE(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  let body: { confirm?: unknown } = {};
  try { body = await request.json(); } catch { return fail('invalid', 400); }
  if (typeof body.confirm !== 'string' || body.confirm.trim().toLowerCase() !== user.email.toLowerCase()) return fail('invalid', 400);
  await deleteUser(user.id);
  return json({ ok: true });
}
