'use client';

import type { VocabSkillId } from '@/core/vocab/nav';
import { VocabBuilder } from './VocabBuilder';

/** One of Từ vựng's pages; the level comes from the path (/vocab/<skill>/<topic>). */
export function VocabPage({ skill, topic }: { skill: VocabSkillId | null; topic: string | null }) {
  return <div style={{ height: '100%', background: '#fff' }}><VocabBuilder skillId={skill} topicId={topic} /></div>;
}
