import { getUser } from '@/lib/auth';
import { activateGift, giftOffer } from '@/lib/db/challenge';
import { fail, json } from '@/lib/http';

/** The free days waiting for this student (the Thử thách gift), shown on the pricing page's Pro card. */
export async function GET(request: Request) {
  const user = await getUser(request);
  return json({ days: user ? await giftOffer(user.id).catch(() => null) : null });
}

/** Claims those days: they are added to the student's Pro, once. */
export async function POST(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  if (!(await activateGift(user.id))) return fail('not_ready', 409);
  return json({ ok: true });
}
