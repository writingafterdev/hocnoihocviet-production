import { getUser } from '@/lib/auth';
import { addPracticed, getProgress, KNOWN_PHRASES, listCustom } from '@/lib/db/vocab';
import { json } from '@/lib/http';


/** How many practice paragraphs used each phrase. */
export async function GET(request: Request) {
  const user = await getUser(request);
  if (!user) return json({ error: 'unauthorized' }, 401);
  return json(await getProgress(user.id));
}

/** { practiced: [phrase, …] }. Only phrases of the vocab sets and the student's own saved phrases are counted. */
export async function POST(request: Request) {
  const user = await getUser(request);
  if (!user) return json({ error: 'unauthorized' }, 401);
  let body: { practiced?: unknown };
  try { body = await request.json(); } catch { return json({ error: 'invalid' }, 400); }
  if (Array.isArray(body.practiced)) {
    const own = new Set((await listCustom(user.id)).map((c) => c.en));
    const phrases = [...new Set(body.practiced.filter((p): p is string => typeof p === 'string' && (KNOWN_PHRASES.has(p) || own.has(p))))].slice(0, 12);
    if (phrases.length) await addPracticed(user.id, phrases);
    return json({ ok: true });
  }
  return json({ error: 'invalid' }, 400);
}
