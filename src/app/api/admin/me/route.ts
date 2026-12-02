import { getAdmin } from '@/lib/admin';
import { json } from '@/lib/http';

/** { admin: boolean }: whether the signed-in user may open /admin (used to show the menu link). */
export async function GET(request: Request) {
  return json({ admin: !!(await getAdmin(request)) });
}
