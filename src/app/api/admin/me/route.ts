import { getAdmin } from '@/lib/admin';
import { waitingThreads } from '@/lib/db/challenge-admin';
import { json } from '@/lib/http';

/** { admin: boolean, waiting }: whether the signed-in user may open /admin (used to show the menu link), and for an admin how many Threads links wait for review. */
export async function GET(request: Request) {
  const admin = !!(await getAdmin(request));
  return json({ admin, waiting: admin ? await waitingThreads().catch(() => 0) : 0 });
}
