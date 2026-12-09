import { aiEssayRecap, type RecapNoteIn } from '@/lib/ai/essay-recap';
import { AiError } from '@/lib/ai/errors';
import { isFreeAccount } from '@/lib/ai/quota';
import { aiReply, fail, readJson } from '@/lib/http';

const s = (v: unknown, n: number) => String(typeof v === 'string' ? v : '').slice(0, n);

/** "Tổng hợp những thứ cần nhớ" (Pro only): the comments of every grading of one essay (grouped by the browser) in, a short list of things to remember out. */
export async function POST(request: Request) {
  const r = await readJson<{ prompt?: unknown; notes?: unknown }>(request, { maxBytes: 80 * 1024 });
  if (r instanceof Response) return r;
  if (!Array.isArray(r.body.notes) || r.body.notes.length < 1) return fail('invalid', 400);
  const notes: RecapNoteIn[] = (r.body.notes as Record<string, unknown>[]).slice(0, 80).map((n) => ({
    crit: ['tr', 'cc', 'lr', 'gra'].includes(String(n?.crit)) ? String(n.crit) : 'lr', label: s(n?.label, 120), text: s(n?.text, 300), quote: s(n?.quote, 200), fix: s(n?.fix, 200),
    times: Math.min(20, Math.max(1, Math.round(Number(n?.times) || 1))),
  })).filter((n) => n.label || n.text);
  if (!notes.length) return fail('invalid', 400);
  return aiReply('essay-recap', r.user.id, async () => {
    if (await isFreeAccount(r.user.id)) throw new AiError('limit', 'recap');
    return aiEssayRecap(r.user.id, s(r.body.prompt, 800), notes);
  });
}
