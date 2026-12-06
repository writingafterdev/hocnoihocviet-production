import { getUser } from '@/lib/auth';
import { recordConsent } from '@/lib/db/account';
import { fail, json } from '@/lib/http';
import { POLICY_VERSION } from '@/content/legal';

/** Records that the signed-in student agreed to the Terms and Privacy Policy (the version in force now). */
export async function POST(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  await recordConsent(user.id, POLICY_VERSION);
  return json({ ok: true });
}
