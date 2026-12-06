import { getUser } from '@/lib/auth';
import { getGoal, setGoal } from '@/lib/db/account';
import { fail, json } from '@/lib/http';
import { GOAL_BANDS } from '@/features/goal/bands';

/** The signed-in student's target band: { band: number | null } (null until they have chosen one). */
export async function GET(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  return json({ band: await getGoal(user.id) });
}

/** { band } → sets the target band (one of GOAL_BANDS). */
export async function PUT(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  let body: { band?: unknown } = {};
  try { body = await request.json(); } catch { return fail('invalid', 400); }
  const band = Number(body.band);
  if (!GOAL_BANDS.includes(band)) return fail('invalid', 400);
  await setGoal(user.id, band);
  return json({ band });
}
