import { TOPICS_TASK2 } from '@/content/prompts';

export const VOCAB_SKILLS = ['task2', 'task1'] as const;
export type VocabSkillId = (typeof VOCAB_SKILLS)[number];
export const OTHER_TOPIC = 'Other Topics';

/** Topics a saved phrase can be filed under, per skill. Task 2 uses the prompt library's topics. */
export const topicsFor = (skill: VocabSkillId): readonly string[] => (skill === 'task2' ? TOPICS_TASK2 : [OTHER_TOPIC]);
export const isSkill = (x: unknown): x is VocabSkillId => typeof x === 'string' && (VOCAB_SKILLS as readonly string[]).includes(x);
/** The topic if it is one of the skill's topics; otherwise "Other Topics". */
export const cleanTopic = (skill: VocabSkillId, topic: unknown) => (typeof topic === 'string' && topicsFor(skill).includes(topic) ? topic : OTHER_TOPIC);

/** Where a built-in phrase goes when the student saves it: the prompt library topic closest to its vocab topic. */
const FILE_UNDER: Record<string, string> = {
  education: 'Education', environment: 'Environment', work: 'Work and Careers', government: 'Government & Criminal Justice',
  technology: 'Science and Technology', health: 'Health', food: 'Other Topics', media: 'Society and Culture',
  entertainment: 'Entertainment', society: 'Society and Culture', economics: 'Economics', travel: 'Travel and Transportation', cities: 'Society and Culture',
};
export const fileUnder = (skill: VocabSkillId, vocabTopicId: string) => cleanTopic(skill, skill === 'task2' ? FILE_UNDER[vocabTopicId] : OTHER_TOPIC);
