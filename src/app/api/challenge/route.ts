import { notFound } from '@/lib/admin';
import { challengeWho } from '@/lib/pro/challenge-access';
import { deckAttempts, doneBoxes, dropRun, getRun, markFeedbackDone, saveTrialFeedback, openGift, skipStep, markCopyDone, paragraphChain, saveParagraph, startRun, submitThreads } from '@/lib/db/challenge';
import { challengeProgress, feedbackEnough, giftReady, trialProgress } from '@/core/challenge/progress';
import { deviceId, ipKey } from '@/lib/ai/quota';
import { fail, json, readJson } from '@/lib/http';
import { challengeOpen } from '@/lib/db/settings';

/** While Thử thách is closed nobody sees their run, except someone whose gift is earned and not used yet (for the gift page). */
const whileClosed = (run: Awaited<ReturnType<typeof getRun>>) => (run && giftReady(run) && !run.giftActivatedAt ? run : null);

/** Thử thách is open to every signed-in account (people who bought the macro document get their own shorter run); someone signed out gets 404. */
async function state(userId: string, kept: Awaited<ReturnType<typeof getRun>>, name = '', admin = false, trial = false) {
  const open = await challengeOpen(), run = open ? kept : whileClosed(kept);
  return json({ name, admin, trial, open, run, done: run ? await doneBoxes(userId, run) : [], para: run ? await paragraphChain(userId, run) : null, recap: run && run.paraDoneAt && !run.trial ? await deckAttempts(userId, run) : null });
}

/** The run of this account as the kind it should have now (an admin who switched the MACRO look sees the other kind as "not joined yet"). */
async function runFor(userId: string, trial: boolean) {
  const run = await getRun(userId);
  return run && run.trial === trial ? run : null;
}

/** The account's run (null before they join) and which of its boxes they finished. */
export async function GET(request: Request) {
  const who = await challengeWho(request);
  if (!who) return notFound();
  return state(who.user.id, await runFor(who.user.id, who.trial), who.user.name, who.admin, who.trial);
}

/** Joins: deals the boxes and the sample once (8 for the challenge, 3 for a buyer's "Dùng thử cùng mình"), then returns the run. */
export async function POST(request: Request) {
  const who = await challengeWho(request);
  if (!who) return notFound();
  if (!(await challengeOpen())) return fail('closed', 409);
  const had = await getRun(who.user.id);
  // Only an admin can hold the other kind of run (to try both); theirs is replaced.
  if (had && had.trial !== who.trial && who.admin) await dropRun(who.user.id);
  return state(who.user.id, await startRun(who.user.id, who.trial), who.user.name, who.admin, who.trial);
}

/** { copyDone: true } | { paragraph, done? } | { threadsUrl }: the student's progress that no other table records. */
export async function PATCH(request: Request) {
  const r = await readJson<{ copyDone?: unknown; paragraph?: unknown; done?: unknown; threadsUrl?: unknown; gift?: unknown; skip?: unknown; skipTo?: unknown; feedbackDone?: unknown; feedback?: unknown }>(request);
  if (r instanceof Response) return r;
  const who = await challengeWho(request);
  if (!who) return notFound();
  const run = await runFor(r.user.id, who.trial);
  if (!run) return fail('no_run', 409);
  // Closed: opening a gift already earned is the one thing left (openGift checks it is earned).
  if ((r.body.gift !== 'open' || Object.keys(r.body).length > 1) && !(await challengeOpen())) return fail('closed', 409);
  if (r.body.feedback && typeof r.body.feedback === 'object') {
    // The buyer's answers to the feedback step: a rating of 1 to 5 and three short texts.
    const f = r.body.feedback as Record<string, unknown>;
    const text = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 1500) : '');
    const rating = typeof f.rating === 'number' ? Math.round(f.rating) : 0;
    if (!run.trial || rating < 1 || rating > 5) return fail('invalid', 400);
    if (!feedbackEnough([text(f.good), text(f.stuck), text(f.want)])) return fail('too_short', 422);
    if (!(await saveTrialFeedback(r.user.id, { rating, good: text(f.good), stuck: text(f.stuck), want: text(f.want) }))) return fail('too_early', 409);
  }
  if (r.body.feedbackDone === true && who.admin) { await markFeedbackDone(r.user.id); }
  if (r.body.copyDone === true) await markCopyDone(r.user.id);
  if (typeof r.body.paragraph === 'string') await saveParagraph(r.user.id, r.body.paragraph.slice(0, 6000), r.body.done === true && r.body.paragraph.trim().length > 0);
  if (typeof r.body.threadsUrl === 'string' && !run.trial) {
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
      if (!cur || !who.admin) break;
      const done = new Set(await doneBoxes(r.user.id, cur));
      const step = cur.trial ? trialProgress(cur, done).step : challengeProgress(cur, done).step;
      if (step >= r.body.skipTo || !(await skipStep(r.user.id))) break;
    }
  }
  if (r.body.gift === 'open') {
    const got = await openGift(r.user.id, { device: await deviceId(), ip: await ipKey() });
    if (got === 'shared') return fail('shared', 409);
    if (!got) return fail('not_ready', 409);
  }
  return state(r.user.id, await runFor(r.user.id, who.trial), r.user.name, who.admin, who.trial);
}
