import type { VocabSkillId } from './nav';

/** Phrases another page (Trang chủ) sends to a Từ vựng topic to be practised at once: that page picks them up as it opens. Browser memory only. */
export interface VocabHandoff { skill: VocabSkillId; topic: string; phrases: string[] }
let waiting: VocabHandoff | null = null;
export const handVocab = (h: VocabHandoff) => { waiting = h; };
/** The phrases waiting for this topic, once; anything meant for another topic is dropped. */
export function takeVocab(skill: string | null, topic: string | null): string[] | null {
  const h = waiting;
  waiting = null;
  return h && h.skill === skill && h.topic === topic ? h.phrases : null;
}
