import { getAdmin, notFound } from '@/lib/admin';
import { studentEssay, studentWork } from '@/lib/db/submissions';
import { fail, json } from '@/lib/http';

/** Quản trị → Học viên: ?user=<id> → everything that student has written; with &essay=<id> → that essay with every version kept. Read only. */
export async function GET(request: Request) {
  if (!(await getAdmin(request))) return notFound();
  const sp = new URL(request.url).searchParams, user = sp.get('user'), essay = sp.get('essay');
  if (!user) return fail('invalid', 400);
  const out = essay ? await studentEssay(user, essay) : await studentWork(user);
  return out ? json(out) : fail('missing', 404);
}
