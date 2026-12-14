import { getAdmin, notFound } from '@/lib/admin';
import { reviewThreads } from '@/lib/db/challenge';
import { challengeOverview } from '@/lib/db/challenge-admin';
import { fail, json, readJson } from '@/lib/http';

/** Thử thách for the admin: totals, daily sign-ups and AI use, cost, every participant with their Threads link. */
export async function GET(request: Request) {
  if (!(await getAdmin(request))) return notFound();
  return json(await challengeOverview());
}

/** { userId, status: 'ok' | 'bad' | 'wait', reason? }: approve, turn down or put back a student's Threads link. */
export async function POST(request: Request) {
  const r = await readJson<{ userId?: unknown; status?: unknown; reason?: unknown }>(request, { admin: true });
  if (r instanceof Response) return r;
  const userId = typeof r.body.userId === 'string' ? r.body.userId : '', status = r.body.status;
  if (!userId || (status !== 'ok' && status !== 'bad' && status !== 'wait')) return fail('invalid', 400);
  if (!(await reviewThreads(userId, status, typeof r.body.reason === 'string' ? r.body.reason : ''))) return fail('no_link', 404);
  return json({ ok: true });
}
