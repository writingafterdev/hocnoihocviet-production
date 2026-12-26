import { getAdmin, notFound } from '@/lib/admin';
import { json } from '@/lib/http';

/** Task 1 is open only to admins for now: 200 for them, 404 for everyone else. `guided` (Viết có hướng dẫn) stays admin-only after Task 1 opens. */
export async function GET(request: Request) {
  if (!(await getAdmin(request))) return notFound();
  return json({ ok: true, guided: true });
}
