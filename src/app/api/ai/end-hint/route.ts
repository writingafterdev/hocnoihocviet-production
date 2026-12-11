import { aiEndHint } from '@/lib/ai/end-hint';
import { coachRoute } from '@/lib/ai/http';

/** ① Dựng mạch, "Gợi ý" on the end the student writes. */
export const POST = coachRoute('end-hint', (r) => {
  const which = r.body.which === 'end' ? 'end' : 'start';
  const role = typeof r.body.role === 'string' ? r.body.role.slice(0, 700) : '';
  return aiEndHint(r.userId, r.prompt, r.chain, which, role);
});
