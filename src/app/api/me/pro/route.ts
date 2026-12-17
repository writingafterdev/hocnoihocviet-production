import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getAuth } from '@/lib/auth';
import { getAdmin } from '@/lib/admin';
import { grantSample, proOf, pruneSessions, revokePro, isPaidPro } from '@/lib/pro/orders';
import { fail, json } from '@/lib/http';

async function who(request: Request) {
  const auth = await getAuth(request);
  return auth.api.getSession({ headers: request.headers });
}

/** Whether the signed-in account is Pro. */
export async function GET(request: Request) {
  const s = await who(request);
  if (!s) return json({ pro: false, paid: false, buyer: false });
  const { env } = await getCloudflareContext({ async: true });
  const p = await proOf(env.DB, s.user.id);
  const buyer = !!(await env.DB.prepare('select 1 x from buyer where email = ?').bind(s.user.email.toLowerCase()).first().catch(() => null));
  return json({ pro: !!p, paid: isPaidPro(p), until: p?.until ?? null, buyer });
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

/** Admin only: puts the signed-in admin's own email on the buyer list or takes it off, to see the MACRO look (ring, tick, label). */
export async function PUT(request: Request) {
  if (!(await getAdmin(request))) return fail('forbidden', 403);
  const s = await who(request);
  if (!s) return fail('unauthorized', 401);
  const body = (await request.json().catch(() => ({}))) as { buyer?: unknown };
  const on = body.buyer === true;
  const { env } = await getCloudflareContext({ async: true });
  const email = s.user.email.toLowerCase();
  if (on) await env.DB.prepare('insert or ignore into buyer (email, addedAt) values (?, ?)').bind(email, Date.now()).run();
  else await env.DB.prepare('delete from buyer where email = ?').bind(email).run();
  return json({ buyer: on });
}
