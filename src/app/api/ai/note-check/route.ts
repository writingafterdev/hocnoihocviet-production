import { aiNoteCheck, type ChainNote } from '@/lib/ai/chain-coach';
import { coachRoute } from '@/lib/ai/http';
import { fail } from '@/lib/http';

function readNote(x: unknown): ChainNote | null {
  const n = x as { type?: unknown; at?: unknown; text?: unknown; fix?: unknown } | null;
  if (!n || !(n.type === 'jump' || n.type === 'trait' || n.type === 'detail') || !Number.isInteger(n.at) || typeof n.text !== 'string' || n.text.length > 1000) return null;
  return { type: n.type, at: n.at as number, text: n.text, fix: typeof n.fix === 'string' ? n.fix.slice(0, 1000) : '' };
}

/** Enter on a step that had a note: is that one note resolved now (fixed, or what is still missing)? */
export const POST = coachRoute('note-check', (r) => {
  const note = readNote(r.body.note);
  if (!note) return fail('bad_request', 400);
  return aiNoteCheck(r.userId, r.prompt, r.chain, note);
});
