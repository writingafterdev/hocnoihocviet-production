import { STEP_MAX } from '@/core/chain/limits';
import { aiChainCheck, NOTE_TYPES, type NoteType, type PrevCheck } from '@/lib/ai/chain-coach';
import { AiError } from '@/lib/ai/errors';
import { coachRoute } from '@/lib/ai/http';
import { keepSubmission } from '@/lib/db/submissions';
import { challengeBox, logChallengeCheck, passBox, stopsBox, takeChallengeCheck } from '@/lib/db/challenge';

/** The last check's steps and notes, when the browser sends them with "Kiểm tra lại"; anything malformed is ignored. */
function readPrev(x: unknown): PrevCheck | null {
  const p = x as { steps?: unknown; notes?: unknown } | null;
  if (!p || !Array.isArray(p.steps) || !Array.isArray(p.notes) || p.steps.length > 12 || p.notes.length > 20) return null;
  const steps = p.steps.filter((s): s is string => typeof s === 'string' && s.length <= STEP_MAX);
  const notes = p.notes.map((n) => n as { type?: unknown; at?: unknown; text?: unknown; fix?: unknown })
    .filter((n) => NOTE_TYPES.includes(n.type as NoteType) && Number.isInteger(n.at) && typeof n.text === 'string' && n.text.length <= 1000)
    .map((n) => ({ type: n.type as NoteType, at: n.at as number, text: n.text as string, fix: typeof n.fix === 'string' ? n.fix.slice(0, 1000) : '' }));
  return steps.length === p.steps.length && notes.length ? { steps, notes } : null;
}

/**
 * "Kiểm tra": logical jumps, and where a stakeholder trait or a detail would help, linked to positions in the chain.
 * With `prev` ("Kiểm tra lại" after an edit) it is the quick recheck of those notes only.
 */
export const POST = coachRoute('chain-check', async (r) => {
  const trusted = Array.isArray(r.body.trusted) ? r.body.trusted.filter((i): i is number => Number.isInteger(i)).slice(0, 12) : [];
  const prev = readPrev(r.body.prev);
  // A box of the student's Thử thách: its first Kiểm tra doesn't take one of the free plan's weekly mạch ý, and the box counts as done when a check comes back without a note that stops it.
  const box = await challengeBox(r.userId, r.prompt.id, r.chain.start, r.chain.end).catch(() => null);
  const free = !!box && !prev && (await takeChallengeCheck(r.userId).catch(() => false));
  const started = Date.now();
  // Every check is kept as sent, with what the AI said (Quản trị → Học viên): a mạch ý that doesn't pass is saved nowhere else.
  const sent = { sentence: r.chain.sentence || '', start: r.chain.start, end: r.chain.end, steps: r.chain.steps };
  let out;
  try { out = await aiChainCheck(r.userId, r.prompt, r.chain, prev, trusted, !free); }
  catch (e) {
    if (box) await logChallengeCheck(r.userId, box, { first: free, ms: Date.now() - started, types: [], passed: false, error: e instanceof AiError ? e.code : 'upstream' });
    await keepSubmission(r.userId, 'chain', r.prompt.id, { ...sent, error: e instanceof AiError ? e.code : 'upstream' });
    throw e;
  }
  await keepSubmission(r.userId, 'chain', r.prompt.id, { ...sent, notes: out.notes, good: out.good });
  // The box counts as done unless a note still stops it (a jump, a repeat or an overclaim); a hint about a trait or a detail is advice, not a block.
  const types = out.notes.map((n) => n.type);
  const passed = !!box && !stopsBox(types);
  if (box && passed) await passBox(r.userId, box).catch(() => {});
  if (box) await logChallengeCheck(r.userId, box, { first: free, ms: Date.now() - started, types, passed });
  return out;
});
