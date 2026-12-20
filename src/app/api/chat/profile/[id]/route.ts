import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getUser } from '@/lib/auth';
import { authorsOf } from '@/lib/db/chat';

/**
 * What anyone signed in may see of another student: name, @username, badges, picture, cover and the month they joined.
 * Never the email, essays, bands or anything they wrote or did in the app.
 */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await getUser(request))) return Response.json({ error: 'signed_out' }, { status: 401 });
  const { id } = await ctx.params;
  const author = (await authorsOf([id]))[id];
  if (!author) return Response.json({ error: 'not_found' }, { status: 404 });
  const { env } = await getCloudflareContext({ async: true });
  const r = await env.DB.prepare('select u.createdAt as since, (l.cover is not null) as cover from "user" u left join profile_look l on l.userId = u.id where u.id = ?').bind(id).first<{ since: number | string | null; cover: number | null }>();
  const t = typeof r?.since === 'string' ? Date.parse(r.since) : Number(r?.since);
  return Response.json({ ...author, cover: !!r?.cover, since: Number.isFinite(t) && t > 0 ? t : null }, { headers: { 'Cache-Control': 'private, max-age=60' } });
}
