import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getUser } from '@/lib/auth';
import { fail, json } from '@/lib/http';

/** { group, dm }: the time of the newest message from someone else in the group and in the student's private thread (0 = none). The menu uses it to show a dot for new messages. */
export async function GET(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  const { env } = await getCloudflareContext({ async: true });
  const r = await env.DB.prepare(
    `select
       (select max(at) from chat_message where channel = 'group' and userId != ?1 and deletedAt is null) as "group",
       (select max(at) from chat_message where channel = 'dm' and threadId = ?1 and userId != ?1 and deletedAt is null) as dm`,
  ).bind(user.id).first<{ group: number | null; dm: number | null }>().catch(() => null);
  return json({ group: r?.group ?? 0, dm: r?.dm ?? 0 });
}
