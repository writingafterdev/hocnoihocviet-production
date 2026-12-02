import { VB_SKILLS } from '@/features/vocab/data';
import { aiVocabParagraph } from '@/lib/ai/vocab-paragraph';
import { aiReply, fail, readJson } from '@/lib/http';

/** { skillId, topicId | 'saved', phrases: [...] } → a practice paragraph using those phrases. */
export async function POST(request: Request) {
  const r = await readJson<{ skillId?: unknown; topicId?: unknown; phrases?: unknown }>(request);
  if (r instanceof Response) return r;
  const { user, body } = r;
  const skill = VB_SKILLS.find((s) => s.id === body.skillId);
  if (!skill) return fail('invalid', 400);
  const topic = skill.topics.find((t) => t.id === body.topicId) || null;
  // Only phrases from this skill's sets are accepted; that is all the model ever sees from the student.
  const allowed = new Set(skill.topics.flatMap((t) => t.items.map((i) => i.en)));
  const phrases = Array.isArray(body.phrases) ? [...new Set(body.phrases.filter((p): p is string => typeof p === 'string' && allowed.has(p)))] : [];
  if (phrases.length < 1 || phrases.length > 6) return fail('invalid', 400);
  return aiReply('vocab-paragraph', user.id, async () => ({ sample: await aiVocabParagraph(user.id, skill, topic, phrases) }));
}
