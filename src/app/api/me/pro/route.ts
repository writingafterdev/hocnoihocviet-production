import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getAuth } from '@/lib/auth';
import { getAdmin } from '@/lib/admin';
import { grantSample, proOf, pruneSessions, revokePro } from '@/lib/db/pro';
import { fail, json } from '@/lib/http';

async function who(request: Request) {
  const auth = await getAuth(request);
  return auth.api.getSession({ headers: request.headers });
}

/** Whether the signed-in account is Pro. */
export async function GET(request: Request) {
  const s = await who(request);
  if (!s) return json({ pro: false });
  const { env } = await getCloudflareContext({ async: true });
  const p = await proOf(env.DB, s.user.id);
  return json({ pro: !!p, until: p?.until ?? null });
}

/** Admin only: puts the signed-in admin's own account back on the free plan, to check what everyone else sees. */
export async function DELETE(request: Request) {
  const admin = await getAdmin(request);
  if (!admin) return fail('forbidden', 403);
  const s = await who(request);
  if (!s) return fail('unauthorized', 401);
  const { env } = await getCloudflareContext({ async: true });
  await revokePro(env.DB, s.user.id);
  return json({ pro: false });
}

/** Admin only: gives the signed-in admin Pro with no end, to try it. Signs out all but one phone and one computer. */
export async function POST(request: Request) {
  // Payments are real now (/api/pro/checkout): the free sample stays for admins, to try Pro without paying.
  if (!(await getAdmin(request))) return fail('forbidden', 403);
  const s = await who(request);
  if (!s) return fail('unauthorized', 401);
  const { env } = await getCloudflareContext({ async: true });
  await grantSample(env.DB, s.user.id);
  await pruneSessions(env.DB, s.user.id, s.session.id).catch(() => 0);
  return json({ pro: true, until: null });
}
