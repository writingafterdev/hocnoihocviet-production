/**
 * Vocabulary sets. The phrases (bank/*.json) are the collocations that recur across many IELTS sample essays, sorted
 * by topic: a phrase spread over many topics is "Chung". Meanings, notes and examples are our own. Practice paragraphs
 * are written on demand from the phrases the student ticks.
 */
import type { GuidedSample } from '../task2/guided/data';
import T1_BANK from './bank/task1.json';
import T2_BANK from './bank/task2.json';

export interface VocabItem {
  en: string;
  ipa: string;
  pos: string;
  vi: string;
  /** "Hiểu sâu": usage notes in Vietnamese. */
  deep: string;
  colls: string[];
  ex: string[];
}

export interface VocabTopic {
  id: string;
  /** "Chung": words for any essay (Task 2) or any chart (Task 1), shown first. */
  general?: boolean;
  name: string;
  vi: string;
  ill?: string;
  items: VocabItem[];
  samples: GuidedSample[];
}

export type SkillIcon = 'pen' | 'chart' | 'message';

export interface VocabSkill {
  id: 'task2' | 'task1';
  pillar: string;
  soft: string;
  ill: string;
  icon: SkillIcon;
  eyebrow: string;
  title: string;
  desc: string;
  topics: VocabTopic[];
}

const VB_T2_TOPICS: VocabTopic[] = [
  { id: 'general', general: true, name: 'General', vi: 'Chung', items: T2_BANK.general, samples: [] },
  { id: 'education', name: 'Education', vi: 'Giáo dục', items: T2_BANK.education, samples: [] },
  { id: 'environment', name: 'Environment', vi: 'Môi trường', items: T2_BANK.environment, samples: [] },
  { id: 'work', name: 'Work and Careers', vi: 'Công việc', items: T2_BANK.work, samples: [] },
  { id: 'government', name: 'Government and Law', vi: 'Chính phủ & Pháp luật', items: T2_BANK.government, samples: [] },
  { id: 'technology', name: 'Science and Technology', vi: 'Công nghệ & Khoa học', items: T2_BANK.technology, samples: [] },
  { id: 'health', name: 'Health', vi: 'Sức khỏe', items: T2_BANK.health, samples: [] },
  { id: 'food', name: 'Food and Agriculture', vi: 'Thực phẩm & Nông nghiệp', items: T2_BANK.food, samples: [] },
  { id: 'media', name: 'Media and Advertising', vi: 'Truyền thông & Quảng cáo', items: T2_BANK.media, samples: [] },
  { id: 'entertainment', name: 'Arts, Sport and Culture', vi: 'Nghệ thuật & Thể thao', items: T2_BANK.entertainment, samples: [] },
  { id: 'society', name: 'Family and Society', vi: 'Gia đình & Xã hội', items: T2_BANK.society, samples: [] },
  { id: 'economics', name: 'Economy', vi: 'Kinh tế', items: T2_BANK.economics, samples: [] },
  { id: 'travel', name: 'Tourism and Transport', vi: 'Du lịch & Giao thông', items: T2_BANK.travel, samples: [] },
  { id: 'cities', name: 'Cities and the Countryside', vi: 'Đô thị & Nông thôn', items: T2_BANK.cities, samples: [] },
];

const VB_T1_TOPICS: VocabTopic[] = [
  { id: 'general', general: true, name: 'General', vi: 'Chung', items: T1_BANK.general, samples: [] },
  { id: 'trends', name: 'Trends', vi: 'Mô tả xu hướng', items: T1_BANK.trends, samples: [] },
  { id: 'comparison', name: 'Comparison', vi: 'So sánh số liệu', items: T1_BANK.comparison, samples: [] },
  { id: 'process', name: 'Process', vi: 'Quy trình', items: T1_BANK.process, samples: [] },
  { id: 'map', name: 'Maps', vi: 'Bản đồ', items: T1_BANK.map, samples: [] },
];

export const VB_SKILLS: VocabSkill[] = [
  { id: 'task2', pillar: '#FFF0EB', soft: '#FFF0EB', ill: '/illustrations/person-typing-essay-on-laptop-digital-writing-or-blogging.svg', icon: 'pen', eyebrow: 'Writing Task 2', title: 'Từ vựng Task 2', desc: 'Từ và collocation theo chủ đề nghị luận: giáo dục, môi trường, công nghệ…', topics: VB_T2_TOPICS },
  { id: 'task1', pillar: '#EEF3FC', soft: '#EEF3FC', ill: '/illustrations/hands-holding-different-charts.svg', icon: 'chart', eyebrow: 'Writing Task 1', title: 'Từ vựng Task 1', desc: 'Ngôn ngữ mô tả xu hướng, so sánh số liệu, quy trình và bản đồ.', topics: VB_T1_TOPICS },
];

/**
 * Theme of each phrase inside its topic, so many ticked phrases can be split into paragraphs that belong
 * together without an AI call. New phrases need a theme here (a classifier could suggest one at import time).
 */
const THEME_OF = new Map<string, string>();

/** The themes a skill's phrases are grouped by: its topics ("Chung", "Giáo dục"…), the label set a classifier chooses from. */
export function themesFor(skill: VocabSkill): string[] {
  return skill.topics.map((t) => (t.general ? 'Chung' : t.vi));
}

export interface VocabGroup { name: string; phrases: string[] }
export const GROUP_MAX = 6;

/**
 * Splits ticked phrases into paragraph-sized groups (≤ GROUP_MAX) of the same theme, in topic order.
 * Small groups (< 3) are merged with a neighbour from the same topic when they fit together.
 */
export function groupPhrases(skill: VocabSkill, phrases: string[], themeOf: (phrase: string) => string | undefined = (p) => THEME_OF.get(p)): VocabGroup[] {
  if (phrases.length <= GROUP_MAX) return [{ name: '', phrases }];
  const groups: (VocabGroup & { topic: string })[] = [];
  skill.topics.forEach((t) => {
    const mine = t.items.map((i) => i.en).filter((p) => phrases.includes(p));
    const byTheme = new Map<string, string[]>();
    mine.forEach((p) => { const th = themeOf(p) || THEME_OF.get(p) || t.vi; byTheme.set(th, [...(byTheme.get(th) || []), p]); });
    byTheme.forEach((ps, name) => {
      // Split an oversized theme evenly, e.g. 8 → 4 + 4 rather than 6 + 2.
      const n = Math.ceil(ps.length / GROUP_MAX), size = Math.ceil(ps.length / n);
      for (let i = 0; i < ps.length; i += size) groups.push({ name, topic: t.id, phrases: ps.slice(i, i + size) });
    });
  });
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i];
    if (g.phrases.length >= 3) continue;
    const near = [groups[i - 1], groups[i + 1]].filter((x) => x && x.topic === g.topic && x.phrases.length + g.phrases.length <= GROUP_MAX)
      .sort((a, b) => a.phrases.length - b.phrases.length)[0];
    if (near) {
      const before = groups.indexOf(near) < i;
      near.phrases = before ? [...near.phrases, ...g.phrases] : [...g.phrases, ...near.phrases];
      near.name = before ? near.name + ' · ' + g.name : g.name + ' · ' + near.name;
      groups.splice(i, 1); i--;
    }
  }
  return groups.map(({ name, phrases: ps }) => ({ name, phrases: ps }));
}
