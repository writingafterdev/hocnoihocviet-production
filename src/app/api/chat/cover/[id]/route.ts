import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getUser } from '@/lib/auth';

/** The cover picture someone set on their profile (stored as a data URL). Only for signed-in students; no cover = 404 (the page shows the soft gradient). */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await getUser(request))) return new Response(null, { status: 401 });
  const { id } = await ctx.params;
  const { env } = await getCloudflareContext({ async: true });
  const r = await env.DB.prepare('select cover from profile_look where userId = ?').bind(id).first<{ cover: string | null }>();
  const m = r?.cover && /^data:(image\/[a-z+.-]+);base64,(.*)$/i.exec(r.cover);
  if (!m) return new Response(null, { status: 404 });
  const bytes = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
  return new Response(bytes, { headers: { 'Content-Type': m[1], 'Cache-Control': 'private, max-age=300' } });
}
