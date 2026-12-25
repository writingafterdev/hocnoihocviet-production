import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getAdmin } from '@/lib/admin';
import { getUser } from '@/lib/auth';
import { fail, json } from '@/lib/http';

type Row = { at: number; text: string; name: string | null };

/**
 * The newest message from someone else in the group and in private: a student's own thread with the admin, or, for an admin, every student's thread
 * and the admins' room. { me, admin } say who is asking; { group, dm } are their times (0 = none), for the menu's dot; `newest` carries who wrote and what, for the line under the header.
 */
export async function GET(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  const admin = !!(await getAdmin(request));
  const { env } = await getCloudflareContext({ async: true });
  const newest = (where: string) => env.DB.prepare(
    `select m.at as at, substr(m.body, 1, 120) as text, u.name as name from chat_message m left join "user" u on u.id = m.userId
     where ${where} and m.userId != ?1 and m.deletedAt is null order by m.at desc limit 1`,
  ).bind(user.id).first<Row>().catch(() => null);
  const [group, dm] = await Promise.all([
    newest(`m.channel = 'group'`),
    newest(admin ? `m.channel in ('dm', 'staff')` : `m.channel = 'dm' and m.threadId = ?1`),
  ]);
  return json({ me: user.id, admin, group: group?.at ?? 0, dm: dm?.at ?? 0, newest: { group, dm } });
}
