/** Thử thách as the admin sees it: who joined, how far they got, what the AI cost them, and the Threads links to review. */
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { costMonth, ensureCostTable } from '@/lib/ai/providers/cost';

const dayOf = (ms: number) => new Date(ms + 7 * 3600_000).toISOString().slice(0, 10);

export interface ChallengePerson {
  id: string; name: string; email: string; joinedAt: number; boxes: number; copied: boolean; paragraph: boolean;
  lastActive: number | null; calls: number; usd: number; threads: 'wait' | 'ok' | 'bad' | null; threadsUrl: string | null; threadsAt: number | null;
}
export interface ChallengeOverview {
  generatedAt: number;
  totals: { joined: number; opened: number; half: number; all: number; copied: number; paragraphs: number; threads: number; approved: number; waiting: number };
  signups: { day: string; n: number }[];
  ai: { calls: number; tokensIn: number; tokensOut: number; usd: number; byKind: { kind: string; calls: number; usd: number }[]; byDay: { day: string; calls: number }[] };
  people: ChallengePerson[];
  /** People who bought the macro document (the `buyer` list) and how far each got; their own run is kept out of the numbers above. */
  buyers: BuyerFunnel;
  /** What buyers wrote in the feedback step, newest first. */
  feedback: { id: string; /** When an admin last wrote to them after this, or null. */ repliedAt: number | null; name: string; email: string; rating: number; good: string; stuck: string; want: string; at: number }[];
}

/** How many buyers reached each step. `checked`: pressed Kiểm tra on a box at least once (`freeChecks`, counted since before the first buyer joined; it needs at least one step typed). Among those with no finished box: `stuck` pressed Kiểm tra, `helped` only asked the AI for help on it. Typing alone is not recorded. */
export interface BuyerFunnel { listed: number; accounts: number; joined: number; checked: number; stuck: number; helped: number; box: number; copied: number; paragraphs: number; feedback: number; gifts: number }

const NO_BOX = `(r."passed" is null or r."passed" in ('', '[]'))`;
async function buyerFunnel(DB: D1Database): Promise<BuyerFunnel> {
  const none: BuyerFunnel = { listed: 0, accounts: 0, joined: 0, checked: 0, stuck: 0, helped: 0, box: 0, copied: 0, paragraphs: 0, feedback: 0, gifts: 0 };
  const row = await DB.prepare(`select (select count(*) from "buyer") as "listed", count(*) as "accounts", count(r."userId") as "joined",
      coalesce(sum(r."freeChecks" > 0), 0) as "checked", coalesce(sum(r."freeChecks" > 0 and ${NO_BOX}), 0) as "stuck",
      coalesce(sum(r."freeChecks" = 0 and r."aiUses" > 0 and ${NO_BOX}), 0) as "helped",
      coalesce(sum(r."userId" is not null and not ${NO_BOX}), 0) as "box", count(r."copyDoneAt") as "copied", count(r."paraDoneAt") as "paragraphs",
      count(r."feedbackDoneAt") as "feedback", count(r."giftDays") as "gifts"
    from "buyer" b join "user" u on lower(u."email") = b."email" left join "challenge_run" r on r."userId" = u."id"`).first<BuyerFunnel>();
  return row || none;
}

export async function challengeOverview(): Promise<ChallengeOverview> {
  const { env } = await getCloudflareContext({ async: true });
  const DB = env.DB;
  await ensureCostTable(DB);
  const runs = (await DB.prepare('select r."userId" as id, u."name" as name, u."email" as email, r."startedAt", r."deck", r."copyDoneAt", r."paraDoneAt", r."threadsUrl", r."threadsStatus", r."threadsAt" from "challenge_run" r join "user" u on u."id" = r."userId" where r."trial" = 0 order by r."startedAt" desc')
    .all<{ id: string; name: string; email: string; startedAt: number; deck: string; copyDoneAt: number | null; paraDoneAt: number | null; threadsUrl: string | null; threadsStatus: 'wait' | 'ok' | 'bad' | null; threadsAt: number | null }>()).results;
  const buyers = await buyerFunnel(DB);
  const feedback = (await DB.prepare('select f."userId" as id, (select max(m."at") from "chat_message" m where m."channel" = \'dm\' and m."threadId" = f."userId" and m."userId" != f."userId" and m."deletedAt" is null and m."at" > f."createdAt") as "repliedAt", u."name" as name, u."email" as email, f."rating", f."good", f."stuck", f."want", f."createdAt" as at from "trial_feedback" f join "user" u on u."id" = f."userId" order by f."createdAt" desc limit 200').all<{ id: string; repliedAt: number | null; name: string; email: string; rating: number; good: string; stuck: string; want: string; at: number }>().catch(() => ({ results: [] as never[] }))).results;
  const empty: ChallengeOverview = { buyers, feedback, generatedAt: Date.now(), totals: { joined: 0, opened: 0, half: 0, all: 0, copied: 0, paragraphs: 0, threads: 0, approved: 0, waiting: 0 }, signups: [], ai: { calls: 0, tokensIn: 0, tokensOut: 0, usd: 0, byKind: [], byDay: [] }, people: [] };
  if (!runs.length) return empty;
  const ids = runs.map((r) => r.id), marks = ids.map(() => '?').join(',');

  const attempts = (await DB.prepare(`select "userId", "statementId", max("createdAt") as at from "drill_attempt" where "userId" in (${marks}) group by "userId", "statementId"`).bind(...ids).all<{ userId: string; statementId: string; at: number }>()).results;
  const byUser = new Map<string, { id: string; at: number }[]>();
  attempts.forEach((a) => byUser.set(a.userId, [...(byUser.get(a.userId) || []), { id: a.statementId, at: a.at }]));

  const usage = (await DB.prepare(`select "userId", "day", "kind", "count", "inputTokens", "outputTokens" from "ai_usage" where "userId" in (${marks})`).bind(...ids).all<{ userId: string; day: string; kind: string; count: number; inputTokens: number; outputTokens: number }>()).results;
  const cost = (await DB.prepare(`select "userId", "kind", "calls", "usd" from "ai_cost" where "userId" in (${marks}) and "month" = ?`).bind(...ids, costMonth()).all<{ userId: string; kind: string; calls: number; usd: number }>()).results;

  const startOf = new Map(runs.map((r) => [r.id, r.startedAt]));
  const ai = { calls: 0, tokensIn: 0, tokensOut: 0, usd: 0 };
  const kinds = new Map<string, { calls: number; usd: number }>(), days = new Map<string, number>(), callsOf = new Map<string, number>(), usdOf = new Map<string, number>();
  for (const u of usage) {
    if (u.day < dayOf(startOf.get(u.userId)!)) continue; // only what they did since they joined
    ai.calls += u.count; ai.tokensIn += u.inputTokens; ai.tokensOut += u.outputTokens;
    kinds.set(u.kind, { calls: (kinds.get(u.kind)?.calls || 0) + u.count, usd: kinds.get(u.kind)?.usd || 0 });
    days.set(u.day, (days.get(u.day) || 0) + u.count);
    callsOf.set(u.userId, (callsOf.get(u.userId) || 0) + u.count);
  }
  for (const c of cost) {
    ai.usd += c.usd;
    kinds.set(c.kind, { calls: kinds.get(c.kind)?.calls || 0, usd: (kinds.get(c.kind)?.usd || 0) + c.usd });
    usdOf.set(c.userId, (usdOf.get(c.userId) || 0) + c.usd);
  }

  const totals = { ...empty.totals, joined: runs.length };
  const signups = new Map<string, number>();
  const people: ChallengePerson[] = runs.map((r) => {
    let deck: string[] = []; try { deck = JSON.parse(r.deck); } catch { /* empty */ }
    const mine = (byUser.get(r.id) || []).filter((a) => a.at >= r.startedAt && deck.includes(a.id));
    const boxes = mine.length;
    if (boxes >= 1) totals.opened++;
    if (boxes >= 4) totals.half++;
    if (boxes >= 8) totals.all++;
    if (r.copyDoneAt) totals.copied++;
    if (r.paraDoneAt) totals.paragraphs++;
    if (r.threadsUrl) totals.threads++;
    if (r.threadsStatus === 'ok') totals.approved++;
    if (r.threadsStatus === 'wait') totals.waiting++;
    signups.set(dayOf(r.startedAt), (signups.get(dayOf(r.startedAt)) || 0) + 1);
    const last = Math.max(r.startedAt, ...mine.map((a) => a.at), r.copyDoneAt || 0, r.paraDoneAt || 0);
    return { id: r.id, name: r.name, email: r.email, joinedAt: r.startedAt, boxes, copied: !!r.copyDoneAt, paragraph: !!r.paraDoneAt, lastActive: last, calls: callsOf.get(r.id) || 0, usd: usdOf.get(r.id) || 0, threads: r.threadsStatus, threadsUrl: r.threadsUrl, threadsAt: r.threadsAt };
  });
  return { buyers, feedback,
    generatedAt: Date.now(), totals,
    signups: [...signups].map(([day, n]) => ({ day, n })).sort((a, b) => a.day.localeCompare(b.day)),
    ai: { ...ai, byKind: [...kinds].map(([kind, v]) => ({ kind, ...v })).sort((a, b) => b.calls - a.calls), byDay: [...days].map(([day, calls]) => ({ day, calls })).sort((a, b) => a.day.localeCompare(b.day)) },
    people,
  };
}

/** How many Threads links wait for the admin to approve or turn them down. */
export async function waitingThreads(): Promise<number> {
  const { env } = await getCloudflareContext({ async: true });
  const r = await env.DB.prepare('select count(*) as n from "challenge_run" where "threadsStatus" = \'wait\'').first<{ n: number }>();
  return r?.n || 0;
}
