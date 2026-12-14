import { getAdmin, notFound } from '@/lib/admin';
import { deckAttempts, doneBoxes, getRun, openGift, skipStep, markCopyDone, paragraphChain, saveParagraph, startRun, submitThreads } from '@/lib/db/challenge';
import { challengeProgress } from '@/features/challenge/progress';
import { deviceId, ipKey } from '@/lib/ai/quota';
import { fail, json, readJson } from '@/lib/http';
import { challengeOpen } from '@/lib/db/settings';

/** Thử thách is open only to admins for now: everyone else gets 404, like the page. */
async function state(userId: string, run: Awaited<ReturnType<typeof getRun>>, name = '') {
  return json({ name, open: await challengeOpen(), run, done: run ? await doneBoxes(userId, run) : [], para: run ? await paragraphChain(userId, run) : null, recap: run && run.paraDoneAt ? await deckAttempts(userId, run) : [] });
}

/** The admin's run (null before they join) and which of its boxes they finished. */
export async function GET(request: Request) {
  const user = await getAdmin(request);
  if (!user) return notFound();
  return state(user.id, await getRun(user.id), user.name);
}

/** Joins the challenge: deals the 8 boxes and the sample once, then returns the run. */
export async function POST(request: Request) {
  const user = await getAdmin(request);
  if (!user) return notFound();
  return state(user.id, await startRun(user.id), user.name);
}

/** { copyDone: true } | { paragraph, done? } | { threadsUrl }: the student's progress that no other table records. */
export async function PATCH(request: Request) {
  const r = await readJson<{ copyDone?: unknown; paragraph?: unknown; done?: unknown; threadsUrl?: unknown; gift?: unknown; skip?: unknown; skipTo?: unknown }>(request, { admin: true });
  if (r instanceof Response) return r;
  const run = await getRun(r.user.id);
  if (!run) return fail('no_run', 409);
  if (r.body.copyDone === true) await markCopyDone(r.user.id);
  if (typeof r.body.paragraph === 'string') await saveParagraph(r.user.id, r.body.paragraph.slice(0, 6000), r.body.done === true && r.body.paragraph.trim().length > 0);
  if (typeof r.body.threadsUrl === 'string') {
    const url = r.body.threadsUrl.trim().slice(0, 300);
    if (!/^https:\/\/(www\.)?threads\.(net|com)\/\S+$/i.test(url)) return fail('invalid_link', 400);
    const sent = await submitThreads(r.user.id, url);
    if (sent === 'used') return fail('link_used', 409);
    if (sent !== 'ok') return fail('not_ready', 409);
  }
  if (typeof r.body.skipTo === 'number') {
    // Admin: pass every step before the one asked for (at most one pass per step, so it always ends).
    for (let i = 0; i < 14; i++) {
      const cur = await getRun(r.user.id);
      if (!cur) break;
      const P = challengeProgress(cur, new Set(await doneBoxes(r.user.id, cur)));
      if (P.step >= r.body.skipTo || !(await skipStep(r.user.id))) break;
    }
  }
  if (r.body.gift === 'open') {
    const got = await openGift(r.user.id, { device: await deviceId(), ip: await ipKey() });
    if (got === 'shared') return fail('shared', 409);
    if (!got) return fail('not_ready', 409);
  }
  return state(r.user.id, await getRun(r.user.id), r.user.name);
}
