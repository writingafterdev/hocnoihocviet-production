import { challengeAiScope } from '../db/challenge';
import { runExempt } from './scope';

/** Runs an AI job for a prompt: inside the student's own Thử thách / Dùng thử it takes nothing from the allowance, anywhere else it counts as usual. */
export async function inChallenge<T>(userId: string, promptId: string, job: () => T): Promise<Awaited<T>> {
  const inside = await challengeAiScope(userId, promptId).catch(() => false);
  return await (inside ? runExempt(job) : job());
}
