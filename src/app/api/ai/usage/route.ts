import { aiConfigured } from '@/lib/ai/env';
import { limitsOf, remaining } from '@/lib/ai/quota';
import { getUser } from '@/lib/auth';
import { fail, json } from '@/lib/http';

/** The signed-in student's limits and what is left of each in its period (day, week or month). */
export async function GET(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  return json({ configured: await aiConfigured(), limits: await limitsOf(user.id), ...(await remaining(user.id)) });
}
