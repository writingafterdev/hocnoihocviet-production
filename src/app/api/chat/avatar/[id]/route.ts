import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getUser } from '@/lib/auth';

/** The picture of a chat author: the photo they uploaded (stored as a data URL), else their Google photo. Only for signed-in students. */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await getUser(request))) return new Response(null, { status: 401 });
  const { id } = await ctx.params;
  const { env } = await getCloudflareContext({ async: true });
  const r = await env.DB.prepare('select u.image, l.avatar, l.cloud from "user" u left join profile_look l on l.userId = u.id where u.id = ?').bind(id).first<{ image: string | null; avatar: string | null; cloud: string | null }>();
  if (!r) return new Response(null, { status: 404 });
  const m = r.avatar && /^data:(image\/[a-z+.-]+);base64,(.*)$/i.exec(r.avatar);
  if (m) {
    const bytes = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
    return new Response(bytes, { headers: { 'Content-Type': m[1], 'Cache-Control': 'private, max-age=300' } });
  }
  if (!r.cloud && r.image && /^https:\/\//.test(r.image)) return Response.redirect(r.image, 302);
  return new Response(null, { status: 404 });
}
