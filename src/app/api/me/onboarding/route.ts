import { getUser } from '@/lib/auth';
import { getOnboarding, setOnboarding } from '@/lib/db/onboarding';
import { fail, json } from '@/lib/http';
import { HARD_IDS } from '@/features/onboarding/hard';

/** The signed-in student's onboarding: { needs, hard, tour }. */
export async function GET(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  return json(await getOnboarding(user.id));
}

/** { hard?: string[], done?: true, tourDone?: true } → keeps the answers, or marks the questions or the tour finished. */
export async function PUT(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  let body: { hard?: unknown; done?: unknown; tourDone?: unknown } = {};
  try { body = await request.json(); } catch { return fail('invalid', 400); }
  let hard: string[] | undefined;
  if (body.hard !== undefined) {
    if (!Array.isArray(body.hard) || body.hard.length > 10 || !body.hard.every((x) => typeof x === 'string' && HARD_IDS.includes(x))) return fail('invalid', 400);
    hard = [...new Set(body.hard as string[])];
  }
  await setOnboarding(user.id, { hard, done: body.done === true, tourDone: body.tourDone === true });
  return json(await getOnboarding(user.id));
}
