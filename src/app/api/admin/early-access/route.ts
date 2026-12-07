import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getAdmin, notFound } from '@/lib/admin';
import { fail, json, readJson } from '@/lib/http';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function list(db: D1Database) {
  const { results } = await db.prepare(`
    select e.email, e.addedAt, u.createdAt as joined
    from early_access e left join "user" u on lower(u.email) = e.email
    order by e.addedAt desc`).all<{ email: string; addedAt: number; joined: string | null }>();
  return results;
}

/** Emails let in before launch, newest first, with whether each has signed in yet. */
export async function GET(request: Request) {
  if (!(await getAdmin(request))) return notFound();
  const { env } = await getCloudflareContext({ async: true });
  return json({ items: await list(env.DB) });
}

/** Adds emails (one or several, split by commas, spaces or new lines). */
export async function POST(request: Request) {
  const r = await readJson<{ emails?: string }>(request, { admin: true, maxBytes: 20_000 });
  if (r instanceof Response) return r;
  const emails = [...new Set(String(r.body.emails || '').split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean))];
  const bad = emails.filter((e) => !EMAIL.test(e));
  if (!emails.length || bad.length) return fail('invalid', 400);
  const { env } = await getCloudflareContext({ async: true });
  const now = Date.now();
  await env.DB.batch(emails.map((e) => env.DB.prepare('insert or ignore into early_access (email, addedAt) values (?, ?)').bind(e, now)));
  return json({ items: await list(env.DB) });
}

/** Takes one email off the list. An account it already made stays. */
export async function DELETE(request: Request) {
  const r = await readJson<{ email?: string }>(request, { admin: true, maxBytes: 2_000 });
  if (r instanceof Response) return r;
  const { env } = await getCloudflareContext({ async: true });
  await env.DB.prepare('delete from early_access where email = ?').bind(String(r.body.email || '').toLowerCase()).run();
  return json({ items: await list(env.DB) });
}
