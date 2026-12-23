/** AI settings in one place: the default model, free allowances per student, and how long each route may take. */

export const MODEL = 'claude-opus-5-5';

export interface Usage { input: number; output: number }

/**
 * Free allowances per student, each over its own period (Vietnam calendar: a day, a week from Monday, a month from
 * the 1st). chain = "Kiểm tra" on a mạch ý; hint = "Bí? Gợi ý"; essay = a Task 2 grading; task1 = a Task 1 grading;
 * guided = a whole Có hướng dẫn essay plan (help on one sentence inside it is a fix); assist = the helpers that
 * run along the way (gợi ý từng bước, từ vựng, Chọn hướng bài). A mạch ý counts once, at its first Kiểm tra. Pro has no limit.
 */
export const FREE_LIMIT = {
  chain: { n: 5, per: 'week' },
  hint: { n: 10, per: 'week' },
  essay: { n: 2, per: 'month' },
  task1: { n: 2, per: 'month' },
  guided: { n: 1, per: 'month' },
  fix: { n: 30, per: 'day' },
  translate: { n: 20, per: 'day' },
  vocab: { n: 10, per: 'day' },
  assist: { n: 60, per: 'day' },
} as const satisfies Record<string, { n: number; per: Period }>;
export type Period = 'day' | 'week' | 'month';

/**
 * Two meters, shown to students only as percentages (never as requests or money):
 *  - POOL: the jobs that run on free models (Gemini, OpenCode) are counted in requests and are shared by every kind in POOL_KINDS.
 *    A FREE account gets POOL_LIMIT requests a day and a week; the number is the same for everyone, not a slice of what the models can
 *    serve, so new sign-ups don't shrink it. Paid accounts have no request limit.
 *  - MONEY: what Muse (OpenRouter) charged for a FREE student's grading, in dollars. Pro has no limit.
 */
export const POOL_KINDS = ['chain', 'hint', 'fix', 'translate', 'vocab', 'assist', 'guided'] as const satisfies readonly (keyof typeof FREE_LIMIT)[];
export const GRADING_KINDS = ['essay', 'task1'] as const satisfies readonly (keyof typeof FREE_LIMIT)[];
export const POOL_LIMIT = { day: 20, week: 100 };
/** The same pool for someone who bought the macro document (the `buyer` table, migration 0037): a bit more room, since they are testing the app for us. Grading is the same for them as for everyone. */
export const BUYER_POOL_LIMIT = { day: 45, week: 250 };
/**
 * What a FREE account may spend on grading (Vilao's per-request model, a flat 12 dong a grading: the overall band and comment only, no Viết lại),
 * as the point where no NEW run may start: the day's 0.0012$ (about 31 dong) lets 3 gradings start, the week's 0.0069$ (about 180 dong) 15.
 * The meter's 100% is this point, so the bar never shows room that can't be used. The day can't use more than the week. Pro has no limit.
 */
export const MONEY_LIMIT = { free: { day: 0.0012, week: 0.0069 } };
/**
 * A FREE account's gradings per day and per week, counted for the account, its browser and its connection (like the pool for small jobs), so a
 * student with several Google accounts on one browser or one address doesn't get more gradings. The money meter above counts the account alone.
 */
export const FREE_GRADINGS = { day: 3, week: 15 };
export const isGrading = (k: string) => (GRADING_KINDS as readonly string[]).includes(k);
export const isPoolKind = (k: string) => (POOL_KINDS as readonly string[]).includes(k);
export type AiKind = keyof typeof FREE_LIMIT;
export const KINDS = Object.keys(FREE_LIMIT) as AiKind[];

/** Accounts with no AI limit (user ids, not emails). Their uses are still counted. */
const UNLIMITED_USERS = new Set(['JBUjMdui1yeDaE5bnm7jLtarK5VRUNTI']);
export const UNLIMITED = 100_000;
export const isUnlimitedUser = (userId: string) => UNLIMITED_USERS.has(userId);
export const freeLimits = (): Record<AiKind, number> => Object.fromEntries(KINDS.map((k) => [k, FREE_LIMIT[k].n])) as Record<AiKind, number>;
export const noLimits = (): Record<AiKind, number> => Object.fromEntries(KINDS.map((k) => [k, UNLIMITED])) as Record<AiKind, number>;

/** The first Vietnam day (YYYY-MM-DD) of the period that contains today. */
export function periodStart(per: Period) {
  const d = new Date(Date.now() + 7 * 3600_000);
  if (per === 'month') d.setUTCDate(1);
  if (per === 'week') d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/** Per-attempt time limit for each kind of call on the main route (ms). The browser gives up a little after two attempts. */
export const TIMEOUT_MS: Record<AiKind, number> = { chain: 95_000, hint: 70_000, essay: 150_000, task1: 150_000, guided: 120_000, fix: 120_000, translate: 45_000, vocab: 95_000, assist: 70_000 };
/**
 * With both Gemini keys and a paid key set, how long the free Gemini models get before the paid route answers instead
 * (free + paid stays under the browser's wait, features/shared/ai/request.ts). From production (ai_model_use, Nov 2026):
 * 3 Flash answers in about 10 s on average, so these leave room for a second model when the first is used up or stuck.
 */
export const FREE_MS: Record<AiKind, number> = { chain: 60_000, hint: 15_000, essay: 120_000, task1: 120_000, guided: 90_000, fix: 90_000, translate: 20_000, vocab: 40_000, assist: 15_000 };

/** How long GLM (the cheap route, providers/glm.ts) gets per kind (tested 3/12/2026: Gợi ý 2–3 s, Kiểm tra 3–9 s, a whole guided plan 15–20 s). */
export const BUDGET_MS: Record<AiKind, number> = { hint: 20_000, chain: 30_000, fix: 45_000, translate: 15_000, vocab: 25_000, essay: 60_000, task1: 60_000, guided: 45_000, assist: 20_000 };

/** The Vietnam calendar day (YYYY-MM-DD), `ago` days back. */
export const vnDay = (ago = 0) => new Date(Date.now() + 7 * 3600_000 - ago * 86_400_000).toISOString().slice(0, 10);

/** Viết lại rounds one essay gets after its Nộp bài (one session). */
/** Not shown anywhere (Pro is "không giới hạn"): only a backstop against a script looping on one essay. */
export const MAX_ROUNDS = 100;
/** The same for a FREE account: none. Viết lại ("Sửa bài cùng mình", layer by layer) is Pro; a free grading is the overall band and comment only (see MONEY_LIMIT). */
export const FREE_ROUNDS = 0;

/** The prompt asks for at least 250 words: a shorter Task 2 essay gets no score, on the first grading and on every Viết lại. */
export const MIN_ESSAY_WORDS = 250;
/** Only for the system's own comment passes in the layers: its fixes may leave the text a little short until it adds sentences back. Never for a score. */
export const MIN_LAYER_WORDS = 170;
