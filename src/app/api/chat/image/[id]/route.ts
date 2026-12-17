import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getAdmin } from '@/lib/admin';
import { getUser } from '@/lib/auth';

/**
 * A picture sent in Trò chiện. Signed-in people only. One in the group opens for anyone signed in; one in a private
 * message only for that student and the admin; one in the admins' room only for the admins (and whoever sent it); one not sent yet only for whoever uploaded it.
 */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getUser(request);
  if (!user) return new Response('unauthorized', { status: 401 });
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response('not found', { status: 404 });
  const { env } = await getCloudflareContext({ async: true });
  const img = await env.DB.prepare('select userId, mime, data from chat_image where id = ?').bind(id).first<{ userId: string; mime: string; data: string }>();
  if (!img) return new Response('not found', { status: 404 });
  const msg = await env.DB.prepare('select channel, threadId from chat_message where deletedAt is null and instr(images, ?) > 0 limit 1').bind(id).first<{ channel: string; threadId: string | null }>();
  const allowed = msg
    ? msg.channel === 'group' || msg.threadId === user.id || img.userId === user.id || !!(await getAdmin(request))
    : img.userId === user.id;
  if (!allowed) return new Response('not found', { status: 404 });
  const bin = Uint8Array.from(atob(img.data), (c) => c.charCodeAt(0));
  return new Response(bin, { headers: { 'Content-Type': img.mime, 'Cache-Control': 'private, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } });
}
