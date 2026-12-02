import type { EssaySection } from '../../desk/scoring';
import type { Chain } from '../../chainlab/types';

/** The essay's paragraphs: Mở bài, one Thân bài per chain, Kết bài. */
export function sectionsFor(chains: Chain[]): EssaySection[] {
  return [
    { id: 'intro', label: 'Mở bài', guide: '40–55 từ', placeholder: 'Nhắc lại đề bằng lời của bạn, rồi nêu lập trường hoặc câu trả lời.' },
    ...chains.map((c, i) => ({ id: c.id, label: 'Thân bài ' + (i + 1), guide: chains.length >= 3 ? '65–80 từ' : '85–100 từ', placeholder: 'Câu chủ đề, rồi đi theo mạch ý bên trái, lần lượt từng bước.' })),
    { id: 'conclusion', label: 'Kết bài', guide: '30–45 từ', placeholder: 'Nói lại câu trả lời và lý do chính.' },
  ];
}

/** Tự viết has no chains to follow: a fixed four-paragraph essay. */
export const FREE_SECTIONS: EssaySection[] = [
  { id: 'intro', label: 'Mở bài', guide: '40–55 từ', placeholder: 'Nhắc lại đề bằng lời của bạn, rồi nêu lập trường hoặc câu trả lời.' },
  { id: 'body1', label: 'Thân bài 1', guide: '85–100 từ', placeholder: 'Câu chủ đề, rồi giải thích từng bước cho tới kết quả.' },
  { id: 'body2', label: 'Thân bài 2', guide: '85–100 từ', placeholder: 'Câu chủ đề, rồi giải thích từng bước cho tới kết quả.' },
  { id: 'conclusion', label: 'Kết bài', guide: '30–45 từ', placeholder: 'Nói lại câu trả lời và lý do chính.' },
];
