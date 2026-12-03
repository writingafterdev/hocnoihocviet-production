/**
 * Từ vựng's levels and their names, light enough for the app frame's breadcrumbs (Từ vựng / Task 2 / Giáo dục):
 * the phrases themselves stay in data.ts. Pages: /vocab, /vocab/<skill>, /vocab/<skill>/<topic> (or /saved).
 */
export type VocabSkillId = 'task2' | 'task1';

export interface VocabTopicName { id: string; name: string; vi: string; general?: boolean }

export const VOCAB_TOPICS: Record<VocabSkillId, VocabTopicName[]> = {
  task2: [
    { id: 'general', name: 'General', vi: 'Chung', general: true },
    { id: 'education', name: 'Education', vi: 'Giáo dục' },
    { id: 'environment', name: 'Environment', vi: 'Môi trường' },
    { id: 'work', name: 'Work and Careers', vi: 'Công việc' },
    { id: 'government', name: 'Government and Law', vi: 'Chính phủ & Pháp luật' },
    { id: 'technology', name: 'Science and Technology', vi: 'Công nghệ & Khoa học' },
    { id: 'health', name: 'Health', vi: 'Sức khỏe' },
    { id: 'food', name: 'Food and Agriculture', vi: 'Thực phẩm & Nông nghiệp' },
    { id: 'media', name: 'Media and Advertising', vi: 'Truyền thông & Quảng cáo' },
    { id: 'entertainment', name: 'Arts, Sport and Culture', vi: 'Nghệ thuật & Thể thao' },
    { id: 'society', name: 'Family and Society', vi: 'Gia đình & Xã hội' },
    { id: 'economics', name: 'Economy', vi: 'Kinh tế' },
    { id: 'travel', name: 'Tourism and Transport', vi: 'Du lịch & Giao thông' },
    { id: 'cities', name: 'Cities and the Countryside', vi: 'Đô thị & Nông thôn' },
  ],
  task1: [
    { id: 'general', name: 'General', vi: 'Chung', general: true },
    { id: 'trends', name: 'Trends', vi: 'Mô tả xu hướng' },
    { id: 'comparison', name: 'Comparison', vi: 'So sánh số liệu' },
    { id: 'process', name: 'Process', vi: 'Quy trình' },
    { id: 'map', name: 'Maps', vi: 'Bản đồ' },
  ],
};

export const VOCAB_SKILL_LABEL: Record<VocabSkillId, string> = { task2: 'Task 2', task1: 'Task 1' };
export const SAVED_LABEL = 'Từ đã lưu';

export const isVocabSkill = (x: string | undefined): x is VocabSkillId => x === 'task2' || x === 'task1';

/** The name of a topic page ("Giáo dục", "Chung", "Từ đã lưu"), or null when the skill has no such topic. */
export function vocabTopicLabel(skill: VocabSkillId, topic: string): string | null {
  if (topic === 'saved') return SAVED_LABEL;
  const t = VOCAB_TOPICS[skill].find((x) => x.id === topic);
  return t ? t.vi : null;
}

export const vocabHref = (skill?: VocabSkillId, topic?: string) => '/vocab' + (skill ? '/' + skill + (topic ? '/' + topic : '') : '');

/** Breadcrumbs for a /vocab path: Từ vựng, then the skill, then the topic. Unknown parts are left off. */
export function vocabCrumbs(path: string): { label: string; href: string }[] {
  const [, , skill, topic] = path.split('/');
  const out = [{ label: 'Từ vựng', href: vocabHref() }];
  if (!isVocabSkill(skill)) return out;
  out.push({ label: VOCAB_SKILL_LABEL[skill], href: vocabHref(skill) });
  const name = topic ? vocabTopicLabel(skill, topic) : null;
  if (name) out.push({ label: name, href: vocabHref(skill, topic) });
  return out;
}
