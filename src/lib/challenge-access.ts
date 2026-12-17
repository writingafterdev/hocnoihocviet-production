import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getUser } from '@/lib/auth';

/**
 * Who may use Thử thách for now: the admin (to try it) and people who bought the macro document (their email is in the `buyer` table),
 * who get the shorter "Dùng thử cùng mình" instead. `trial` is the kind of run the account gets: a buyer's, so an admin with the MACRO look on
 * sees the buyer's run and an admin without it the challenge. Everyone else is null (the routes answer 404).
 */
export async function challengeWho(request: Request) {
  const user = await getUser(request);
  if (!user || !user.email) return null;
  const { env } = await getCloudflareContext({ async: true });
  const email = user.email.toLowerCase();
  const admin = (env.ADMIN_EMAILS || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean).includes(email);
  const buyer = !!(await env.DB.prepare('select 1 x from buyer where email = ?').bind(email).first().catch(() => null));
  return admin || buyer ? { user, admin, trial: buyer } : null;
}
