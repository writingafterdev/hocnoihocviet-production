import { inChallenge } from './in-challenge';
/** Reading the coaching requests: a known prompt plus one chain (Gợi ý, Kiểm tra…) or all the chains (plans, grading). */
import { macroCoachPrompt, macroPrompt } from '@/content/macros';
import { findMbxPrompt } from '@/content/missbacxiu';
import { findPrompt, type Prompt } from '@/content/prompts';
import { aiReply, fail, readJson } from '@/lib/http';
import { validChains } from '@/lib/ai/describe';
import type { Chain } from '@/core/chain/types';
import { readChain, type ChainIn } from './chain-coach';
import { isBuyerUser } from '@/lib/pro/buyer';
import { challengeBox } from '@/lib/db/challenge';

/**
 * A chain of macro B or C of the document is only for people who bought it; every other prompt is open here. A box of the student's own
 * Thử thách is open too (its first box is a chain of B1), for that chain only: `ends` holds the start and end of each chain sent.
 */
async function lockedPrompt(userId: string, id: string, ends: [string, string][]) {
  if (!/^mac-[BC]/.test(id) || (await isBuyerUser(userId))) return false;
  const boxes = await Promise.all(ends.map(([start, end]) => challengeBox(userId, id, start, end).catch(() => null)));
  return !boxes.length || boxes.some((b) => !b);
}

/** A prompt by id: one from the library, one of missbacxiu's ("mbx-…", Nghĩ ý), which the coach reads by its text only, or one of her macros ("mac-A1", Phát triển ý). */
export function coachPrompt(id: string): Prompt | null {
  if (id.startsWith('mac-')) return macroPrompt(id);
  if (!id.startsWith('mbx-')) return findPrompt(id);
  const p = findMbxPrompt(id);
  return p ? { id: p.id, text: p.text, questions: [], task: 'task2', category: 'Causes, Problems and Solutions', topic: 'Other Topics', source: 'missbacxiu', reqs: [], driver: '', stakeholders: [], exams: [] } : null;
}

export interface CoachRequest { userId: string; prompt: Prompt; chain: ChainIn; body: Record<string, unknown> }

/** Signed-in user + a known prompt + one valid chain; or the error response. */
export async function readCoachRequest(request: Request): Promise<CoachRequest | Response> {
  const r = await readJson(request, { maxBytes: 120 * 1024 });
  if (r instanceof Response) return r;
  const chain = readChain(r.body.chain);
  const id = typeof r.body.promptId === 'string' ? r.body.promptId : '';
  // A chain of missbacxiu's: the coach also gets her own chain for this statement.
  const prompt = id.startsWith('mac-') && chain ? macroCoachPrompt(id, chain.start, chain.end) : id ? coachPrompt(id) : null;
  if (!prompt || !chain) return fail('invalid', 400);
  if (await lockedPrompt(r.user.id, id, [[chain.start, chain.end]])) return fail('locked', 403);
  return { userId: r.user.id, prompt, chain, body: r.body };
}

/** A route on one chain: reads the request, then answers with what `run` returns (or a Response from it, e.g. a 400). */
export const coachRoute = (route: string, run: (r: CoachRequest) => unknown) => async (request: Request) => {
  const r = await readCoachRequest(request);
  if (r instanceof Response) return r;
  return aiReply(route, r.userId, () => inChallenge(r.userId, r.prompt.id, () => run(r)));
};

/** Signed-in user + parsed, size-checked body with a known prompt and valid chains; or the error response. */
export async function readAiRequest<T extends { promptId: string; chains: Chain[]; stance: string }>(request: Request): Promise<{ userId: string; prompt: Prompt; body: T } | Response> {
  const r = await readJson<T>(request);
  if (r instanceof Response) return r;
  const body = r.body;
  // A library prompt, or one of missbacxiu's (Nghĩ ý's paragraph: guided sentences, comments, fixes).
  const prompt = typeof body.promptId === 'string' ? coachPrompt(body.promptId) : null;
  if (!prompt || !validChains(body.chains) || typeof (body.stance ?? '') !== 'string') return fail('invalid', 400);
  body.stance = (body.stance || '').slice(0, 2000);
  const ends = body.chains.map((c): [string, string] => [c.steps[0] || '', c.steps[c.steps.length - 1] || '']);
  if (await lockedPrompt(r.user.id, prompt.id, ends)) return fail('locked', 403);
  return { userId: r.user.id, prompt, body };
}
