import { getUser } from '@/lib/auth';
import { drillDoneIds } from '@/lib/db/drill';
import { fail, json } from '@/lib/http';

/** Phát triển ý: the ids of the statements the student has finished (at least one attempt passed), for the library's ✓. */
export async function GET(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  return json({ ids: await drillDoneIds(user.id) });
}
