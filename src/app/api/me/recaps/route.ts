import { plainWords } from '@/core/essay/plain-words';
import { getUser } from '@/lib/auth';
import { deleteRecap, listRecaps, saveRecap } from '@/lib/db/recaps';
import { fail, json } from '@/lib/http';

const clean = (x: unknown, max: number) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim() : '').slice(0, max);

/** The student's saved "Những thứ cần nhớ", newest first. */
export async function GET(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  // Ones saved before 22/12/2026 are full of figures of speech: said plainly when read, the saved text stays as it is.
  const items = await listRecaps(user.id);
  return json({ items: items.map((r) => ({ ...r, things: r.things.map((t) => ({ ...t, title: plainWords(t.title), note: plainWords(t.note) })) })) });
}

/** { id, promptId, prompt, things } → saved (or refreshed). 409 "full" when the student has too many. */
export async function POST(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  let body: { id?: unknown; promptId?: unknown; prompt?: unknown; things?: unknown };
  try { body = await request.json(); } catch { return fail('invalid', 400); }
  const id = clean(body.id, 160), promptId = clean(body.promptId, 80);
  const things = (Array.isArray(body.things) ? body.things : []).slice(0, 8).map((t: Record<string, unknown>) => ({
    crit: ['tr', 'cc', 'lr', 'gra'].includes(String(t?.crit)) ? String(t.crit) : 'lr', title: clean(t?.title, 90), note: clean(t?.note, 400), bad: clean(t?.bad, 200), good: clean(t?.good, 200),
  })).filter((t) => t.title && t.note);
  if (!id || !promptId || !things.length) return fail('invalid', 400);
  if (!(await saveRecap(user.id, { id, promptId, prompt: clean(body.prompt, 300), things }))) return fail('full', 409);
  return json({ ok: true });
}

/** { id } → removed. */
export async function DELETE(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  let body: { id?: unknown };
  try { body = await request.json(); } catch { return fail('invalid', 400); }
  const id = clean(body.id, 160);
  if (!id) return fail('invalid', 400);
  await deleteRecap(user.id, id);
  return json({ ok: true });
}
