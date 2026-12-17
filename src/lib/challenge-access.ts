import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getUser } from '@/lib/auth';

/**
 * Who may use Thử thách: every signed-in account. People who bought the macro document (their email is in the `buyer` table) get the shorter
 * "Dùng thử cùng mình" instead (`trial`), so an admin with the MACRO look on sees the buyer's run and an admin without it the challenge.
 * Someone signed out is null (the routes answer 404). Whether new people can join is the admin's switch (`challengeOpen`).
 */
export async function challengeWho(request: Request) {
  const user = await getUser(request);
  if (!user || !user.email) return null;
  const { env } = await getCloudflareContext({ async: true });
  const email = user.email.toLowerCase();
  const admin = (env.ADMIN_EMAILS || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean).includes(email);
  const buyer = !!(await env.DB.prepare('select 1 x from buyer where email = ?').bind(email).first().catch(() => null));
  return { user, admin, trial: buyer };
}
