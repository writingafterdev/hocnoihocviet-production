import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getAdmin } from '@/lib/admin';
import { getUser } from '@/lib/auth';
import { fail, json } from '@/lib/http';
import { chatUrl } from '@/lib/chat/push';
import { chatSecret, signTicket } from '@/lib/chat/ticket';

/** ?room=group|dm|admin|staff: a signed pass to open that room on the chat worker. A student gets group and their own dm; admin and staff only for admins. 503 = no live connection, the page refreshes by itself instead. */
export async function GET(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  const want = new URL(request.url).searchParams.get('room');
  let room: string;
  if (want === 'group') room = 'group';
  else if (want === 'dm') room = 'dm-' + user.id;
  else if (want === 'admin' && (await getAdmin(request))) room = 'admin';
  else if (want === 'staff' && (await getAdmin(request))) room = 'staff';
  else return fail('forbidden', 403);
  const { env } = await getCloudflareContext({ async: true });
  const secret = chatSecret(env);
  if (!secret) return fail('off', 503);
  return json({ url: `${chatUrl(env)}/room/${room}`, ticket: await signTicket(secret, room) });
}
