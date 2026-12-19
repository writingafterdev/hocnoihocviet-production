import { aiExplainChanges, aiLengthen, type ChangeIn, type LengthenSection } from '@/lib/ai/essay-extra';
import { AiError } from '@/lib/ai/errors';
import { isFreeAccount } from '@/lib/ai/quota';
import { aiReply, fail, readJson } from '@/lib/http';

const s = (v: unknown, n: number) => String(typeof v === 'string' ? v : '').slice(0, n);

/**
 * Two small helpers of "Chấm theo 5 tầng" (Pro only): `lengthen` adds sentences until an essay that finished every layer reaches the minimum
 * length; `explain` says in a few words what changed between the first and the last version at each place that changed.
 */
export async function POST(request: Request) {
  const r = await readJson<{ kind?: unknown; prompt?: unknown; sections?: unknown; need?: unknown; changes?: unknown }>(request, { maxBytes: 80 * 1024 });
  if (r instanceof Response) return r;
  if (r.body.kind === 'lengthen') {
    if (!Array.isArray(r.body.sections) || !r.body.sections.length) return fail('invalid', 400);
    const sections: LengthenSection[] = (r.body.sections as Record<string, unknown>[]).slice(0, 8).map((x) => ({ id: s(x?.id, 40), label: s(x?.label, 80), text: s(x?.text, 3000) })).filter((x) => x.id && x.text);
    const need = Math.min(150, Math.max(5, Math.round(Number(r.body.need) || 0)));
    if (!sections.length) return fail('invalid', 400);
    return aiReply('essay-extra', r.user.id, async () => {
      if (await isFreeAccount(r.user.id)) throw new AiError('limit', 'recap');
      return aiLengthen(r.user.id, s(r.body.prompt, 800), sections, need);
    });
  }
  if (r.body.kind === 'explain') {
    if (!Array.isArray(r.body.changes) || !r.body.changes.length) return fail('invalid', 400);
    const changes: ChangeIn[] = (r.body.changes as Record<string, unknown>[]).slice(0, 30).map((c) => ({
      i: Math.round(Number(c?.i)), before: s(c?.before, 700), after: s(c?.after, 700),
      labels: Array.isArray(c?.labels) ? (c.labels as unknown[]).slice(0, 3).map((l) => s(l, 100)).filter(Boolean) : [],
    })).filter((c) => Number.isFinite(c.i) && (c.before || c.after));
    if (!changes.length) return fail('invalid', 400);
    return aiReply('essay-extra', r.user.id, async () => {
      if (await isFreeAccount(r.user.id)) throw new AiError('limit', 'recap');
      return aiExplainChanges(r.user.id, changes);
    });
  }
  return fail('invalid', 400);
}
