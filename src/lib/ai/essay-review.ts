/** "Nộp bài": the AI scores the essay on TR / CC / LR / GRA by the official band descriptors, and every comment quotes the essay. */
import type { Prompt } from '@/content/prompts';
import type { Chain } from '@/features/task2/chainlab/types';
import { CRITERIA } from '@/features/task2/desk/scoring';
import { describeChains, describePrompt } from './describe';
import { ASSESS_TASK } from './prompts/grading';

export interface SectionIn { id: string; label: string; text: string }

const TASK = ASSESS_TASK;

const COMMENT = (criterion: string) => ({
  type: 'object',
  additionalProperties: false,
  required: ['criterion', 'sectionId', 'quote', 'label', 'text', 'fix', 'vi', 'how', 'example', 'chainId', 'step'],
  properties: {
    criterion: { type: 'string', enum: [criterion] },
    sectionId: { type: 'string' },
    quote: { type: 'string' },
    label: { type: 'string' },
    text: { type: 'string' },
    fix: { type: 'string' },
    vi: { type: 'string' },
    how: { type: 'string' },
    example: { type: 'string' },
    chainId: { type: 'string' },
    step: { type: 'integer' },
  },
});

/** Scores call: the four criteria and the summary. Each criterion's comments come from its own call. */
const SCORE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['criteria', 'summary', 'praise'],
  properties: {
    criteria: {
      type: 'object',
      additionalProperties: false,
      required: ['tr', 'cc', 'lr', 'gra'],
      properties: Object.fromEntries(['tr', 'cc', 'lr', 'gra'].map((k) => [k, {
        type: 'object',
        additionalProperties: false,
        required: ['score', 'band_quote', 'why', 'next_quote', 'gap', 'next'],
        properties: { score: { type: 'number' }, band_quote: { type: 'string' }, why: { type: 'string' }, next_quote: { type: 'string' }, gap: { type: 'string' }, next: { type: 'string' } },
      }])),
    },
    summary: { type: 'string' },
    praise: { type: 'string' },
  },
};

/** Tự viết: the scores call also reads the essay's skeleton, shown in place of the chains after grading. */
export const SKELETON = {
  type: 'object',
  additionalProperties: false,
  required: ['thesis', 'bodies', 'conclusion'],
  properties: {
    thesis: { type: 'string' },
    bodies: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['sectionId', 'steps', 'weak'],
        properties: { sectionId: { type: 'string' }, steps: { type: 'array', items: { type: 'string' } }, weak: { type: 'boolean' } },
      },
    },
    conclusion: { type: 'string' },
  },
};
const FREE_SCORE_SCHEMA = { ...SCORE_SCHEMA, required: [...SCORE_SCHEMA.required, 'skeleton'], properties: { ...SCORE_SCHEMA.properties, skeleton: SKELETON } };

/** The skeleton instructions alone, shared with the re-grade after a fix round. */
export const SKELETON_TASK = `

# KHUNG BÀI (skeleton)
Học sinh tự viết, không dựng mạch ý trước. Sau khi chấm, học sinh xem lại khung bài mà bài viết của các em thật sự đã đi theo. Đọc bài và rút ra:
- thesis: lập trường hoặc câu trả lời mà mở bài nêu, tiếng Việt, một cụm ngắn (tối đa khoảng 14 chữ), bám chữ của học sinh. Mở bài trống hoặc không nêu: "Chưa nêu lập trường".
- bodies: mỗi đoạn thân bài có chữ là một mục, đúng thứ tự, sectionId = id của section đó. steps: mạch ý mà đoạn đó THẬT SỰ lập luận, từ ý đoạn văn khẳng định (bước đầu) tới chỗ lập luận dừng lại (bước cuối), 2 đến 6 bước. Mỗi bước là một cụm tiếng Anh ngắn (tối đa khoảng 10 chữ) lấy từ chính chữ của học sinh; không thêm bước học sinh không viết, không sửa cho hay hơn. weak = true khi mạch ý mỏng (chỉ nêu ý rồi dừng, không giải thích) hoặc nhảy bước (từ một việc thẳng tới kết quả xa mà thiếu việc ở giữa); không thì false.
- conclusion: kết bài nói gì, tiếng Việt, một cụm ngắn. Kết bài trống: "Chưa có kết bài".`;
const ONLY_SCORES_FREE = SKELETON_TASK + '\nTrả về JSON: {"criteria": {...}, "summary": string, "praise": string, "skeleton": {...}}.';

const COMMENTS_SCHEMA = (criterion: string) => ({
  type: 'object',
  additionalProperties: false,
  required: ['comments'],
  properties: { comments: { type: 'array', items: COMMENT(criterion) } },
});

const ONLY_SCORES = '\n\n# LẦN GỌI NÀY\nChỉ trả về criteria, summary và praise. KHÔNG viết comments; các nhận xét chi tiết do những lần gọi khác viết. Vẫn đọc kỹ cả bài và chấm đúng theo bảng mô tả band ở trên. Trả về JSON: {"criteria": {...}, "summary": string, "praise": string}.';
const ONLY_COMMENTS = (id: string, name: string) => `\n\n# LẦN GỌI NÀY\nChỉ viết nhận xét chi tiết (comments) cho MỘT tiêu chí: ${name} (criterion = "${id}"). Không chấm điểm, không viết summary hay praise, không nhận xét tiêu chí khác (các lần gọi khác làm phần đó). Đọc hết cả bài và nêu mọi chỗ làm bài mất điểm ở tiêu chí này.` + (id === 'lr' || id === 'gra' ? LR_GRA_SPLIT : '') + FIX_FIELDS(id) + `\nTrả về JSON: {"comments": [...]}.`;

/** LR and GRA are written by separate calls that can't see each other: each error has one owner, so one phrase never gets two fixes. */
const LR_GRA_SPLIT = `

# LỖI NÀO THUỘC TIÊU CHÍ NÀO
Lần gọi viết nhận xét cho tiêu chí kia không thấy nhận xét của bạn, nên mỗi lỗi chỉ được nêu ở ĐÚNG MỘT tiêu chí:
- Lexical Resource: chọn từ sai nghĩa hoặc chưa chính xác, collocation, chính tả, cấu tạo từ (word form), văn phong không trang trọng.
- Grammar: hoà hợp chủ ngữ và động từ, mạo từ, thì, số ít / số nhiều, từ chỉ lượng với danh từ đếm được và không đếm được (less / fewer, much / many), cấu trúc câu, dấu câu.
Chỉ nêu lỗi thuộc tiêu chí của lần gọi này. Lexical Resource KHÔNG BAO GIỜ nêu: thiếu hay thừa -s số nhiều ("many student"), thiếu mạo từ ("economy is growing" thiếu "the"), less / fewer, is / are; đó là việc của Grammar. Sửa chính tả thì chỉ sửa chữ cái, không thêm -s, không đổi từ ("enviroment" → "environment", không phải "environments"). quote chỉ gồm những chữ của đúng lỗi đó, ngắn nhất có thể. Nếu trong quote có sẵn một lỗi thuộc tiêu chí kia (vd một từ sai chính tả nằm trong cụm bạn sửa ngữ pháp), fix vẫn viết đúng luôn từ đó nhưng giữ nguyên nghĩa, số ít / số nhiều và thì của nó.`;

/**
 * Each comment is fixed where it stands: the student rewrites the quoted words, with the fix hidden behind first-letter
 * hints and, for ideas and flow, a direct instruction. All of it comes from this one call, so the instruction leads to the fix.
 */
const FIX_FIELDS = (id: string) => `

# MỖI NHẬN XÉT LÀ MỘT CHỖ HỌC SINH TỰ SỬA
Học sinh sửa ngay trong nhận xét: chữ trong quote bị gạch đi, học sinh gõ chữ thay vào đúng chỗ đó. Cách sửa (fix) bị ẩn, chỉ hiện chữ cái đầu mỗi từ làm gợi ý. Vì vậy mỗi nhận xét phải có đủ:
- label: vấn đề, ngắn. text: giải thích vì sao đó là vấn đề.
- fix: chữ thay THẲNG cho toàn bộ quote, đọc liền mạch với phần trước và sau quote trong đoạn, sửa xong đúng vấn đề đã nêu. Luôn có fix, kể cả nhận xét về ý và mạch (khi đó fix là câu hoặc đoạn viết lại hoàn chỉnh, band 8 đến 9, bám chữ và ý của học sinh, dài bao nhiêu tuỳ chỗ cần sửa).
- vi: nghĩa tiếng Việt tự nhiên của fix.
- how: ${id === 'tr' || id === 'cc' ? 'CÁCH SỬA: MỘT câu chỉ dẫn tiếng Việt, viết thường ở đầu, bắt đầu bằng động từ ("viết lại…", "thêm…", "nói rõ…", "bỏ…"), nói đúng ý mà fix ở trên thêm vào (cùng người, cùng việc với fix). Không đặt câu hỏi, không chép sẵn câu tiếng Anh.' : 'chuỗi rỗng "" (lỗi từ vựng, ngữ pháp: chữ cái đầu của fix là đủ).'}
- example: chuỗi rỗng "".`;

const essayInput = (prompt: Prompt, sections: SectionIn[], chains: Chain[], stance: string) => {
  const words = sections.reduce((n, s) => n + (s.text.trim() ? s.text.trim().split(/\s+/).length : 0), 0);
  const essay = sections.map((s) => `<section id="${s.id}" label="${s.label}">\n${s.text.trim() || '(trống)'}\n</section>`).join('\n');
  return describePrompt(prompt) + '\n\n' + describeChains(prompt, chains, stance) + `\n\nBÀI VIẾT (${words} từ)\n` + essay;
};

/**
 * An essay review is five AI calls: "scores" (bands, descriptor quotes, why/gap/next, summary, praise) and one per criterion (its
 * detailed comments). Each is its own request, streamed straight to the browser, which parses the reply
 * (features/task2/desk/essay-parse.ts).
 */
export function essayCall(part: string, prompt: Prompt, sections: SectionIn[], chains: Chain[], stance: string) {
  const input = essayInput(prompt, sections, chains, stance);
  // The five calls share TASK and the essay (cached, written once by essayWarm); only the tail differs.
  if (part === 'scores') {
    const free = !chains.length;
    return { kind: 'essay' as const, effort: 'high' as const, task: TASK, tail: ONLY_SCORES + (free ? ONLY_SCORES_FREE : ''), schema: free ? FREE_SCORE_SCHEMA : SCORE_SCHEMA, input, grounded: false };
  }
  const name = CRITERIA.find(([id]) => id === part)[1];
  return { kind: 'essay' as const, effort: 'high' as const, task: TASK, tail: ONLY_COMMENTS(part, name), schema: COMMENTS_SCHEMA(part), input, grounded: false };
}

/** What the five calls have in common, for warmCache before they are sent in parallel. */
export function essayWarm(prompt: Prompt, sections: SectionIn[], chains: Chain[], stance: string) {
  return { kind: 'essay' as const, effort: 'high' as const, task: TASK, input: essayInput(prompt, sections, chains, stance), grounded: false };
}
