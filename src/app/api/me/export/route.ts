import { getUser } from '@/lib/auth';
import { exportUser } from '@/lib/db/account';
import { fail, NO_STORE } from '@/lib/http';

/** The signed-in student's data as a JSON file download. */
export async function GET(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  const data = await exportUser(user as { id: string; name: string; email: string; image?: string | null });
  return new Response(JSON.stringify(data, null, 2), { headers: { ...NO_STORE, 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': 'attachment; filename="hocnoihocviet-du-lieu.json"' } });
}
