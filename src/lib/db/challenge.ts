/** Thử thách (challenge_run): one run per student; a box is done when the student has a drill_attempt for it since the run began. */
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { dealDeck, pickSample } from '@/features/challenge/deal';
import { challengeProgress, GIFT_DEADLINE } from '@/features/challenge/progress';
import { findStatement } from '@/content/statements';
import { addDrillAttempt } from '@/lib/db/drill';

const db = async () => (await getCloudflareContext({ async: true })).env.DB;

export interface ChallengeRun {
  startedAt: number; deck: string[]; sampleId: string;
  copyDoneAt: number | null; paragraph: string | null; paraDoneAt: number | null;
  threadsUrl: string | null; threadsStatus: 'wait' | 'ok' | 'bad' | null; threadsAt: number | null; reviewedAt: number | null;
  giftDays: number | null; giftOpenedAt: number | null; giftActivatedAt: number | null;
}
type Row = Omit<ChallengeRun, 'deck'> & { deck: string };
const COLS = '"startedAt", "deck", "sampleId", "copyDoneAt", "paragraph", "paraDoneAt", "threadsUrl", "threadsStatus", "threadsAt", "reviewedAt", "giftDays", "giftOpenedAt", "giftActivatedAt"';
const parseDeck = (s: string): string[] => { try { const d = JSON.parse(s); return Array.isArray(d) ? d.filter((x) => typeof x === 'string') : []; } catch { return []; } };

export async function getRun(userId: string): Promise<ChallengeRun | null> {
  const r = await (await db()).prepare(`select ${COLS} from "challenge_run" where "userId" = ?`).bind(userId).first<Row>();
  return r ? { ...r, deck: parseDeck(r.deck) } : null;
}

/** The statements of the run the student has finished since it began. */
export async function doneBoxes(userId: string, run: ChallengeRun): Promise<string[]> {
  if (!run.deck.length) return [];
  const marks = run.deck.map(() => '?').join(',');
  const rows = (await (await db()).prepare(`select distinct "statementId" from "drill_attempt" where "userId" = ? and "createdAt" >= ? and "statementId" in (${marks})`)
    .bind(userId, run.startedAt, ...run.deck).all<{ statementId: string }>()).results;
  const got = new Set(rows.map((r) => r.statementId));
  return run.deck.filter((id) => got.has(id));
}

/** Joins the challenge: deals 8 boxes and a sample essay (once: a second call returns the run as it is). */
export async function startRun(userId: string): Promise<ChallengeRun> {
  const had = await getRun(userId);
  if (had) return had;
  const past = (await (await db()).prepare('select distinct "statementId" from "drill_attempt" where "userId" = ?').bind(userId).all<{ statementId: string }>()).results;
  const deck = dealDeck(Math.random, new Set(past.map((r) => r.statementId)));
  const sampleId = pickSample(Math.random, deck);
  const now = Date.now();
  await (await db()).prepare('insert or ignore into "challenge_run" ("userId", "startedAt", "deck", "sampleId") values (?, ?, ?, ?)').bind(userId, now, JSON.stringify(deck), sampleId).run();
  return (await getRun(userId))!;
}

/** Chép mẫu finished (once). */
export async function markCopyDone(userId: string) {
  await (await db()).prepare('update "challenge_run" set "copyDoneAt" = ? where "userId" = ? and "copyDoneAt" is null').bind(Date.now(), userId).run();
}

/** The paragraph written in step 4: saved as the student types (draft), and `done` closes the step (once). */
export async function saveParagraph(userId: string, text: string, done: boolean) {
  const d = await db();
  await d.prepare('update "challenge_run" set "paragraph" = ? where "userId" = ?').bind(text, userId).run();
  if (done) await d.prepare('update "challenge_run" set "paraDoneAt" = ? where "userId" = ? and "paraDoneAt" is null').bind(Date.now(), userId).run();
}

/** The student's Threads post, once the paragraph is done. Not after it was approved. Returns false when it cannot be sent yet. */
export async function submitThreads(userId: string, url: string): Promise<boolean> {
  const r = await (await db()).prepare('update "challenge_run" set "threadsUrl" = ?, "threadsStatus" = \'wait\', "threadsAt" = ?, "reviewedAt" = null where "userId" = ? and "paraDoneAt" is not null and coalesce("threadsStatus", \'\') != \'ok\'')
    .bind(url, Date.now(), userId).run();
  return (r.meta?.changes || 0) > 0;
}

/** Admin: approve or turn down a Threads link (or put it back to waiting). Returns false when there is no such run. */
export async function reviewThreads(userId: string, status: 'ok' | 'bad' | 'wait'): Promise<boolean> {
  const r = await (await db()).prepare('update "challenge_run" set "threadsStatus" = ?, "reviewedAt" = ? where "userId" = ? and "threadsUrl" is not null')
    .bind(status, status === 'wait' ? null : Date.now(), userId).run();
  return (r.meta?.changes || 0) > 0;
}

/** The chain the student writes their paragraph from: one of their 8, picked by the run (so it stays the same), with the steps they wrote. */
export async function paragraphChain(userId: string, run: ChallengeRun): Promise<{ statementId: string; steps: string[] } | null> {
  const statementId = run.deck[run.startedAt % Math.max(1, run.deck.length)];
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
export async function openGift(userId: string): Promise<number | null> {
  const run = await getRun(userId);
  if (!run || run.threadsStatus !== 'ok') return null;
  if (run.giftDays) return run.giftDays;
  const days = rollGift();
  await (await db()).prepare('update "challenge_run" set "giftDays" = ?, "giftOpenedAt" = ? where "userId" = ? and "giftDays" is null').bind(days, Date.now(), userId).run();
  return (await getRun(userId))?.giftDays ?? days;
}
/** Puts the gift's days on the student's Pro (after any Pro they already have), once. Returns false when there is nothing to activate. */
export async function activateGift(userId: string): Promise<boolean> {
  const d = await db();
  const run = await getRun(userId);
  if (!run || !run.giftDays || run.giftActivatedAt || Date.now() > GIFT_DEADLINE) return false;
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
  return run && run.giftDays && !run.giftActivatedAt && Date.now() <= GIFT_DEADLINE ? run.giftDays : null;
}

/** Admin only: passes the step the student is on (fills in what it would have saved) so every screen after it can be tried. */
export async function skipStep(userId: string): Promise<boolean> {
  const run = await getRun(userId);
  if (!run) return false;
  const P = challengeProgress(run, new Set(await doneBoxes(userId, run)));
  const half = P.step === 1 ? run.deck.slice(0, 4) : P.step === 3 ? run.deck.slice(4) : [];
  if (half.length) {
    const done = new Set(await doneBoxes(userId, run));
    for (const id of half.filter((x) => !done.has(x))) await addDrillAttempt(userId, id, ['(bỏ qua)'], []);
    return true;
  }
  if (P.step === 2) { await markCopyDone(userId); return true; }
  if (P.step === 4) { await saveParagraph(userId, run.paragraph || '(bỏ qua)', true); return true; }
  if (P.step === 5) return submitThreads(userId, 'https://www.threads.net/@admin/post/skip');
  if (P.step === 6) return reviewThreads(userId, 'ok');
  if (P.step === 7 && !run.giftDays) return !!(await openGift(userId));
  return false;
}

/** First Kiểm tra allowed per run without taking a use of the free plan: the eight boxes, with room for a retry or two. */
const FREE_CHECKS = 14;
/**
 * Whether this first Kiểm tra is one of the student's own Thử thách boxes (same prompt, same two ends as a statement in
 * their deck) and still under the cap. When true the use is counted here, not against the weekly free allowance.
 */
export async function takeChallengeCheck(userId: string, promptId: string, start: string, end: string): Promise<boolean> {
  const run = await getRun(userId);
  if (!run) return false;
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const inDeck = run.deck.some((id) => { const s = findStatement(id); return !!s && s.promptId === promptId && same(s.start, start) && same(s.end, end); });
  if (!inDeck) return false;
  const r = await (await db()).prepare('update "challenge_run" set "freeChecks" = "freeChecks" + 1 where "userId" = ? and "freeChecks" < ?').bind(userId, FREE_CHECKS).run();
  return (r.meta?.changes || 0) > 0;
}
