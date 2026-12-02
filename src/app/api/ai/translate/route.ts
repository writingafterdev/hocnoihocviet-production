import { aiTranslate, MAX_CHARS, type Direction } from '@/lib/ai/translate';
import { aiReply, fail, readJson } from '@/lib/http';
import { isSkill } from '@/lib/vocab-topics';

/** The translator (Việt ⇄ Anh): { text, dir, skill? } → the translation. One "translate" use. */
export async function POST(request: Request) {
  const r = await readJson<{ text?: unknown; dir?: unknown; skill?: unknown }>(request);
  if (r instanceof Response) return r;
  const { user, body } = r;
  const dir = body.dir === 'vi-en' || body.dir === 'en-vi' ? (body.dir as Direction) : null;
  // Drop control characters (keep line breaks) before anything reaches the model.
  const text = typeof body.text === 'string' ? body.text.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '').trim() : '';
  const skill = body.skill === undefined ? 'task2' : body.skill;
  if (!dir || !text || text.length > MAX_CHARS || !isSkill(skill)) return fail('invalid', 400);
  return aiReply('translate', user.id, () => aiTranslate(user.id, text, dir, skill));
}
