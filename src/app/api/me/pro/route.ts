import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getAuth } from '@/lib/auth';
import { grantSample, proOf, pruneSessions } from '@/lib/db/pro';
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

/** The free sample: one click gives Pro with no end, until payments go live. Signs out all but one phone and one computer. */
export async function POST(request: Request) {
  const s = await who(request);
  if (!s) return fail('unauthorized', 401);
  const { env } = await getCloudflareContext({ async: true });
  await grantSample(env.DB, s.user.id);
  await pruneSessions(env.DB, s.user.id, s.session.id).catch(() => 0);
  return json({ pro: true, until: null });
}
