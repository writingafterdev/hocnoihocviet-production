/** AI settings in one place: the default model, daily limits per student, and how long each route may take. */

export const MODEL = 'claude-opus-5-5';

export interface Usage { input: number; output: number }

/** Daily limits per student (Vietnam calendar day). chain = "Kiểm tra" on one chain (drill or ① Dựng mạch); hint = "Bí? Gợi ý". */
export const DAILY_LIMIT = { chain: 40, hint: 80, essay: 5, fix: 60, translate: 60, vocab: 30 } as const;
export type AiKind = keyof typeof DAILY_LIMIT;

/** A new account's first days: smaller allowances, so a throwaway account is worth little. */
export const NEW_ACCOUNT_DAYS = 3;
export const NEW_ACCOUNT_LIMIT: Record<AiKind, number> = { chain: 20, hint: 40, essay: 2, fix: 30, translate: 30, vocab: 15 };

/** Accounts with no daily AI limit (user ids, not emails). Their uses are still counted. */
const UNLIMITED_USERS = new Set(['JBUjMdui1yeDaE5bnm7jLtarK5VRUNTI']);
const UNLIMITED = 100_000;
/** The daily limits that apply to this user. `unlimited`: admins and local development (quota.ts limitsOf). */
export const limitsFor = (userId: string, unlimited = false): Record<AiKind, number> =>
  unlimited || UNLIMITED_USERS.has(userId) ? Object.fromEntries(Object.keys(DAILY_LIMIT).map((k) => [k, UNLIMITED])) as Record<AiKind, number> : { ...DAILY_LIMIT };

/** Per-attempt time limit for each kind of call on the main route (ms). The browser gives up a little after two attempts. */
export const TIMEOUT_MS: Record<AiKind, number> = { chain: 95_000, hint: 70_000, essay: 150_000, fix: 120_000, translate: 45_000, vocab: 95_000 };
/**
 * With both Gemini keys and a paid key set, how long the free Gemini models get before the paid route answers instead
 * (free + paid stays under the browser's wait, features/shared/ai/request.ts). From production (ai_model_use, Nov 2026):
 * 3 Flash answers in about 10 s on average, so these leave room for a second model when the first is used up or stuck.
 */
export const FREE_MS: Record<AiKind, number> = { chain: 60_000, hint: 15_000, essay: 120_000, fix: 90_000, translate: 20_000, vocab: 40_000 };

/** How long GLM (the cheap route, providers/glm.ts) gets per kind (tested 3/12/2026: Gợi ý 2–3 s, Kiểm tra 3–9 s, a whole guided plan 15–20 s). */
export const BUDGET_MS: Record<AiKind, number> = { hint: 20_000, chain: 30_000, fix: 45_000, translate: 15_000, vocab: 25_000, essay: 60_000 };

/** The Vietnam calendar day (YYYY-MM-DD), `ago` days back. */
export const vnDay = (ago = 0) => new Date(Date.now() + 7 * 3600_000 - ago * 86_400_000).toISOString().slice(0, 10);
