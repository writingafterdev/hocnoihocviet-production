import { isGuideId } from '@/core/guide/ids';
import { getUser } from '@/lib/auth';
import { markGuideSeen, seenGuides } from '@/lib/db/guides';
import { fail, json } from '@/lib/http';

/** { seen: string[] }: the first-time guides the signed-in student has already been shown. */
export async function GET(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  return json({ seen: await seenGuides(user.id) });
}

/** { id } → that guide was shown; it won't open by itself again. */
export async function PUT(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  let id: unknown;
  try { id = ((await request.json()) as { id?: unknown })?.id; } catch { return fail('invalid', 400); }
  if (!isGuideId(id)) return fail('invalid', 400);
  await markGuideSeen(user.id, id);
  return json({ ok: true });
}
