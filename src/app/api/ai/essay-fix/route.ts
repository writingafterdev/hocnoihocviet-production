import { aiFixCheck, aiFixHelp, aiSameCore, type PlanTask } from '@/lib/ai/essay-fix';
import { readAiRequest } from '@/lib/ai/http';
import { inChallenge } from '@/lib/ai/in-challenge';
import { aiReply, fail } from '@/lib/http';
import type { Chain } from '@/core/chain/types';

const text = (x: unknown, max: number): x is string => typeof x === 'string' && x.length <= max;
const validTask = (t: unknown): t is PlanTask => {
  const x = t as PlanTask;
  return !!x && text(x.sectionId, 100) && ['tr', 'cc', 'lr', 'gra'].includes(x.criterion) && text(x.quote, 600) && text(x.title, 160) && Array.isArray(x.ask) && x.ask.length <= 3 && x.ask.every((q) => text(q, 400)) && text(x.starter, 200) && text(x.aim, 800) && (x.model === undefined || text(x.model, 800)) && (x.vi === undefined || text(x.vi, 800));
};

/** The fix round. action "check": is one fix solved in the edited paragraph; "help": collocations and sentence frames for the next sentence, on demand. Each takes one "fix" use. */
export async function POST(request: Request) {
  const r = await readAiRequest<{ promptId: string; chains: Chain[]; stance: string; action: string } & Record<string, unknown>>(request);
  if (r instanceof Response) return r;
  const b = r.body;
  return aiReply('essay-fix/' + String(b.action), r.userId, () => inChallenge(r.userId, r.prompt.id, () => {
    if (b.action === 'check') {
      if (!validTask(b.task) || !text(b.before, 8000) || !text(b.after, 8000)) return fail('invalid', 400);
      const chain = b.chains.find((c) => c.id === (b.task as PlanTask).sectionId) || null;
      return aiFixCheck(r.userId, r.prompt, chain, b.task, b.before as string, b.after as string);
    }
    if (b.action === 'same') {
      if (!text(b.old, 1500) || !text(b.sample, 800) || !text(b.why, 800) || !text(b.mine, 1000) || !b.mine.trim() || !text(b.paragraph, 8000)) return fail('invalid', 400);
      return aiSameCore(r.userId, r.prompt, { old: b.old, sample: b.sample, why: b.why, mine: b.mine.trim(), paragraph: b.paragraph });
    }
    if (b.action === 'help') {
      if (!validTask(b.task) || !text(b.paragraph, 8000)) return fail('invalid', 400);
      return aiFixHelp(r.userId, r.prompt, b.task, b.paragraph as string);
    }
    return fail('invalid', 400);
  }));
}
