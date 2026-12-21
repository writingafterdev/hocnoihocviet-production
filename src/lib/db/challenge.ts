/** Thử thách (challenge_run): one run per student; a box is done when the student has a drill_attempt for it since the run began. */
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { DECK, dealDeck, dealTrial, pickSample, TRIAL_BOX } from '@/core/challenge/deal';
import { challengeProgress, GIFT_DEADLINE, giftReady, trialProgress, TRIAL_GIFT_DAYS } from '@/core/challenge/progress';
import { plainSentence } from '@/content/statements';
import { findDrillStatement } from '@/content/drill';
import { IP_SHARE } from '@/lib/ai/quota';
import { addDrillAttempt } from '@/lib/db/drill';

const db = async () => (await getCloudflareContext({ async: true })).env.DB;

export interface ChallengeRun {
  startedAt: number; deck: string[]; sampleId: string;
  copyDoneAt: number | null; paragraph: string | null; paraDoneAt: number | null;
  threadsUrl: string | null; threadsStatus: 'wait' | 'ok' | 'bad' | null; threadsAt: number | null; reviewedAt: number | null;
  passed: string[]; paraReviewed: string | null; threadsReason: string | null;
  giftDays: number | null; giftOpenedAt: number | null; giftActivatedAt: number | null;
  trial: boolean; feedbackDoneAt: number | null;
}
type Row = Omit<ChallengeRun, 'deck' | 'passed' | 'trial'> & { deck: string; passed: string; trial: number };
const COLS = '"startedAt", "deck", "sampleId", "copyDoneAt", "paragraph", "paraDoneAt", "threadsUrl", "threadsStatus", "threadsAt", "reviewedAt", "passed", "paraReviewed", "threadsReason", "giftDays", "giftOpenedAt", "giftActivatedAt", "trial", "feedbackDoneAt"';
const parseDeck = (s: string): string[] => { try { const d = JSON.parse(s); return Array.isArray(d) ? d.filter((x) => typeof x === 'string') : []; } catch { return []; } };

export async function getRun(userId: string): Promise<ChallengeRun | null> {
  const r = await (await db()).prepare(`select ${COLS} from "challenge_run" where "userId" = ?`).bind(userId).first<Row>();
  return r ? fixedBoxes({ ...r, deck: parseDeck(r.deck), passed: parseDeck(r.passed), trial: !!r.trial }) : null;
}

/**
 * Runs made before the boxes were fixed (20/12/2026) hold a random deck in the table. Everyone gets the fixed boxes: the stored deck is
 * swapped on read (nothing in the table changes), and a box done at a position counts for the box at the same position, so nobody goes backwards.
 */
function fixedBoxes(run: ChallengeRun): ChallengeRun {
  const fixed = run.trial ? [TRIAL_BOX] : [...DECK];
  if (run.deck.length === fixed.length && run.deck.every((id, i) => id === fixed[i])) return run;
  const swap = new Map<string, string>();
  run.deck.forEach((id, i) => { const to = run.trial ? TRIAL_BOX : fixed[i]; if (to) swap.set(id, to); });
  const passed = [...new Set(run.passed.map((id) => swap.get(id) ?? id).filter((id) => fixed.includes(id)))];
  return { ...run, deck: fixed, passed };
}

/** The boxes of the run the AI check passed (set on the server when a Kiểm tra comes back clean, never by the browser). */
export async function doneBoxes(_userId: string, run: ChallengeRun): Promise<string[]> {
  const got = new Set(run.passed);
  return run.deck.filter((id) => got.has(id));
}

/**
 * Joins: deals 8 boxes and a sample essay, or for someone who bought the macro document ("Dùng thử cùng mình", `trial`) 3 boxes and a sample
 * (once: a second call returns the run as it is).
 */
export async function startRun(userId: string, trial = false): Promise<ChallengeRun> {
  const had = await getRun(userId);
  if (had) return had;
  const past = (await (await db()).prepare('select distinct "statementId" from "drill_attempt" where "userId" = ?').bind(userId).all<{ statementId: string }>()).results;
  const avoid = new Set(past.map((r) => r.statementId));
  const deck = trial ? dealTrial(Math.random, avoid) : dealDeck(Math.random, avoid);
  const sampleId = pickSample(Math.random, deck);
  const now = Date.now();
  await (await db()).prepare('insert or ignore into "challenge_run" ("userId", "startedAt", "deck", "sampleId", "trial") values (?, ?, ?, ?, ?)').bind(userId, now, JSON.stringify(deck), sampleId, trial ? 1 : 0).run();
  return (await getRun(userId))!;
}

/** Admin only, to try both runs with one account: drops the run so the next join deals the other kind. */
export async function dropRun(userId: string) {
  await (await db()).prepare('delete from "challenge_run" where "userId" = ?').bind(userId).run();
}

export interface TrialFeedback { rating: number; good: string; stuck: string; want: string }

/** Saves what the buyer wrote (a rating of 1 to 5 and three short answers) and counts the step as done. */
export async function saveTrialFeedback(userId: string, f: TrialFeedback): Promise<boolean> {
  const run = await getRun(userId);
  if (!run || !run.trial || !run.paraDoneAt) return false;
  const d = await db();
  await d.prepare('insert or replace into "trial_feedback" ("userId", "rating", "good", "stuck", "want", "createdAt") values (?, ?, ?, ?, ?, ?)').bind(userId, f.rating, f.good, f.stuck, f.want, Date.now()).run();
  await markFeedbackDone(userId);
  return true;
}

/** The buyer said they sent the feedback form (once, only after the paragraph step). */
export async function markFeedbackDone(userId: string): Promise<boolean> {
  const r = await (await db()).prepare('update "challenge_run" set "feedbackDoneAt" = ? where "userId" = ? and "trial" = 1 and "paraDoneAt" is not null and "feedbackDoneAt" is null').bind(Date.now(), userId).run();
  return (r.meta?.changes || 0) > 0;
}

/** Chép sample finished (once). */
export async function markCopyDone(userId: string) {
  await (await db()).prepare('update "challenge_run" set "copyDoneAt" = ? where "userId" = ? and "copyDoneAt" is null').bind(Date.now(), userId).run();
}

/** The paragraph written in step 4, saved as the student types (draft). `done` closes the step (once), only for the very text the AI reviewed. */
export async function saveParagraph(userId: string, text: string, done: boolean) {
  const d = await db();
  await d.prepare('update "challenge_run" set "paragraph" = ? where "userId" = ?').bind(text, userId).run();
  if (done) await d.prepare('update "challenge_run" set "paraDoneAt" = ? where "userId" = ? and "paraDoneAt" is null and "paraReviewed" is not null and "paraReviewed" = ?').bind(Date.now(), userId, text).run();
}
/** The AI reviewed this paragraph for the student's step 4 (it must be about their paragraph box). Returns true when it counted. */
export async function markParagraphReviewed(userId: string, promptId: string, sentence: string, text: string): Promise<boolean> {
  const run = await getRun(userId);
  if (!run) return false;
  const id = paragraphBoxId(run);
  const st = id ? findDrillStatement(id) : null;
  if (!st || st.promptId !== promptId || plainSentence(st.sentence).trim() !== sentence.trim()) return false;
  await (await db()).prepare('update "challenge_run" set "paraReviewed" = ? where "userId" = ?').bind(text, userId).run();
  return true;
}

/** One post, one account: the link without its query, the host folded (threads.net and threads.com are the same), lower case, no trailing slash. */
export function threadsKey(url: string): string {
  try { const u = new URL(url); return 'threads/' + (u.pathname.replace(/\/+$/, '') || '/').toLowerCase(); } catch { return url.toLowerCase(); }
}
/** The student's Threads post, once the paragraph is done. Not after it was approved. 'used' when another account sent this post already. */
export async function submitThreads(userId: string, url: string): Promise<'ok' | 'not_ready' | 'used'> {
  try {
    const r = await (await db()).prepare('update "challenge_run" set "threadsUrl" = ?, "threadsKey" = ?, "threadsStatus" = \'wait\', "threadsAt" = ?, "reviewedAt" = null where "userId" = ? and "paraDoneAt" is not null and coalesce("threadsStatus", \'\') != \'ok\'')
      .bind(url, threadsKey(url), Date.now(), userId).run();
    return (r.meta?.changes || 0) > 0 ? 'ok' : 'not_ready';
  } catch (e) {
    if (/unique/i.test(String((e as Error)?.message))) return 'used';
    throw e;
  }
}

/** Admin: approve or turn down a Threads link (or put it back to waiting). Returns false when there is no such run. */
export async function reviewThreads(userId: string, status: 'ok' | 'bad' | 'wait', reason = ''): Promise<boolean> {
  const r = await (await db()).prepare('update "challenge_run" set "threadsStatus" = ?, "reviewedAt" = ?, "threadsReason" = ? where "userId" = ? and "threadsUrl" is not null')
    .bind(status, status === 'wait' ? null : Date.now(), status === 'bad' ? reason.trim().slice(0, 500) || null : null, userId).run();
  return (r.meta?.changes || 0) > 0;
}

/** The box the paragraph is written from: a buyer's first finished box (they need only one), otherwise the one the run picked. */
function paragraphBoxId(run: ChallengeRun): string | undefined {
  if (run.trial) return run.passed.find((id) => run.deck.includes(id));
  return run.deck[run.startedAt % Math.max(1, run.deck.length)];
}

/** The chain the student writes their paragraph from: one of their 8, picked by the run (so it stays the same), with the steps they wrote. */
export async function paragraphChain(userId: string, run: ChallengeRun): Promise<{ statementId: string; steps: string[] } | null> {
  const statementId = paragraphBoxId(run);
  if (!statementId) return null;
  const row = await (await db()).prepare('select "steps" from "drill_attempt" where "userId" = ? and "statementId" = ? and "createdAt" >= ? order by "createdAt" desc limit 1')
    .bind(userId, statementId, run.startedAt).first<{ steps: string }>();
  if (!row) return null;
  try { const st = JSON.parse(row.steps); return { statementId, steps: Array.isArray(st) ? st.filter((x) => typeof x === 'string') : [] }; } catch { return { statementId, steps: [] }; }
}

/** The student's 8 mạch ý as they stand (the latest attempt of each box of the run) and how many mistakes their checks found, for the recap. */
export async function deckAttempts(userId: string, run: ChallengeRun): Promise<{ statementId: string; steps: string[]; errs: number; at: number; notes: { label: string; quote: string; fix: string }[] }[]> {
  if (!run.deck.length) return [];
  const marks = run.deck.map(() => '?').join(',');
  const rows = (await (await db()).prepare(`select "statementId", "steps", "errs", "createdAt" from "drill_attempt" where "userId" = ? and "createdAt" >= ? and "statementId" in (${marks}) order by "createdAt" desc`)
    .bind(userId, run.startedAt, ...run.deck).all<{ statementId: string; steps: string; errs: string; createdAt: number }>()).results;
  const seen = new Set<string>(), out: { statementId: string; steps: string[]; errs: number; at: number; notes: { label: string; quote: string; fix: string }[] }[] = [];
  const arr = (t: string): unknown[] => { try { const v = JSON.parse(t); return Array.isArray(v) ? v : []; } catch { return []; } };
  for (const r of rows) {
    if (seen.has(r.statementId)) continue;
    seen.add(r.statementId);
    const errs = arr(r.errs), str = (v: unknown) => (typeof v === 'string' ? v.slice(0, 160) : '');
    const notes = errs.map((e) => { const o = (e || {}) as Record<string, unknown>; return { label: str(o.label), quote: str(o.quote), fix: str(o.fix) }; }).filter((n) => n.label);
    out.push({ statementId: r.statementId, steps: arr(r.steps).filter((x): x is string => typeof x === 'string'), errs: errs.length, at: r.createdAt, notes });
  }
  return run.deck.map((id) => out.find((o) => o.statementId === id)).filter((x): x is NonNullable<typeof x> => !!x);
}

/** The days in the gift box (1–21, most often around 9): rolled once, when the student opens it after the link was approved. */
const GIFT_WEIGHTS = [1, 1, 2, 2, 3, 4, 6, 8, 9, 10, 9, 8, 6, 5, 4, 3, 2, 1, 1, 1, 1];
export function rollGift(rng: () => number = Math.random): number {
  let t = GIFT_WEIGHTS.reduce((a, b) => a + b, 0) * rng();
  for (let i = 0; i < GIFT_WEIGHTS.length; i++) { t -= GIFT_WEIGHTS[i]; if (t <= 0) return i + 1; }
  return 9;
}
/**
 * Opens the gift box (once). One gift per device, and per connection a few (a home or a school has several real students on one address,
 * the same share as the free plan's). Returns the days, null when the link isn't approved yet, or 'shared' when this device or connection already had its gifts.
 */
export async function openGift(userId: string, who: { device: string | null; ip: string | null }): Promise<number | 'shared' | null> {
  const run = await getRun(userId);
  if (!run || !giftReady(run)) return null;
  if (run.giftDays) return run.giftDays;
  const d = await db();
  if (who.device) {
    const n = await d.prepare('select count(*) as n from "challenge_run" where "userId" != ? and "giftDevice" = ? and "giftDays" is not null').bind(userId, who.device).first<{ n: number }>();
    if ((n?.n || 0) > 0) return 'shared';
  }
  if (who.ip) {
    const n = await d.prepare('select count(*) as n from "challenge_run" where "userId" != ? and "giftIp" = ? and "giftDays" is not null').bind(userId, who.ip).first<{ n: number }>();
    if ((n?.n || 0) >= IP_SHARE) return 'shared';
  }
  const days = run.trial ? TRIAL_GIFT_DAYS : rollGift();
  await d.prepare('update "challenge_run" set "giftDays" = ?, "giftOpenedAt" = ?, "giftDevice" = ?, "giftIp" = ? where "userId" = ? and "giftDays" is null').bind(days, Date.now(), who.device, who.ip, userId).run();
  return (await getRun(userId))?.giftDays ?? days;
}
/** Puts the gift's days on the student's Pro (after any Pro they already have), once. Returns false when there is nothing to activate. */
export async function activateGift(userId: string): Promise<boolean> {
  const d = await db();
  const run = await getRun(userId);
  if (!run || !giftReady(run) || !run.giftDays || run.giftActivatedAt || Date.now() > GIFT_DEADLINE) return false;
  const r = await d.prepare('update "challenge_run" set "giftActivatedAt" = ? where "userId" = ? and "giftActivatedAt" is null').bind(Date.now(), userId).run();
  if ((r.meta?.changes || 0) === 0) return false;
  try {
    const now = Date.now(), add = run.giftDays * 86_400_000;
    const had = await d.prepare('select "until" from "pro" where "userId" = ?').bind(userId).first<{ until: number | null }>();
    if (had && had.until == null) return true; // Pro without an end already
    const from = Math.max(now, had?.until || 0);
    await d.prepare("insert into pro (userId, since, until, source) values (?, ?, ?, 'challenge') on conflict (userId) do update set until = excluded.until").bind(userId, now, from + add).run();
  } catch (e) {
    await d.prepare('update "challenge_run" set "giftActivatedAt" = null where "userId" = ?').bind(userId).run().catch(() => null);
    throw e;
  }
  return true;
}
/** The gift's days the student can still claim on the pricing page, or null (no gift, already claimed, or past the deadline). */
export async function giftOffer(userId: string): Promise<number | null> {
  const run = await getRun(userId);
  return run && giftReady(run) && run.giftDays && !run.giftActivatedAt && Date.now() <= GIFT_DEADLINE ? run.giftDays : null;
}

/** Admin only: passes the step the student is on (fills in what it would have saved) so every screen after it can be tried. */
export async function skipStep(userId: string): Promise<boolean> {
  const run = await getRun(userId);
  if (!run) return false;
  if (run.trial) return skipTrialStep(userId, run);
  const P = challengeProgress(run, new Set(await doneBoxes(userId, run)));
  const doneNow = new Set(await doneBoxes(userId, run));
  const left = run.deck.filter((x) => !doneNow.has(x));
  const half = P.step === 1 ? left.slice(0, 4 - P.firstDone) : P.step === 3 ? left : [];
  if (half.length) {
    for (const id of half) { await addDrillAttempt(userId, id, ['(bỏ qua)'], []); await passBox(userId, id); }
    return true;
  }
  if (P.step === 2) { await markCopyDone(userId); return true; }
  if (P.step === 4) { const t = run.paragraph || '(bỏ qua)'; await (await db()).prepare('update "challenge_run" set "paraReviewed" = ? where "userId" = ?').bind(t, userId).run(); await saveParagraph(userId, t, true); return true; }
  if (P.step === 5) return (await submitThreads(userId, 'https://www.threads.net/@admin/post/skip-' + userId.slice(0, 8))) === 'ok';
  if (P.step === 6) return reviewThreads(userId, 'ok');
  if (P.step === 7 && !run.giftDays) return typeof (await openGift(userId, { device: null, ip: null })) === 'number';
  return false;
}

/** The trial's version of passing a step. */
async function skipTrialStep(userId: string, run: ChallengeRun): Promise<boolean> {
  const done = new Set(await doneBoxes(userId, run));
  const P = trialProgress(run, done);
  if (P.step === 1) { const id = run.deck.find((x) => !done.has(x)); if (id) { await addDrillAttempt(userId, id, ['(bỏ qua)'], []); await passBox(userId, id); } return true; }
  if (P.step === 2) { await markCopyDone(userId); return true; }
  if (P.step === 3) { const t = run.paragraph || '(bỏ qua)'; await (await db()).prepare('update "challenge_run" set "paraReviewed" = ? where "userId" = ?').bind(t, userId).run(); await saveParagraph(userId, t, true); return true; }
  if (P.step === 4) return markFeedbackDone(userId);
  if (P.step === 5 && !run.giftDays) return typeof (await openGift(userId, { device: null, ip: null })) === 'number';
  return false;
}

/** The most AI calls a run gets that take nothing from the allowance. */
const AI_USES = 150;
/**
 * Whether an AI call on this prompt belongs to the student's own Thử thách / Dùng thử (the prompt of one of their boxes), so it takes nothing
 * from the allowance. Counted on the run, up to a cap, so a prompt of the deck can't be used to farm free AI.
 */
export async function challengeAiScope(userId: string, promptId: string): Promise<boolean> {
  const run = await getRun(userId);
  if (!run || !run.deck.some((id) => findDrillStatement(id)?.promptId === promptId)) return false;
  const r = await (await db()).prepare('update "challenge_run" set "aiUses" = "aiUses" + 1 where "userId" = ? and "aiUses" < ?').bind(userId, AI_USES).run();
  return (r.meta?.changes || 0) > 0;
}

/** First Kiểm tra allowed per run without taking a use of the free plan: the eight boxes, with room for a retry or two. */
const FREE_CHECKS = 14;
/** Which box of the student's Thử thách this is (same prompt, same two ends as a statement in their deck), or null. */
export async function challengeBox(userId: string, promptId: string, start: string, end: string): Promise<string | null> {
  const run = await getRun(userId);
  if (!run) return null;
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  return run.deck.find((id) => { const s = findDrillStatement(id); return !!s && s.promptId === promptId && same(s.start, start) && same(s.end, end); }) || null;
}
/** Counts one first Kiểm tra on the run (so it takes nothing from the free plan), up to a cap that can't be farmed. */
export async function takeChallengeCheck(userId: string): Promise<boolean> {
  const r = await (await db()).prepare('update "challenge_run" set "freeChecks" = "freeChecks" + 1 where "userId" = ? and "freeChecks" < ?').bind(userId, FREE_CHECKS).run();
  return (r.meta?.changes || 0) > 0;
}
/** Notes of these kinds stop a box (a jump, a repeat, an overclaim); a hint about a trait or a detail does not. */
export const stopsBox = (types: string[]) => types.some((t) => t === 'jump' || t === 'repeat' || t === 'overclaim');
/** How one Kiểm tra on a Thử thách box went (never the student's text), kept 60 days. Best effort. */
export async function logChallengeCheck(userId: string, box: string, r: { first: boolean; ms: number; types: string[]; passed: boolean; error?: string }) {
  try {
    const DB = await db();
    await DB.batch([
      DB.prepare('delete from "challenge_check" where "at" < ?').bind(Date.now() - 60 * 86_400_000),
      DB.prepare('insert into "challenge_check" ("userId", "at", "box", "first", "ms", "notes", "types", "passed", "error") values (?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(userId, Date.now(), box, r.first ? 1 : 0, Math.round(r.ms), r.types.length, r.types.join(','), r.passed ? 1 : 0, r.error ?? null),
    ]);
  } catch { /* logging must never break a check */ }
}
/** The AI check of this box came back clean: it counts as done (once). */
export async function passBox(userId: string, statementId: string) {
  const run = await getRun(userId);
  if (!run || !run.deck.includes(statementId) || run.passed.includes(statementId)) return;
  await (await db()).prepare('update "challenge_run" set "passed" = ? where "userId" = ?').bind(JSON.stringify([...run.passed, statementId]), userId).run();
}
