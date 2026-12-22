import { STEP_MAX } from '@/core/chain/limits';
import { getUser } from '@/lib/auth';
import { findMbxPrompt } from '@/content/missbacxiu';
import { findDrillStatement } from '@/content/drill';
import type { DrillErr } from '@/core/drill/attempts';
import { addDrillAttempt, listDrillAttempts, setDrillParagraph } from '@/lib/db/drill';
import { fail, json, readJson } from '@/lib/http';

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const errsOf = (v: unknown): DrillErr[] => (Array.isArray(v) ? v.slice(0, 24).map((e) => ({ where: str(e?.where, 40), label: str(e?.label, 80), quote: str(e?.quote, 600), fix: str(e?.fix, 600) })).filter((e) => e.label) : []);

/** The student's attempts, newest first. */
export async function GET(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  return json({ list: await listDrillAttempts(user.id) });
}

/** { statementId, steps, errs } → a new attempt (its mạch ý just passed Kiểm tra); returns its id. */
export async function POST(request: Request) {
  const r = await readJson<{ statementId?: unknown; steps?: unknown; errs?: unknown }>(request);
  if (r instanceof Response) return r;
  const sid = str(r.body.statementId, 80);
  // A Phát triển ý statement (ours or a chain of her macros), or one of missbacxiu's prompts done in Nghĩ ý.
  if (!findDrillStatement(sid) && !findMbxPrompt(sid)) return fail('invalid', 400);
  const steps = Array.isArray(r.body.steps) ? r.body.steps.slice(0, 12).map((x) => str(x, STEP_MAX)).filter(Boolean) : [];
  return json({ id: await addDrillAttempt(r.user.id, sid, steps, errsOf(r.body.errs)) });
}

/** { id, paragraph, paraErrs } → the paragraph written from that mạch ý and its review's comments (the first review only). */
export async function PATCH(request: Request) {
  const r = await readJson<{ id?: unknown; paragraph?: unknown; paraErrs?: unknown }>(request);
  if (r instanceof Response) return r;
  const id = str(r.body.id, 60), paragraph = str(r.body.paragraph, 6000);
  if (!id || !paragraph.trim()) return fail('invalid', 400);
  await setDrillParagraph(r.user.id, id, paragraph, errsOf(r.body.paraErrs));
  return json({ ok: true });
}
