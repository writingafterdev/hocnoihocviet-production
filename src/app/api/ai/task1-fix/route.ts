import { findTask1Prompt } from '@/content/task1';
import { aiReply, fail, readJson } from '@/lib/http';
import { aiTask1FixCheck, aiTask1Notes, aiTask1Regroup, aiTask1Words, type T1FixTask } from '@/lib/ai/task1';

const text = (x: unknown, max: number) => typeof x === 'string' && x.length <= max;
const CRITS = ['ta', 'cc', 'lr', 'gra'];
const paras = (p: unknown): p is string[] => Array.isArray(p) && p.length >= 1 && p.length <= 10 && p.every((t) => text(t, 4000));

/**
 * Task 1 Sửa bài. action "check": is one comment fixed in the edited paragraph; "better": the TA and CC comments;
 * "words": the sentences to write again for vocabulary and grammar;
 * "regroup": are the body paragraphs written again grouped as planned.
 */
export async function POST(request: Request) {
  const r = await readJson(request, { admin: true });
  if (r instanceof Response) return r;
  const { user, body: b } = r;
  const pr = typeof b.promptId === 'string' ? findTask1Prompt(b.promptId) : null;
  if (!pr) return fail('invalid', 400);
  return aiReply('task1-fix/' + String(b.action), user.id, () => {
    if (b.action === 'check') {
      const t = b.task as T1FixTask;
      if (!t || !CRITS.includes(t.crit) || !text(t.label, 100) || !text(t.text, 800) || !text(t.how, 400) || !text(t.quote, 600) || !text(b.before, 4000) || !text(b.after, 4000)) return fail('invalid', 400);
      return aiTask1FixCheck(user.id, pr, t, b.before as string, b.after as string);
    }
    if (b.action === 'regroup') {
      const bodies = b.bodies as { name: string; aim: string; steps: string[] }[], written = b.written;
      if (!paras(written) || !Array.isArray(bodies) || bodies.length !== written.length || !bodies.every((x) => x && text(x.name, 90) && text(x.aim, 240) && Array.isArray(x.steps) && x.steps.length <= 6 && x.steps.every((t) => text(t, 160)))) return fail('invalid', 400);
      return aiTask1Regroup(user.id, pr, bodies, written);
    }
    if (b.action === 'better' || b.action === 'words') {
      const sample = typeof b.sample === 'string' ? b.sample.slice(0, 4000) : '';
      if (!paras(b.paragraphs)) return fail('invalid', 400);
      return b.action === 'better' ? aiTask1Notes(user.id, pr, b.paragraphs, sample) : aiTask1Words(user.id, pr, b.paragraphs, sample);
    }
    return fail('invalid', 400);
  });
}
