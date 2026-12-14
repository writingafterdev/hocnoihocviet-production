import { aiChainCheck, NOTE_TYPES, type NoteType, type PrevCheck } from '@/lib/ai/chain-coach';
import { coachRoute } from '@/lib/ai/http';
import { challengeBox, passBox, takeChallengeCheck } from '@/lib/db/challenge';

/** The last check's steps and notes, when the browser sends them with "Kiểm tra lại"; anything malformed is ignored. */
function readPrev(x: unknown): PrevCheck | null {
  const p = x as { steps?: unknown; notes?: unknown } | null;
  if (!p || !Array.isArray(p.steps) || !Array.isArray(p.notes) || p.steps.length > 12 || p.notes.length > 20) return null;
  const steps = p.steps.filter((s): s is string => typeof s === 'string' && s.length <= 600);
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
  // A box of the student's Thử thách: its first Kiểm tra doesn't take one of the free plan's weekly mạch ý, and the box counts as done only when a check comes back clean.
  const box = await challengeBox(r.userId, r.prompt.id, r.chain.start, r.chain.end).catch(() => null);
  const free = !!box && !prev && (await takeChallengeCheck(r.userId).catch(() => false));
  const out = await aiChainCheck(r.userId, r.prompt, r.chain, prev, trusted, !free);
  if (box && out.notes.length === 0) await passBox(r.userId, box).catch(() => {});
  return out;
});
