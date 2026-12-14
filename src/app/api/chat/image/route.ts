import { getCloudflareContext } from '@opennextjs/cloudflare';
import { fail, json, readJson } from '@/lib/http';

const MAX_DATA = 450_000; // base64 characters of a picture the browser already shrank (about 330 KB)
const DATA_URL = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;

/** { dataUrl }: stores one picture for Trò chiện and answers { id }. It shows only once a message that lists the id is sent. */
export async function POST(request: Request) {
  const r = await readJson<{ dataUrl?: string }>(request, { maxBytes: MAX_DATA + 1024 });
  if (r instanceof Response) return r;
  const m = typeof r.body.dataUrl === 'string' ? DATA_URL.exec(r.body.dataUrl) : null;
  if (!m || m[2].length > MAX_DATA) return fail('invalid', 400);
  const { env } = await getCloudflareContext({ async: true });
  // A few pictures at a time: ten in ten minutes per person.
  const recent = await env.DB.prepare('select count(*) as n from chat_image where userId = ? and at > ?').bind(r.user.id, Date.now() - 600_000).first<{ n: number }>();
  if ((recent?.n || 0) >= 10) return fail('rate', 429);
  const id = crypto.randomUUID();
  await env.DB.prepare('insert into chat_image (id, userId, mime, data, at) values (?, ?, ?, ?, ?)').bind(id, r.user.id, m[1], m[2], Date.now()).run();
  return json({ id });
}
