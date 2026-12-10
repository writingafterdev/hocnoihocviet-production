import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getGoal } from './account';
import { HARD_IDS } from '@/features/onboarding/hard';

async function db() {
  return (await getCloudflareContext({ async: true })).env.DB;
}

export interface OnboardingState {
  /** A new account that has not finished the questions: the app sends it to /welcome. Accounts that already chose a band are never asked. */
  needs: boolean;
  /** What the student said they find hard (ids from HARD). */
  hard: string[];
  /** The questions are done and the tour on the home page has not been closed yet. */
  tour: boolean;
}

export async function getOnboarding(userId: string): Promise<OnboardingState> {
  const d = await db();
  let r: { hard: string | null; doneAt: number | null; tourAt: number | null } | null = null;
  try { r = await d.prepare('select hard, doneAt, tourAt from onboarding where userId = ?').bind(userId).first(); } catch { /* table missing: treat as never started */ }
  let hard: string[] = [];
  try { const v = JSON.parse(r?.hard || '[]'); if (Array.isArray(v)) hard = v.filter((x) => HARD_IDS.includes(x)); } catch { /* not JSON */ }
  const goal = await getGoal(userId);
  return { needs: !r?.doneAt && goal == null, hard, tour: !!r?.doneAt && !r.tourAt };
}

/** Keeps what the student answered; `done` and `tourDone` stamp the time once. */
export async function setOnboarding(userId: string, patch: { hard?: string[]; done?: boolean; tourDone?: boolean }) {
  const d = await db();
  const now = Date.now();
  await d.prepare('insert into onboarding (userId, hard, doneAt, tourAt) values (?, ?, ?, ?) on conflict (userId) do update set hard = coalesce(?, hard), doneAt = coalesce(doneAt, ?), tourAt = coalesce(tourAt, ?)')
    .bind(userId, JSON.stringify(patch.hard ?? []), patch.done ? now : null, patch.tourDone ? now : null,
      patch.hard ? JSON.stringify(patch.hard) : null, patch.done ? now : null, patch.tourDone ? now : null).run();
}
