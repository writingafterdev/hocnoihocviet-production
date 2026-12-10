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
export const MAX_ROUNDS = 10;

/** A Task 2 essay shorter than this is not graded (the grading is not worth its cost); IELTS asks for 250. */
export const MIN_ESSAY_WORDS = 250;
