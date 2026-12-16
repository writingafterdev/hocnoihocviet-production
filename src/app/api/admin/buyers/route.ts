import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getAdmin, notFound } from '@/lib/admin';
import { fail, json, readJson } from '@/lib/http';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PAGE = 50;

type Row = { email: string; addedAt: number; joined: string | null };

/** One page of the buyers' list (?q=&offset=), with the totals: how many are on it and how many have signed in. */
async function page(db: D1Database, q: string, offset: number) {
  const like = '%' + q.replace(/[\\%_]/g, (c) => '\\' + c) + '%';
  const [tot, joined, rows, match] = await Promise.all([
    db.prepare('select count(*) n from buyer').first<{ n: number }>(),
    db.prepare('select count(*) n from buyer b join "user" u on lower(u.email) = b.email').first<{ n: number }>(),
    db.prepare(`select b.email, b.addedAt, u.createdAt as joined from buyer b left join "user" u on lower(u.email) = b.email
      where b.email like ?1 escape '\\' order by b.addedAt desc, b.email limit ?2 offset ?3`).bind(like, PAGE, offset).all<Row>(),
    db.prepare("select count(*) n from buyer where email like ?1 escape '\\'").bind(like).first<{ n: number }>(),
  ]);
  return { total: tot?.n || 0, joined: joined?.n || 0, match: match?.n || 0, offset, pageSize: PAGE, items: rows.results };
}

/** The people who bought the macro document, newest first, with whether each has signed in yet. Emails stay as the owner entered them. */
export async function GET(request: Request) {
  if (!(await getAdmin(request))) return notFound();
  const { env } = await getCloudflareContext({ async: true });
  const sp = new URL(request.url).searchParams;
  return json(await page(env.DB, (sp.get('q') || '').trim().toLowerCase().slice(0, 80), Math.max(0, Number(sp.get('offset')) || 0)));
}

/** Adds emails (one or several, split by commas, spaces or new lines; a pasted CSV works too). Up to 5000 at a time. */
export async function POST(request: Request) {
  const r = await readJson<{ emails?: string }>(request, { admin: true, maxBytes: 400_000 });
  if (r instanceof Response) return r;
  const all = [...new Set(String(r.body.emails || '').split(/[\s,;"']+/).map((e) => e.trim().toLowerCase()).filter(Boolean))];
  const good = all.filter((e) => EMAIL.test(e));
  if (!good.length || good.length > 5000) return fail('invalid', 400);
  const { env } = await getCloudflareContext({ async: true });
  const now = Date.now();
  for (let i = 0; i < good.length; i += 50) {
    await env.DB.batch(good.slice(i, i + 50).map((e) => env.DB.prepare('insert or ignore into buyer (email, addedAt) values (?, ?)').bind(e, now)));
  }
  return json({ ...(await page(env.DB, '', 0)), added: good.length, skipped: all.length - good.length });
}

/** Takes one email off the list. Their account stays, they just go back to the usual limits. */
export async function DELETE(request: Request) {
  const r = await readJson<{ email?: string }>(request, { admin: true, maxBytes: 2_000 });
  if (r instanceof Response) return r;
  const { env } = await getCloudflareContext({ async: true });
  await env.DB.prepare('delete from buyer where email = ?').bind(String(r.body.email || '').toLowerCase()).run();
  return json(await page(env.DB, '', 0));
}
