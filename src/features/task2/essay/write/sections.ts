import type { EssaySection } from '@/features/task2/grading/scoring';
import type { Chain } from '@/core/chain/types';

/** The essay's paragraphs: Mở bài, one Thân bài per chain, Kết bài. */
export function sectionsFor(chains: Chain[]): EssaySection[] {
  return [
    { id: 'intro', label: 'Mở bài', guide: '40–55 từ', placeholder: 'Nhắc lại đề bằng lời của bạn, rồi nêu lập trường hoặc câu trả lời.' },
    ...chains.map((c, i) => ({ id: c.id, label: 'Thân bài ' + (i + 1), guide: chains.length >= 3 ? '65–80 từ' : '85–100 từ', placeholder: 'Câu chủ đề, rồi đi theo mạch ý bên trái, lần lượt từng bước.' })),
    { id: 'conclusion', label: 'Kết bài', guide: '30–45 từ', placeholder: 'Nói lại câu trả lời và lý do chính.' },
  ];
}

const FREE_INTRO: EssaySection = { id: 'intro', label: 'Mở bài', guide: '40–55 từ', placeholder: 'Nhắc lại đề bằng lời của bạn, rồi nêu lập trường hoặc câu trả lời.' };
const FREE_END: EssaySection = { id: 'conclusion', label: 'Kết bài', guide: '30–45 từ', placeholder: 'Nói lại câu trả lời và lý do chính.' };

/** The bodies of a Tự viết essay as they are stored: body1, body2, … (one per paragraph of the single "Thân bài" box). */
export const bodyIds = (drafts: Record<string, string>) => {
  const ids: string[] = [];
  while (drafts['body' + (ids.length + 1)] !== undefined) ids.push('body' + (ids.length + 1));
  return ids;
};
/** The single "Thân bài" box's text: the stored bodies, one paragraph each (a new line starts a new paragraph). */
export const bodiesText = (drafts: Record<string, string>) => bodyIds(drafts).map((id) => drafts[id]).join('\n');
/** The drafts after the "Thân bài" box changed: its paragraphs (split on new lines) become body1, body2, … */
export const withBodies = (drafts: Record<string, string>, text: string) => {
  const next = Object.fromEntries(Object.entries(drafts).filter(([k]) => !/^body\d+$/.test(k)));
  text.split('\n').forEach((t, i) => { next['body' + (i + 1)] = t; });
  return next;
};

/**
 * Tự viết has no chains to follow: Mở bài, then one box for all the bodies, then Kết bài. The graded essay has one Thân bài per
 * paragraph written in that box (an empty trailing paragraph is not one).
 */
export function freeSectionsFor(drafts: Record<string, string>): EssaySection[] {
  const filled = bodyIds(drafts).filter((id) => (drafts[id] || '').trim());
  const ids = filled.length ? filled : ['body1'];
  return [FREE_INTRO, ...ids.map((id, i) => ({ id, label: 'Thân bài ' + (i + 1), guide: '85–100 từ', placeholder: 'Câu chủ đề, rồi giải thích từng bước cho tới kết quả.' })), FREE_END];
}
