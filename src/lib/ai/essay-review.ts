/** "Nộp bài": the AI scores the essay on TR / CC / LR / GRA by the official band descriptors, and every comment quotes the essay. */
import { NAME_IDEA, NAME_RULE, NAME_WORD } from './prompts/method';
import { COMPARE_TASK, LATER_ROUND, POLISH_TASK, SAMPLE_TASK } from './prompts/better';
import type { Prompt } from '@/content/prompts';
import type { Chain } from '@/core/chain/types';
import { CRITERIA } from '@/core/essay/criteria';
import { ERROR_TYPES, errorType, kindRules, OTHER_KIND, typesOf } from '@/lib/error-types';
import { describeChains, describePrompt } from './describe';
import { ASSESS_TASK } from './prompts/grading';

export interface SectionIn { id: string; label: string; text: string }

const TASK = ASSESS_TASK;

const COMMENT = (criteria: string[]) => ({
  type: 'object',
  additionalProperties: false,
  required: ['criterion', 'sectionId', 'quote', 'label', 'kind', 'text', 'fix', 'vi', 'how', 'example', 'chainId', 'step'],
  properties: {
    criterion: { type: 'string', enum: criteria },
    sectionId: { type: 'string' },
    quote: { type: 'string' },
    label: { type: 'string' },
    kind: { type: 'string', enum: [...criteria.flatMap((c) => typesOf(c).map((t) => t.id)), OTHER_KIND] },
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
  required: ['problems', 'position', 'criteria', 'summary', 'praise'],
  properties: {
    // One reading against the whole list of error types, written before the scores. The comments of every layer are then written from this same list.
    problems: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['kind', 'sectionId', 'quote', 'note'],
        properties: { kind: { type: 'string', enum: ERROR_TYPES.map((t) => t.id) }, sectionId: { type: 'string' }, quote: { type: 'string' }, note: { type: 'string' } },
      },
    },
    // Written before the scores, so the TR band rests on it (TR is graded by the descriptors, with no cap when it fails).
    position: {
      type: 'object',
      additionalProperties: false,
      required: ['claim', 'answer', 'answers_claim', 'body_supports', 'absolute', 'full_agree', 'absolute_argued', 'fit', 'asks', 'reuse'],
      properties: {
        claim: { type: 'string' }, answer: { type: 'string' }, answers_claim: { type: 'boolean' }, body_supports: { type: 'boolean' },
        absolute: { type: 'string' }, full_agree: { type: 'boolean' }, absolute_argued: { type: 'boolean' },
        fit: { type: 'string', enum: ['ok', 'adjust', 'wrong'] }, asks: { type: 'string' }, reuse: { type: 'string' },
      },
    },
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
const ONLY_SCORES_FREE = SKELETON_TASK + '\nTrả về JSON: {"problems": [...], "position": {...}, "criteria": {...}, "summary": string, "praise": string, "skeleton": {...}}.';

/** "flow": every sentence of every paragraph, kept or not, so no leftover sentence slips through. */
const FLOW_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['position', 'paragraphs'],
  properties: {
    position: {
      type: 'object',
      additionalProperties: false,
      required: ['student', 'bodies', 'wrong', 'final'],
      properties: { student: { type: 'string' }, bodies: { type: 'string' }, wrong: { type: 'boolean' }, final: { type: 'string' } },
    },
    paragraphs: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['sectionId', 'sentences', 'additions'],
        properties: {
          sectionId: { type: 'string' },
          additions: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['after', 'criterion', 'label', 'kind', 'text', 'fix', 'vi', 'how'],
              properties: { after: { type: 'string' }, criterion: { type: 'string', enum: ['tr', 'cc'] }, label: { type: 'string' }, kind: { type: 'string', enum: [...ERROR_TYPES.filter((t) => t.crit === 'tr' || t.crit === 'cc').map((t) => t.id), OTHER_KIND] }, text: { type: 'string' }, fix: { type: 'string' }, vi: { type: 'string' }, how: { type: 'string' } },
            },
          },
          sentences: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['sentence', 'keep', 'criterion', 'label', 'kind', 'text', 'fix', 'vi', 'how', 'join'],
              properties: { sentence: { type: 'string' }, keep: { type: 'boolean' }, criterion: { type: 'string', enum: ['tr', 'cc'] }, label: { type: 'string' }, kind: { type: 'string', enum: [...ERROR_TYPES.filter((t) => t.crit === 'tr' || t.crit === 'cc').map((t) => t.id), OTHER_KIND] }, text: { type: 'string' }, fix: { type: 'string' }, vi: { type: 'string' }, how: { type: 'string' }, join: { type: 'integer' } },
            },
          },
        },
      },
    },
  },
};

const COMMENTS_SCHEMA = (criteria: string[]) => ({
  type: 'object',
  additionalProperties: false,
  required: ['comments'],
  properties: { comments: { type: 'array', items: COMMENT(criteria) } },
});

/** Where asking "vì sao" stops, for the three layers about ideas; it also wins over the score card's advice, which can still ask for one more reason. */
const ENOUGH = `

- KHI NÀO THÌ NGỪNG HỎI "VÌ SAO" (ưu tiên hơn cả LỜI KHUYÊN LÊN BAND): điều ai cũng biết (thiếu ngủ hại tim, ánh sáng màn hình làm khó ngủ, ăn nhiều đồ ăn nhanh gây béo) thì không hỏi. Câu đã có một lời giải thích (because…, so…) là đủ, không hỏi tiếp vì sao của lời giải thích đó. Lời khuyên cũ còn đòi điều này thì bỏ qua lời khuyên và tìm chỗ yếu thật.`;
/** How layers 3 and 4 read: an idea as an argument (Toulmin), a paragraph as a line of themes. The student never sees these names. */
const READ_AS: Record<number, string> = {
  3: `

- ĐỌC MỖI Ý NHƯ MỘT LẬP LUẬN (Toulmin; các tên này không được viết cho học sinh): ý khẳng định gì (claim), bài đỡ cho nó bằng gì (grounds), vì sao điều đó dẫn tới ý (warrant). Báo đúng bước người đọc phải tự đoán. Ví dụ chỉ kể lại ý bằng một nhân vật, hay chuyện của một người quen dùng để nói về nhiều người, thì chưa đỡ được ý: hỏi học sinh ai hay gặp chuyện này, vì sao, và cuối cùng chuyện gì xảy ra với họ. Đổi "my cousin" thành "people" mà vẫn nói lại câu trước thì ý vẫn chưa đi thêm bước nào. Kiểm điều này với MỌI ví dụ trong thân bài và báo hết trong lượt này.`,
  4: `

- CÂU MỞ Ý PHẢI NÓI ĐƯỢC ĐIỀU GÌ: "The first effect is on health." chỉ báo chủ đề, chưa nói chuyện gì xảy ra, nên câu sau không có gì để nối vào. Từ nối phải đúng quan hệ: đoạn thừa nhận phía bên kia mà mở bằng "In addition" thì người đọc tưởng bài đổi ý.`,
};
const ONLY_SCORES = '\n\n# LẦN GỌI NÀY\nĐọc trước, chấm sau. Điền theo đúng thứ tự này:\n\nproblems = mọi chỗ yếu của bài, tìm theo DANH SÁCH LOẠI LỖI ở cuối phần này. Đọc bài hai lượt: lượt một theo từng ý và từng đoạn (tr, cc), lượt hai đi từng câu một từ đầu tới cuối (lr, gra), câu nào cũng soát hết, kể cả câu đã ghi lỗi khác. Riêng câu đầu mỗi thân bài và câu mở mỗi ý: luôn hỏi câu đó đã nói điều gì cụ thể chưa. Với mỗi loại lỗi trong danh sách, hỏi bài có chỗ nào như vậy không.\n- Ghi HẾT trong một lần, học sinh sẽ sửa theo đúng danh sách này. Cùng một lỗi chỉ ghi một lần, chọn loại đúng nhất. Một câu vừa yếu về ý hay mạch (tr, cc) vừa sai chữ (lr, gra) thì ghi cả hai mục. Từ lặp nhiều lần trong bài thì ghi một mục.\n- kind = mã loại lỗi. sectionId = id của đoạn. quote = chép nguyên văn cụm hay câu đó, ngắn nhất có thể. note = tối đa 12 chữ tiếng Việt nói sai ở đâu.\n- Chỉ ghi chỗ yếu thật. Câu đúng và rõ thì không ghi; bài tốt có thể gần như không có mục nào. Điều ai cũng biết, hay câu đã có một lời giải thích, thì không ghi là chưa phát triển. Điểm yếu nào summary, why, gap hay next sẽ nhắc tới thì phải có trong danh sách này, với quote là câu học sinh cần viết lại hay viết tiếp sau nó.\n- Danh sách này để hiểu bài, KHÔNG phải để trừ điểm: không đếm số mục. Band vẫn là mô tả khớp nhất với cả bài.\n\nposition = bài trả lời đề thế nào:\n- claim = mệnh đề đề bài đưa ra, chép đủ mọi chữ giới hạn. answer = câu trả lời của bài cho đúng mệnh đề đó, một câu tiếng Việt.\n- answers_claim = bài có trả lời CHÍNH mệnh đề đó không. body_supports = thân bài có chứng minh đúng câu trả lời đó không.\n- absolute = chữ tuyệt đối trong mệnh đề của đề ("all", "only", "always", "the best"…), "" nếu không có. full_agree = bài đồng ý hoàn toàn, không giới hạn lại. absolute_argued = thân bài có bàn tới chữ tuyệt đối đó (ngoại lệ, các cách khác).\n- fit: "ok" khi bài trả lời đúng đề và thân bài chứng minh đúng câu trả lời. "adjust" khi thân bài vẫn bàn đúng điều đề hỏi nhưng lập trường lệch một chữ giới hạn, chưa so sánh đủ hai bên, hay bỏ sót một vế; sửa lập trường và vài câu là đủ. "wrong" khi bài trả lời một câu hỏi khác: đổi nghĩa chữ khoá của đề (vd "entitled to time off" thành "should not work"), hay đề hỏi so sánh mà cả bài chỉ bàn một bên.\n- asks: khi fit khác "ok", hay khi đề có chữ tuyệt đối mà bài đồng ý hoàn toàn nhưng không bàn tới chữ đó: một câu tiếng Việt nói đề thật sự hỏi gì, nhắc đúng chữ khoá. Với chữ tuyệt đối, nói thêm rằng gần như luôn có ngoại lệ nên đồng ý một phần dễ bảo vệ hơn. "" khi không cần.\n- reuse: khi có asks và bài phải đổi hướng, 1–3 câu nói ý nào của học sinh vẫn dùng lại được, ở đoạn nào. "" khi khác.\n\ncriteria = điểm và lời giải thích, dựa trên cả bài và bảng mô tả band. why, gap và next chỉ nhắc điểm yếu đã có trong problems; why chỉ vào chỗ cụ thể trong bài khiến bài khớp mô tả của band đó; gap nói điều còn thiếu để khớp mô tả của band kế tiếp. Ý đã có một lời giải thích, hay điều ai cũng biết (thiếu ngủ hại tim, đồ ăn nhanh gây béo), thì why, gap, next và summary KHÔNG được bảo giải thích thêm vì sao; tìm chỗ yếu thật của bài: ví dụ chỉ kể lại ý vừa nói, chuyện của một người quen, hai câu nói cùng một điều, hay kết quả còn chung. Viết bằng lời thường: KHÔNG dùng các chữ claim, grounds, warrant, qualifier, rebuttal, theme, rheme, Toulmin trong phần học sinh đọc.\n\nsummary: khi lý do chính của bài cũng đúng y như vậy với bên kia, hay hai bên được so bằng hai thước đo khác nhau, nói thẳng điều đó ở đây bằng chính chữ trong bài: bạn viết gì, vì sao điều đó cũng đúng với bên kia, nên người đọc còn thắc mắc gì. Không viết sẵn lập luận thay thế.\n\nKHÔNG viết comments; những lần gọi khác viết. why, gap, next, summary và praise phải khớp điểm vừa chấm và chỉ nói về bài này. Trả về JSON: {"problems": [...], "position": {...}, "criteria": {...}, "summary": string, "praise": string}.' + '\n\nDANH SÁCH LOẠI LỖI:' + kindRules(['tr', 'cc', 'lr', 'gra']);
const ONLY_COMMENTS = (id: string, name: string, layer5 = false) => `\n\n# LẦN GỌI NÀY\nChỉ viết nhận xét chi tiết (comments) cho MỘT tiêu chí: ${name} (criterion = "${id}"). Không chấm điểm, không viết summary hay praise, không nhận xét tiêu chí khác (các lần gọi khác làm phần đó). Đọc hết cả bài và nêu mọi chỗ làm bài mất điểm ở tiêu chí này.` + (id === 'lr' || id === 'gra' ? LR_GRA_SPLIT : '') + (id === 'lr' && !layer5 ? LR_UPGRADE : '') + FIX_FIELDS(id) + kindRules([id]) + `\nTrả về JSON: {"comments": [...]}.`;

/** How a comment about weak reasoning is written: step by step the way a reader's mind goes, with the actual words of the essay, not labels like "chưa phân biệt". */
const LITERAL_REASONING = `

   CÁCH VIẾT text khi vấn đề là LẬP LUẬN (lý do không đỡ được ý, ví dụ lạc, hai ý lệch nhau, nguyên nhân không giải thích được kết quả):
   Viết như một người đọc đang nghĩ từng bước, bằng chính chữ trong bài, KHÔNG dùng chữ trừu tượng như "chưa phân biệt", "chưa thuyết phục", "chưa đủ chặt", "lý do chung". Đi theo đúng ba bước, mỗi bước một ý ngắn:
   1) Bạn nói gì: nhắc lại ý và lý do của học sinh bằng lời của họ ("Bạn viết nhà hát ít người đến vì phải đi xa buổi tối").
   2) Người đọc sẽ hỏi lại điều gì, nói cụ thể: chỉ ra điều gì đúng cho cả hai phía hoặc đi ngược lại, kèm ví dụ thật ("Nhưng đi xa buổi tối thì rạp chiếu phim cũng vậy, vì phim chiếu đêm cũng phải đi ra ngoài").
   3) Hệ quả cho người đọc: vì thế lý do đó không giải thích được vì sao CHỈ phía này giảm ("nên người đọc chưa thấy vì sao riêng nhà hát giảm còn rạp thì không").
   Không viết lại ý hộ học sinh và không đưa lý do thay thế; chỉ nói rõ người đọc sẽ hỏi lại điều gì như vậy.`;

/**
 * Ideas and flow (TR and CC) come from ONE call that rewrites each paragraph at the target band and then goes through every
 * sentence of the student's paragraph: keep, cut, rewrite or merge. The ones not kept become comments; fixed one by one,
 * they add up to that one paragraph, so no leftover sentence slips through and each rewrite reads on from its neighbours.
 */
const ONLY_FLOW = `

# LẦN GỌI NÀY
Chỉ viết nhận xét về Task Response VÀ Coherence and Cohesion (criterion "tr" hoặc "cc"), cho cả bài. Không chấm điểm, không viết summary hay praise, không nhận xét riêng về từ vựng hay ngữ pháp (lần gọi khác làm phần đó).

LẬP TRƯỜNG (điền position trước khi viết paragraphs):
- student: lập trường học sinh nêu ở mở bài, tiếng Việt, đủ mọi vế (vd "Mẹ nên chăm con, nhưng bố cũng cần chăm sóc và dạy con").
- bodies: mỗi thân bài thật sự bênh điều gì, một câu tiếng Việt, theo chính các câu trong đoạn.
- wrong: true khi bài trả lời một câu hỏi khác với đề. Phép thử: câu nhắc lại đề ở mở bài nhắc lại thành một mệnh đề khác (đổi nghĩa chữ khoá) và thân bài lập luận theo mệnh đề khác đó, kể cả khi cùng chủ đề. Các trường hợp: đọc sai điều đề hỏi (vd đề hỏi người cha có nên ĐƯỢC NGHỈ PHÉP (entitled to time off) mà bài bàn người cha có nên ĐI LÀM hay không), hay đề hỏi so sánh hai thứ (hay "the best", "the only") mà cả bài chỉ bàn một bên, không hề đặt cạnh bên kia hay các cách khác. Thân bài bàn chuyện khác nên sửa vài câu không cứu được. Khi wrong = true: vẫn nhận xét ý (criterion "tr") và cách nối (criterion "cc") như mọi bài khác, theo final dưới đây; giữ những ý của học sinh dùng lại được.
  Cũng là wrong = true: đề đặt HAI PHÍA đối nhau cần so (vd xem online hay đến rạp, mạng số hay đường) mà bài KHÔNG HỀ đặt hai phía đó lên cân ở đâu cả: chỉ bênh một phía và không nhắc phía kia lần nào, hoặc so hai thứ khác mà không nhắc tới phía còn lại của đề. Nếu bài vẫn nhắc phía kia và dùng nó trong lập luận (vd so rạp phim với nhà hát nhưng vẫn lấy xem online làm lý do) thì KHÔNG phải wrong: đó là cách đáp lại hợp lệ, chỉ cần nêu nhận xét tr nếu việc so sánh còn lệch.
  Cũng là wrong = true: đề có chữ tuyệt đối ("all", "every", "only", "always", "never", "the best", "the most important") mà bài đồng ý hoàn toàn nhưng không hề bàn tới chữ đó.
- final: lập trường bài sẽ nêu sau khi sửa, tiếng Việt.
Cách chọn final: lập trường của học sinh đã trả lời đúng mệnh đề của đề (kể cả chữ giới hạn như "regularly", "at home and at school") và được thân bài chứng minh thì final = student, không đổi gì. Nếu chưa, SỬA ÍT NHẤT CÓ THỂ: giữ nguyên ý, cấu trúc và mọi vế của lập trường học sinh, chỉ đổi đúng chỗ thân bài không chứng minh hay chỗ chưa trả lời đúng mệnh đề (thêm ranh giới, chữ giới hạn, nói rõ đồng ý tới đâu, nói rõ vì sao một phía nặng hơn). KHÔNG BAO GIỜ biến lập trường hai vế hay đồng ý một phần thành một phía; không bỏ một vế mà một thân bài đang bênh; không đưa vào lập trường điều không thân bài nào bênh. Lập trường cuối chỉ dựa vào ý học sinh đã viết; câu nào chứa ý mà final dựa vào thì KHÔNG được bỏ, mà viết lại để nó phục vụ final (vd final nói cần cả sửa đường, thì câu học sinh nhắc tới tiền phạt dùng để sửa đường được giữ và viết lại cho rõ, không bị bỏ vì "lạc ý"). Phép thử: mỗi thân bài, như học sinh đã viết, phải là một lý do cho final; nếu có thân bài không còn ủng hộ final thì final đã đổi quá xa, chọn lại gần lập trường của học sinh hơn. Thân bài bênh "a proper amount" hay "in moderation" thì final đồng ý một phần (có chừng mực, có chọn lọc), không phải đồng ý với "regularly" kèm điều kiện.
Khi final khác student:
- Ở mở bài, viết lại MỌI câu đang mang lập trường cũ (cả câu "On the other hand…" hay câu nói vế thứ hai), hoặc gộp chúng thành một, để mở bài không còn sót nửa lập trường cũ. Đọc lại cả mở bài sau khi sửa: nó phải nói đúng final.
- Ở thân bài, chỉ viết lại câu chủ đề hay câu cuối khi cần để nối đoạn với final (vd ở đoạn nói về phía kia, câu cuối đáp lại chính những điều vừa nêu theo final); giữ lý lẽ và ví dụ của học sinh.
- Câu kết luận ở kết bài nói lại đúng final.
- Những câu viết lại vì lập trường là criterion "tr", label nói rõ (vd "Lập trường chưa trả lời đúng đề", "Kết bài chưa khớp lập trường"), how nói rõ lập trường mới và rằng nó giữ ý của học sinh.

Làm theo đúng thứ tự này:
1. Với từng đoạn (mở bài, từng thân bài, kết bài), tự viết trong đầu MỘT bản của đoạn đó ở band MỤC TIÊU. Giữ ý, ví dụ và số liệu hợp lý của học sinh, giữ những câu đã tốt. Lập trường: làm theo mục LẬP TRƯỜNG dưới đây trước, rồi mọi câu bạn viết lại ở mọi đoạn đều phục vụ đúng lập trường cuối (final) đó. Bỏ câu không giúp gì cho ý chính của đoạn (câu kể một sự thật chung, câu nói chuyện khác, câu còn sót lại không nối vào câu trước hay câu sau). Gộp những câu nói lặp một ý. Thêm bước còn thiếu giữa nguyên nhân và kết quả. Mỗi câu nối vào điều câu trước vừa nói. Không đưa ý mới mà học sinh không có, trừ một bước nối ngắn khi thật cần.
2. Trả về từng đoạn có chữ (paragraphs, sectionId = id của đoạn), và trong mỗi đoạn LIỆT KÊ ĐỦ MỌI CÂU của học sinh, đúng thứ tự, không bỏ câu nào: sentence = chép NGUYÊN VĂN câu đó. Với mỗi câu, quyết định theo bản ở bước 1:
  - keep = true: câu được giữ nguyên trong bản đó. Câu chỉ có lỗi từ vựng hay ngữ pháp nhỏ mà ý và cách nối đã ổn cũng là keep = true (lần gọi khác sửa lỗi đó). Các trường còn lại để rỗng, join = 0.
  - keep = false, bỏ câu: fix = "", vi = "", label nói vì sao câu thừa (vd "Câu này không nối với ý đoạn", "Câu này nói lại ý trên", "Câu này lạc sang chuyện khác"), how bắt đầu bằng "bỏ câu này".
  - keep = false, viết lại: fix = đúng câu tương ứng trong bản ở bước 1 (thiếu bước, không nối được vào câu trước, câu chủ đề chưa nói rõ ý chính, khái quát hay phóng đại quá mức, từ nối sai quan hệ, ý lặp).
  - Gộp: khi câu này và một hay vài câu NGAY SAU nó nói lặp một ý hoặc nên thành một câu, đặt ở câu đầu: keep = false, fix = một câu gộp, join = số câu ngay sau được gộp vào. Những câu được gộp vẫn liệt kê ở đúng chỗ, với keep = false và mọi trường rỗng, join = 0.
2b. additions (THÊM CÂU: một câu MỚI đứng riêng, không gạch và không thay câu nào của học sinh). Mục đích: cả bài đọc lên là MỘT khối liền mạch, hợp lý, trọn ý. Dùng additions mỗi khi bản ở bước 1 có một câu mà bài của học sinh đang thiếu, thay vì bắt học sinh viết lại câu đã ổn. Không giới hạn số lượng: thiếu chỗ nào thì thêm chỗ đó. Các trường hợp:
  - Ý chưa phát triển (tr): câu chủ đề ổn nhưng thiếu câu giải thích hay kết quả → thêm ngay sau câu chủ đề.
  - Thiếu ví dụ (tr): lập luận đúng mà không có ví dụ cụ thể → thêm ví dụ ngay sau câu lập luận.
  - Thiếu một phía hay một vế của đề (tr): đề hỏi hai phía hay nhiều vế mà đoạn chưa bàn tới một phần (vd chưa so với xem online) → thêm câu ở chỗ hợp lý nhất của đoạn.
  - Nhảy ý giữa hai câu liền nhau (cc) → thêm câu nối ở giữa.
  - Đoạn kết cụt (cc hoặc tr): cuối đoạn không quay lại đề hay lập trường → thêm câu chốt ở cuối đoạn.
  - Kết bài không nhắc lại lập trường (tr) → thêm câu nhắc lại lập trường ở cuối kết bài.
  Mỗi phần tử: after = chép NGUYÊN VĂN câu của học sinh mà câu mới đứng ngay SAU; fix = đúng câu mới ở band MỤC TIÊU, đọc liền được giữa câu after và câu kế tiếp, và không đổi lập trường final; vi = nghĩa tiếng Việt của fix; label (${NAME_IDEA}); text (tiếng Việt, khoảng 40 chữ, vì sao đoạn cần thêm câu này); kind; how = MỘT câu chỉ dẫn bắt đầu bằng "thêm…", nói câu mới làm gì mà không chép sẵn câu tiếng Anh.
  Nếu câu after chưa ổn thì VẪN liệt kê nó ở sentences với keep = false và fix như bình thường (chỉ sửa câu đó); câu mới trong additions là một mục riêng, tách hẳn, không gộp vào fix của câu after. Đoạn đã trọn thì additions = [].
3. Tự kiểm tra trước khi trả lời: đọc lần lượt các câu keep và các fix (fix rỗng = câu bị bỏ) của một đoạn, đoạn văn phải đọc liền thành đúng bản ở bước 1. Rồi đọc mở bài, câu chủ đề và câu cuối của từng thân bài, và kết bài, đều theo bản đã sửa: tất cả phải nói cùng final, và mỗi thân bài là một lý do cho final. Học sinh sẽ sửa hết, nên mỗi fix phải nối được với câu đứng trước và sau nó TRONG BẢN ĐÃ SỬA.
- Kiểm tra QUAN HỆ Ý trong mọi fix và mọi câu additions trước khi trả lời: từ nối và cấu trúc (although / while / despite / dù / tuy / nhưng) chỉ dùng cho hai ý THẬT SỰ đối lập. Khi một ý là NGUYÊN NHÂN của ý kia (vd xem trực tuyến tiện lợi nên nhà hát mất khán giả) thì dùng because / so / as a result / which leads to, tuyệt đối không viết thành nhượng bộ. Đọc lại fix và bản dịch vi xem quan hệ có đúng không; câu nghe vô lý thì viết lại.
- Đoạn đã đạt MỤC TIÊU ở cả TR và CC: mọi câu keep = true. Không bịa lỗi.
- criterion = "tr" khi chỗ đó là về ý: câu thừa hay lạc ý, ý lặp không thêm gì, thiếu bước, khái quát hay phóng đại quá mức, lập trường chưa rõ. criterion = "cc" khi về cách nối và sắp ý: câu không nối vào câu trước, từ nối sai quan hệ hay máy móc, chữ trỏ không rõ, thứ tự ý.
- fix là câu đúng hoàn chỉnh ở band MỤC TIÊU: nếu câu gốc có lỗi từ vựng hay ngữ pháp thì fix sửa luôn.
- Với mỗi câu keep = false (trừ câu được gộp vào câu trước):
  - label: ${NAME_IDEA}. text: tiếng Việt, khoảng 40 chữ, vì sao đó là vấn đề và giám khảo nghĩ gì khi đọc tới đó.${LITERAL_REASONING}${kindRules(['tr', 'cc'])}
  - vi: nghĩa tiếng Việt tự nhiên của fix ("" khi bỏ câu).
  - how: CÁCH SỬA: MỘT câu chỉ dẫn tiếng Việt, viết thường ở đầu, bắt đầu bằng động từ ("bỏ câu này…", "gộp…", "viết lại…", "thêm…", "nói rõ…"), nói đúng điều fix làm. Không đặt câu hỏi, không chép sẵn câu tiếng Anh.
Trả về JSON: {"position": {"student": string, "bodies": string, "wrong": boolean, "final": string}, "paragraphs": [{"sectionId": string, "additions": [{"after": string, "criterion": "tr"|"cc", "label": string, "kind": string, "text": string, "fix": string, "vi": string, "how": string}], "sentences": [{"sentence": string, "keep": boolean, "criterion": "tr"|"cc", "label": string, "kind": string, "text": string, "fix": string, "vi": string, "how": string, "join": number}]}]}.`;

/** LR also lifts the student's own plainest words toward the target band, not only errors. */
const LR_UPGRADE = `

# NÂNG CẤP TỪ (theo MỤC TIÊU)
Ngoài lỗi, khi MỤC TIÊU cao hơn điểm LR của bài: thêm nhận xét NÂNG CẤP cho những từ hay cụm thông dụng nhất mà học sinh lặp lại hoặc dùng chung chung (vd "watching TV" lặp nhiều lần, "dangerous activities", "a lot of problems"). Tối đa 2 nhận xét nâng cấp khi MỤC TIÊU là 7, tối đa 4 khi là 8 hoặc 9. Mỗi nhận xét: quote = đúng cụm đó (một lần xuất hiện, chỗ dễ thấy nhất), fix = cụm chính xác hơn, ít phổ biến hơn, đúng collocation và đúng nghĩa câu của học sinh, thay thẳng được vào câu (vd "harmful content", "screen time"); label nói hậu quả (vd "Từ này lặp lại nhiều lần", "Từ này chung chung"); text nói vì sao cụm mới chính xác hơn và nó giúp tới band MỤC TIÊU thế nào. Chọn cụm hợp với câu đó, không dùng từ đao to khó hiểu.`;

/** LR and GRA are written by separate calls that can't see each other: each error has one owner, so one phrase never gets two fixes. */
const LR_GRA_SPLIT = `

# LỖI NÀO THUỘC TIÊU CHÍ NÀO
Lần gọi viết nhận xét cho tiêu chí kia không thấy nhận xét của bạn, nên mỗi lỗi chỉ được nêu ở ĐÚNG MỘT tiêu chí:
- Lexical Resource: chọn từ sai nghĩa hoặc chưa chính xác, collocation, chính tả, cấu tạo từ (word form), văn phong không trang trọng.
- Grammar: hoà hợp chủ ngữ và động từ, mạo từ, thì, số ít / số nhiều, từ chỉ lượng với danh từ đếm được và không đếm được (less / fewer, much / many), cấu trúc câu, vị trí trạng từ (“They also can get” → “They can also get”), dấu câu.
Chỉ nêu lỗi thuộc tiêu chí của lần gọi này. Lexical Resource KHÔNG BAO GIỜ nêu: thiếu hay thừa -s số nhiều ("many student"), thiếu mạo từ ("economy is growing" thiếu "the"), less / fewer, is / are; đó là việc của Grammar. Chính tả Anh và Mỹ đều đúng (behaviour / behavior, organise / organize, centre / center, travelled / traveled): KHÔNG báo là lỗi chính tả và không đổi từ kiểu này sang kiểu kia. Sửa chính tả thì chỉ sửa chữ cái, không thêm -s, không đổi từ ("enviroment" → "environment", không phải "environments"). quote chỉ gồm những chữ của đúng lỗi đó, ngắn nhất có thể. Nếu trong quote có sẵn một lỗi thuộc tiêu chí kia (vd một từ sai chính tả nằm trong cụm bạn sửa ngữ pháp), fix vẫn viết đúng luôn từ đó nhưng giữ nguyên nghĩa, số ít / số nhiều và thì của nó.`;

/**
 * Each comment is fixed where it stands: the student rewrites the quoted words, with the fix hidden
 * ("Gợi ý" gives collocations and sentence frames, see essay-fix.ts) and, for ideas and flow, a direct instruction. All of it comes from this one call, so the instruction leads to the fix.
 */
const FIX_FIELDS = (id: string) => `

# MỖI NHẬN XÉT LÀ MỘT CHỖ HỌC SINH TỰ SỬA
Học sinh sửa ngay trong nhận xét: chữ trong quote bị gạch đi, học sinh gõ chữ thay vào đúng chỗ đó. Cách sửa (fix) bị ẩn, học sinh không thấy; khi bí, học sinh bấm Gợi ý để xem cụm từ và khung câu do lần gọi khác viết. Vì vậy mỗi nhận xét phải có đủ:
- label: ${id === 'lr' || id === 'gra' ? NAME_WORD : NAME_IDEA}. text: giải thích vì sao đó là vấn đề.
- fix: chữ thay THẲNG cho toàn bộ quote, đọc liền mạch với phần trước và sau quote trong đoạn, sửa xong đúng vấn đề đã nêu. Luôn có fix, kể cả nhận xét về ý và mạch (khi đó fix là câu hoặc đoạn viết lại hoàn chỉnh, band 8 đến 9, bám chữ và ý của học sinh, dài bao nhiêu tuỳ chỗ cần sửa).
- vi: nghĩa tiếng Việt tự nhiên của fix.
- how: ${id === 'tr' || id === 'cc' ? 'CÁCH SỬA: MỘT câu chỉ dẫn tiếng Việt, viết thường ở đầu, bắt đầu bằng động từ ("viết lại…", "thêm…", "nói rõ…", "bỏ…"), nói đúng ý mà fix ở trên thêm vào (cùng người, cùng việc với fix). Không đặt câu hỏi, không chép sẵn câu tiếng Anh.' : 'chuỗi rỗng "" (lỗi từ vựng, ngữ pháp: fix là đủ).'}
- example: chuỗi rỗng "".`;

/** The band the student is aiming for (chosen once at onboarding) and, on a Viết lại, the scores it starts from. */
export interface Problem { kind: string; sectionId: string; quote: string; note: string; /** Named by the score card itself. */ gap?: boolean; /** Its sentence passed already: only a new sentence after it. */ after?: boolean }
export interface Goal { target: number; /** The band 8 version from the first round of "Sửa bài cùng mình". */ sample?: string; /** What the scoring of this very text listed for this call to comment on. */ problems?: Problem[]; /** The layer was read before: only the listed places and the sentences just changed get a comment. */ narrow?: boolean; /** Set by the scores call itself: the grader is told neither the target nor the last scores nor what was fixed. Told "band 8", it gave an essay of band 7 an 8 in 3 of 8 tries (22/12/2026); not told, none of 23. */ blind?: boolean; /** Chấm theo 5 tầng: the layer (1–5) this call is about; the prompt then looks at that layer only. */ layer?: number; prev?: { tr: number; cc: number; lr: number; gra: number } | null; fixed?: { before: string; after: string }[]; /** Chấm theo 5 tầng: the essay as first graded, and what the earlier layers already fixed. */ original?: string; /** The sentences the student changed since the last grading. */ changed?: { section: string; before: string; after: string }[]; /** The fixes of this layer that "Kiểm tra" already passed: done, never reopened. */ settled?: { layer?: number; label: string; problem: string; before: string; after: string; reply: string }[]; /** The comments this layer gave in its last round. */ earlier?: { label: string; quote: string; text: string }[]; past?: { layer: number; label: string; before: string; after: string }[]; /** Criteria below the target that came back with no comment: the retry of their part must write at least one. */ must?: string[] }

/** Under this many words, cutting two sentences would leave the essay below 250. */
const SHORT_ESSAY = 280;
const essayInput = (prompt: Prompt, sections: SectionIn[], chains: Chain[], stance: string, goal: Goal) => {
  const words = sections.reduce((n, s) => n + (s.text.trim() ? s.text.trim().split(/\s+/).length : 0), 0);
  const essay = sections.map((s) => `<section id="${s.id}" label="${s.label}">\n${s.text.trim() || '(trống)'}\n</section>`).join('\n');
  const prev = goal.prev ? `\n\nĐIỂM LẦN TRƯỚC: TR ${goal.prev.tr}, CC ${goal.prev.cc}, LR ${goal.prev.lr}, GRA ${goal.prev.gra}` : '';
  const aim = goal.target < 9 && !goal.layer ? ` (nếu bài đã đạt hoặc vượt band ${goal.target} thì coi MỤC TIÊU là band ${goal.target + 1}: mọi nhận xét, bản viết lại và nâng cấp từ nhắm band ${goal.target + 1})` : '';
  const fixed = goal.fixed?.length ? '\n\nHỌC SINH VỪA SỬA (bản mới đã nằm trong bài dưới đây; lỗi ở các chỗ này đã được sửa nên không tính nữa, chấm bản mới như một bài mới theo bảng band):\n' + goal.fixed.map((x) => `- "${x.before}" → "${x.after}"`).join('\n') : '';
  const past = goal.layer && (goal.past?.length || goal.original) ? '\n\nBỐI CẢNH CÁC TẦNG TRƯỚC (chỉ để hiểu bài đã đi qua những gì, KHÔNG phải việc của tầng này):' + (goal.original ? '\nBài học sinh nộp lần đầu:\n' + goal.original : '') + (goal.past?.length ? '\nCác tầng trước đã sửa xong những chỗ này (bài bên dưới đã có bản sửa):\n' + goal.past.map((x) => `- tầng ${x.layer}, ${x.label}: "${x.before}" → "${x.after}"`).join('\n') + '\nKhông nhắc lại các vấn đề này và không đề nghị đổi ngược các chỗ đã sửa. Nhưng nếu bản sửa tạo ra một lỗi THUỘC TẦNG NÀY thì vẫn báo bình thường.' : '') : '';
  const changed = goal.layer && goal.changed?.length ? '\n\nHỌC SINH ĐÃ ĐỔI CÁC CÂU SAU so với lần chấm trước (bản mới đã nằm trong bài dưới đây):\n' + goal.changed.map((x) => `- ${x.section}: "${x.before || '(không có)'}" → "${x.after || '(đã bỏ)'}"`).join('\n') : '';
  const earlier = goal.layer && goal.earlier?.length ? '\n\nLỜI NHẬN XÉT LƯỢT TRƯỚC CỦA CHÍNH TẦNG NÀY (học sinh vừa sửa theo; bản mới đã nằm trong bài dưới đây):\n' + goal.earlier.map((x) => `- ${x.label}${x.quote ? ` ("${x.quote}")` : ''}: ${x.text}`).join('\n') + '\nKhông tự mâu thuẫn: nếu học sinh đã dùng đúng cụm bạn gợi ý thì coi là đã sửa, KHÔNG báo lại chính cụm đó, KHÔNG gợi ý ngược lại điều lượt trước đã khuyên. Chỉ báo chỗ mới thật sự sai hoặc kém; không đổi ý chỉ vì khác sở thích.' : '';
  const settled = goal.layer === 5 && goal.settled?.length ? '\n\nCÂU HỌC SINH ĐÃ SỬA VÀ ĐÃ ĐƯỢC DUYỆT:\n' + goal.settled.filter((x) => x.after).map((x) => `- "${x.after}"`).join('\n') + '\nỞ những câu này CHỈ báo lỗi thật (sai ngữ pháp, chính tả, sai nghĩa, cụm người bản xứ không bao giờ viết). KHÔNG nâng cấp, không đổi sang cách nói khác, trừ chỗ có tên trong danh sách CHỖ YẾU.' : goal.layer && goal.settled?.length ? '\n\nĐÃ DUYỆT (học sinh đã sửa các chỗ này theo nhận xét của chính bạn, ở tầng này hoặc các tầng trước, và bản sửa đã được kiểm tra: ĐẠT):\n' + goal.settled.map((x) => `- ${x.layer ? 'tầng ' + x.layer + ', ' : ''}vấn đề: ${x.label}${x.problem ? ' (' + x.problem + ')' : ''}; ${x.before ? 'bản cũ: "' + x.before + '"; ' : 'câu mới thêm; '}${x.after ? 'bản sửa của học sinh: "' + x.after + '"' : 'học sinh đã bỏ câu này'}${x.reply ? '; vì sao đạt: ' + x.reply : ''}`).join('\n') + '\nNGOẠI LỆ DUY NHẤT: một câu đã duyệt mà giờ không còn khớp vì câu KHÁC học sinh vừa đổi (vd ví dụ đổi từ hai đứa trẻ sang nhiều học sinh mà câu sau vẫn viết "The first boy") thì báo, label "Chưa khớp với chỗ vừa sửa". Đọc lại từng câu đứng cạnh câu vừa đổi để tìm chỗ như vậy.\nNgoài ra coi các chỗ này là XONG (quan trọng, để các lượt chấm không lặp vô tận và không tự mâu thuẫn): mọi câu bản sửa trên keep = true; KHÔNG nêu lại vấn đề đó và KHÔNG nêu bất kỳ vấn đề nào khác của tầng này ở đúng những câu đó; KHÔNG đòi làm lại theo một cách khác; KHÔNG mâu thuẫn với "vì sao đạt". KHÔNG bao giờ bảo bỏ, rút gọn hay gọi là thừa một câu hay một bước mà nhận xét trước đã yêu cầu học sinh viết thêm. Chỉ nêu chỗ MỚI ở những câu khác. Nếu không chắc một câu có thuộc chỗ đã duyệt hay không thì coi là đã duyệt.' : '';
  // Cutting sentences took an essay under the minimum (228 words, 22/12/2026), and the AI then had to write some back. Near the minimum a weak sentence is rewritten instead.
  const short = goal.layer && goal.layer <= 4 && words < SHORT_ESSAY ? `\n\nBÀI ĐANG SÁT MỨC TỐI THIỂU 250 TỪ (${words} từ): KHÔNG bỏ câu nào, trừ câu lặp gần như y nguyên câu khác. Câu thừa hay lạc ý thì viết lại (fix có chữ, how bắt đầu bằng "viết lại câu này") thành một câu dài tương đương giúp ý chính của đoạn, dùng ý đã có trong bài.` : '';
  if (goal.blind) return describePrompt(prompt) + '\n\nMỤC TIÊU: không nêu. Chấm đúng những gì có trên trang; gap, next và summary chỉ hướng tới band KẾ TIẾP, không nhắc mục tiêu.\n\n' + describeChains(prompt, chains, stance) + `\n\nBÀI VIẾT (${words} từ)\n` + essay;
  const listed = goal.problems?.length ? '\n\nCHỖ YẾU ĐÃ TÌM THẤY KHI CHẤM ĐIỂM (đúng bài này, đúng việc của lượt này):\n' + goal.problems.map((x) => `- [${x.sectionId}] "${x.quote}": ${x.gap ? 'ĐIỀU ĐANG GIỮ ĐIỂM, học sinh đã đọc trên thẻ điểm nên nhận xét phải giúp sửa đúng điều này, ở đúng câu này' + (x.after ? ' (ngoại lệ của ĐÃ DUYỆT: câu này keep = true, giữ nguyên từng chữ; hãy yêu cầu THÊM một câu mới ngay sau nó trong additions để nói nốt điều còn thiếu)' : '') : errorType(x.kind)?.name || ''}. ${x.note}`).join('\n') + '\nMỗi chỗ trên PHẢI có một nhận xét, trừ chỗ nằm trong câu ĐÃ DUYỆT, hay chỗ đọc lại thấy thật ra đúng. Hai chỗ nằm trong cùng một câu thì gộp thành một nhận xét.' + (goal.narrow ? '' : ' Thấy thêm chỗ thật sự sai cùng loại việc thì báo luôn trong lượt này.') : '';
  const narrow = goal.narrow ? '\n\nBÀI NÀY ĐÃ ĐƯỢC ĐỌC VÀ SỬA MỘT LƯỢT. Lượt này CHỈ nhận xét các chỗ trong danh sách CHỖ YẾU ở trên, và những câu học sinh vừa đổi nếu câu mới tự nó làm hỏng ý hay mạch, cùng chỗ không còn khớp với câu vừa đổi (label "Chưa khớp với chỗ vừa sửa"). Mọi câu khác: keep = true, không mở thêm chuyện mới.' : '';
  return describePrompt(prompt) + `\n\nMỤC TIÊU: band ${goal.target}` + aim + prev + fixed + changed + past + earlier + settled + short + listed + narrow + '\n\n' + describeChains(prompt, chains, stance) + `\n\nBÀI VIẾT (${words} từ)\n` + essay;
};

/**
 * An essay review is four AI calls: "scores" (bands, descriptor quotes, why/gap/next, summary, praise), "flow" (the TR and
 * CC comments, from one rewrite of each paragraph), and "lr" and "gra" (their comments). Each is its own request, streamed
 * straight to the browser, which parses the reply (features/task2/grading/essay-parse.ts). "tr" and "cc" alone are kept for
 * retrying reviews made before "flow".
 */
/** What the scores said it takes to reach the next band, per criterion (the "gap" and the "next" step the student reads on the score card). */
export type Advice = Partial<Record<'tr' | 'cc' | 'lr' | 'gra', { gap: string; next: string; why?: string }>>;
const ADVICE_NAMES: Record<string, string> = { tr: 'TR (Task Response)', cc: 'CC (Coherence and Cohesion)', lr: 'LR (Lexical Resource)', gra: 'GRA (Grammar)' };
/** The advice that applies to one comment call: "flow" covers TR and CC, "lr" and "gra" their own criterion. Added after the shared essay text, so the cached start of the input stays the same. */
function adviceText(part: string, advice?: Advice) {
  if (!advice) return '';
  const crits = part === 'flow' ? ['tr', 'cc'] : [part];
  const lines = crits.flatMap((c) => { const a = advice[c as 'tr']; return a && (a.gap || a.next || a.why) ? [`- ${ADVICE_NAMES[c]}: ${a.why ? 'Vì sao được điểm này: ' + a.why + ' ' : ''}${a.gap ? 'Còn thiếu để lên band: ' + a.gap : ''}${a.next ? ' Việc nên làm: ' + a.next : ''}`] : []; });
  if (!lines.length) return '';
  return '\n\nLỜI KHUYÊN LÊN BAND (lần chấm điểm vừa xong đã viết ra, gồm vì sao bài được điểm đó và điều còn thiếu; học sinh đọc nó ở thẻ điểm):\n' + lines.join('\n') + '\nCác nhận xét lần này phải dẫn học sinh tới đúng những điều trên (cả điểm yếu nêu ở phần vì sao được điểm này lẫn điều còn thiếu): với mỗi điều có chỗ cụ thể trong bài, có ít nhất một nhận xét đặt vào câu hoặc đoạn đó, để sửa hết các nhận xét là làm được lời khuyên. Đừng chép lại lời khuyên, và vẫn nêu các lỗi khác như bình thường.';
}

const MUST_NOTE = (crits: string[]) => `\n\n# BẮT BUỘC\nLần trước, các tiêu chí sau đang dưới MỤC TIÊU mà chưa có nhận xét nào: ${crits.map((c) => ADVICE_NAMES[c]).join(', ')}. Lần này mỗi tiêu chí đó PHẢI có ít nhất 1 nhận xét dẫn tới điều còn thiếu để lên band kế (lỗi thật nếu có, nếu không thì chỗ ảnh hưởng nhiều nhất).`;
/** What the scoring of this very essay said, for the band 8 version and the word-and-grammar pass: they must settle all of it. */
function examinerSaid(goal: Goal, advice?: Advice): string {
  const list = [...(goal.problems || []).map((x) => `- “${x.quote}”: ${x.note || x.kind}`), ...Object.entries(advice || {}).filter(([, a]) => a?.gap).map(([c, a]) => `- ${c.toUpperCase()}: ${a!.gap} ${a!.next || ''}`)];
  return list.length ? '\n\nGIÁM KHẢO VỪA CHẤM BÀI NÀY NÓI (bản mới phải giải quyết hết các điều này):\n' + list.join('\n') : '';
}
/** NAME_RULE, but for the one name the app itself looks for (grading/scoring, `stale`). */
const NAMES = NAME_RULE + '\nNgoại lệ duy nhất: "Chưa khớp với chỗ vừa sửa" thì viết đúng y như vậy.';
const PRO_FIX = { sample: SAMPLE_TASK, better: COMPARE_TASK, polish: POLISH_TASK };

export function essayCall(part: string, prompt: Prompt, sections: SectionIn[], chains: Chain[], stance: string, goal: Goal, threads?: UnifyThread[], recon?: Recon, advice?: Advice, was?: Was) {
  if (part === 'compare') return { kind: 'essay' as const, effort: 'medium' as const, task: TASK, tail: ONLY_COMPARE + LANG_RULE, schema: COMPARE_SCHEMA, input: compareInput(prompt, sections, was!), grounded: false, lite: true };
  if (part === 'sample' || part === 'better' || part === 'polish') {
    const essay = sections.filter((x) => x.text.trim()).map((x) => `<section id="${x.id}" label="${x.label}">\n${x.text.trim()}\n</section>`).join('\n');
    return { kind: 'essay' as const, effort: part === 'sample' ? 'high' as const : 'medium' as const, task: PRO_FIX[part] + (part === 'better' && goal.narrow ? LATER_ROUND : ''), maxTokens: 20000, grounded: false,
      input: 'ĐỀ: ' + prompt.text + '\n\nBÀI CỦA HỌC SINH:\n' + essay + (part === 'better' ? '' : examinerSaid(goal, advice)) + (goal.sample && part !== 'sample' ? '\n\nBÀI MẪU:\n' + goal.sample : '') };
  }
  const input = essayInput(prompt, sections, chains, stance, part === 'scores' ? { ...goal, blind: true } : goal);
  if (part === 'reconcile') return { kind: 'essay' as const, effort: 'medium' as const, task: TASK, tail: ONLY_RECONCILE, schema: RECONCILE_SCHEMA, input: input + '\n\nLỜI KHUYÊN CÁC LẦN TRƯỚC (JSON):\n' + JSON.stringify(recon?.history || []) + '\n\nNHẬN XÉT LẦN NÀY (JSON):\n' + JSON.stringify(recon?.now || []), grounded: false };
  if (part === 'unify') return { kind: 'essay' as const, effort: 'medium' as const, task: TASK, tail: ONLY_UNIFY + FIX_QUALITY, schema: UNIFY_SCHEMA, input: input + '\n\nTHREADS:\n' + JSON.stringify(threads || []), grounded: false };
  // The calls share TASK and the essay (cached, written once by essayWarm); only the tail differs.
  if (part === 'scores') {
    // The skeleton is read once, with the first grading; a Viết lại in the layers only needs the scores.
    const free = !chains.length && !goal.layer;
    return { kind: 'essay' as const, effort: 'high' as const, task: TASK, tail: AXES + ONLY_SCORES + LANG_RULE + (free ? ONLY_SCORES_FREE : ''), schema: free ? FREE_SCORE_SCHEMA : SCORE_SCHEMA, input, grounded: false };
  }
  if (part === 'flow') return { kind: 'essay' as const, effort: 'high' as const, task: TASK, tail: ONLY_FLOW + (goal.layer && LAYER_RULES[goal.layer] ? AXES + '\n\n' + LAYER_RULES[goal.layer] + (READ_AS[goal.layer] || '') + (goal.layer <= 3 ? ENOUGH : '') : REGRADE_FLOW_LIGHT + (goal?.must?.length ? MUST_NOTE(goal.must) : '')) + FIX_QUALITY + LANG_RULE + NAMES, schema: FLOW_SCHEMA, input: input + adviceText(part, advice), grounded: false };
  const name = CRITERIA.find(([id]) => id === part)[1];
  return { kind: 'essay' as const, effort: 'high' as const, task: TASK, tail: ONLY_COMMENTS(part, name, goal.layer === 5) + (goal.layer === 5 ? AXES + LAYER5_RULES : (part === 'lr' || part === 'gra' ? REGRADE_ERRORS_ONLY : '') + (goal?.must?.length ? MUST_NOTE(goal.must) : '')) + FIX_QUALITY + LANG_RULE + NAMES, schema: COMMENTS_SCHEMA([part]), input: input + adviceText(part, advice), grounded: false, lite: true };
}


/**
 * Chấm theo 5 tầng: one layer per call, so each call looks for one kind of problem only and is cheap. Layers 1–4 reuse the "flow" call (the sentence
 * list and rewrites), cut down to one kind of problem; layer 5 reuses the LR and GRA comment calls. A layer with nothing left to say is done.
 */
const LAYER_RULES: Record<number, string> = {
  1: `# TẦNG 1: TRẢ LỜI ĐÚNG ĐỀ (quy tắc này ưu tiên hơn mọi quy tắc ở trên)
Chỉ xét MỘT điều: bài có trả lời đúng câu hỏi của đề không. Lập trường phải nói đủ mọi vế và mọi chữ giới hạn của đề; thân bài phải chứng minh đúng lập trường đó; kết bài nói lại đúng lập trường. Chỉ dùng criterion = "tr".
- Chỉ đặt keep = false ở câu mở bài, câu chủ đề, câu kết đoạn, câu kết bài (và câu ví dụ nếu chính nó so lệch trục, xem dưới) khi chính câu đó làm lập trường lệch đề hay thiếu một vế. Mọi câu khác: keep = true.
- KẾT BÀI KHÔNG ĐI XA HƠN LẬP TRƯỜNG (BẮT BUỘC kiểm tra, không áp dụng luật "còn nghi ngờ thì không báo"): đọc lập trường ở mở bài, rồi đọc VẾ CUỐI của kết bài (lời khuyên, kết luận, "nên…"). Nếu mở bài chỉ đồng ý MỘT PHẦN hay giới hạn ở vài mặt (vd "đồng ý một phần", "chỉ ở khía cạnh X") mà vế cuối kết bài khuyên hoặc kết luận cho CẢ ĐỀ nghiêng hẳn về một phía (vd "nên chơi trò truyền thống nhiều hơn" trong khi bài vừa nhận trò hiện đại ngang bằng ở mặt tư duy), hay vế cuối quên giới hạn đã nêu, thì kết bài chưa khớp lập trường: keep = false ở câu đó, label "Kết bài khác với mở bài", và fix viết vế cuối theo hướng cân bằng, giống hướng "Tuỳ trường hợp" hay "Kết hợp cả hai" của phần chọn hướng bài: chia theo đúng ngữ cảnh học sinh đã nêu (vd "trò truyền thống cho kỹ năng xã hội và thể chất, trò hiện đại cho kỹ năng tư duy") hoặc nói dùng kết hợp cả hai để bù cho nhau. KHÔNG khuyên nghiêng hẳn về một phía và KHÔNG thêm ý mới ngoài những mặt bài đã bàn. Một câu chung chung kiểu "nên làm gì đó nhiều hơn" sau lập trường một phần là dấu hiệu của lỗi này.
- LỆCH TRỤC SO SÁNH (BẮT BUỘC kiểm tra, không áp dụng luật "còn nghi ngờ thì không báo"): đề đặt đối tượng của bài (vd rạp và nhà hát) đối lập với một lựa chọn thay thế (vd xem trực tuyến). Học sinh được chọn lập trường khác nhau cho từng đối tượng (vd rạp còn quan trọng, nhà hát suy giảm): đó không phải lỗi. Nhưng với MỖI thân bài, đọc câu chủ đề và câu ví dụ rồi hỏi: đoạn này so đối tượng của nó với CÁI GÌ? Phải là lựa chọn thay thế của đề (xem trực tuyến, xem ở nhà). Nếu đoạn so đối tượng này với đối tượng kia (vd nhà hát với rạp chiếu phim), hay với thứ đề không nêu, thì bài chưa trả lời đúng câu hỏi của đề: báo ở câu chủ đề và ở câu ví dụ lệch. Ngoại lệ duy nhất: câu đó rõ ràng dùng để bác một phản bác kiểu "có người sẽ nói rạp cũng thế". label "Lệch trục so sánh"; text nêu câu đang so với cái gì và đề cần so với cái gì; how nói học sinh cần TỰ đưa đoạn về so với lựa chọn của đề, KHÔNG đưa sẵn lý do.

- Mở bài chép gần nguyên văn câu của đề, không có lập trường riêng: báo ở câu đó.
- Bài đã trả lời đúng đề: mọi câu keep = true và additions = [] (không bịa lỗi).
- KHÔNG nhận xét lập luận, ví dụ, mức phát triển ý, từ nối, từ vựng hay ngữ pháp (các tầng sau lo).
- how chỉ nói việc cần làm hay đặt một câu hỏi. Cả how lẫn text đều không đưa sẵn lý do, ví dụ hay ý cho học sinh (SAI: "nói rõ là siết giờ bán và quảng cáo"; ĐÚNG: "nói rõ bạn muốn siết điều gì").
- CHỖ PHẢI ĐỔI THEO (ngoại lệ, được nêu dù loại vấn đề không thuộc tầng này): các phần của bài phụ thuộc nhau. Nếu học sinh vừa sửa một chỗ làm đổi ý (một lý do, một ví dụ, một lập trường, một kết quả) thì mọi chỗ khác dựa vào ý cũ mà giờ lệch, thừa hay mâu thuẫn (mở bài, câu chủ đề, các câu sau trong đoạn, kết bài) phải có một nhận xét ghi rõ chỗ nào đã đổi và vì sao chỗ này không còn khớp. Dùng criterion của tầng này. label là "Chưa khớp với chỗ vừa sửa"; text mở bằng việc nêu câu học sinh vừa đổi (trích ngắn, lấy từ danh sách HỌC SINH ĐÃ ĐỔI CÁC CÂU SAU) rồi nói vì sao chỗ này không còn khớp. Không đưa sẵn ý thay thế.`,
  2: `# TẦNG 2: LỖ HỔNG LẬP LUẬN (quy tắc này ưu tiên hơn mọi quy tắc ở trên)
Giả định bài đã trả lời đúng đề. Chỉ tìm chỗ HỞ của lập luận, mỗi chỗ thuộc một trong năm loại:
(1) lý do đúng cho CẢ HAI bên (vd chê một bên vì thứ mà bên kia cũng có). Với MỖI lý do bài dùng để bênh một bên, kể cả ở mở bài, câu chủ đề và kết bài, tự hỏi: bên kia có điều này không? Có thì đó là chỗ hở;
(2) ví dụ không chứng minh được lý do nó đứng sau;
(3) so hai bên bằng hai thước đo khác nhau;
(4) khẳng định tuyệt đối (all, always, never, everyone, no one, completely) mà sai rõ với thực tế (điều kiện ở bên dưới);
(5) người đọc nghĩ ra ngay một ngoại lệ của ý này mà bài chưa trả lời.
MỨC ĐỦ TỐT (quan trọng): mỗi đoạn thân bài chỉ cần phân biệt bên nó bênh với lựa chọn thay thế TRỰC TIẾP của đoạn đó (đoạn về rạp so với xem online; đoạn về nhà hát cũng so với xem online, KHÔNG so với rạp, trừ khi để bác một phản bác), không cần phân biệt với mọi lựa chọn khác cùng lúc. Chỉ báo khi người đọc bình thường sẽ hỏi ngược NGAY và bài không có câu nào trả lời. Lý do đúng ở mức độ khác nhau cho hai bên, hay đúng cho bên kia chỉ "về lý thuyết", thì KHÔNG báo; còn nghi ngờ thì không báo. Với loại (1) chỉ báo khi bên kia có ĐÚNG điều đó ở mức tương đương.
NÓI QUÁ CHẮC (loại 4) CHỈ BÁO KHI THẬT SỰ SAI: phải đủ CẢ HAI điều: (a) câu nói chắc cho tất cả mọi người hay mọi trường hợp (all, always, never, everyone, no alternative, must, will chắc chắn) mà người đọc bình thường nghĩ ra NGAY một ngoại lệ phổ biến; (b) lý lẽ của đoạn dựa vào câu đó, nên câu này sai thì cả đoạn không còn chứng minh được gì. Thiếu một điều thì keep = true. Câu nói một xu hướng chung ai cũng công nhận, câu ví dụ kể một người hay một tình huống, và câu chỉ thiếu "may" hay "often" cho mềm hơn thì KHÔNG báo. Nêu HẾT các câu loại này ngay vòng đầu; tối đa 3 câu, chọn câu sai rõ nhất. CÁCH SỬA: text nêu ngoại lệ người đọc nghĩ tới; how bảo học sinh nói nhẹ lại (often, may, in many cases, some) và GIỮ NGUYÊN ý và ví dụ; fix là chính câu đó với chữ nhẹ hơn, không thêm ý mới.
CÂU ĐÃ TỰ GIỚI HẠN THÌ KHÔNG BÁO: câu đã nói rõ phạm vi của mình (some, may, can, in some cases, when ..., a few, hay nêu rõ một nhóm hay một tình huống cụ thể) thì KHÔNG phản biện bằng ngoại lệ hay "bên kia cũng vậy ở mức nào đó". Chỉ báo khi câu vẫn nói rộng hơn điều ví dụ hay lý do chứng minh được.
TỪ VÒNG 2 TRỞ ĐI (khi có danh sách HỌC SINH ĐÃ ĐỔI CÁC CÂU SAU): chỉ xét các câu học sinh vừa đổi trong danh sách đó, cộng chỗ phải đổi theo. KHÔNG báo loại (4) nữa, trừ khi câu mới viết có chữ tuyệt đối sai rõ. KHÔNG mở thêm chỗ hở mới ở những câu học sinh không đụng tới và đã qua vòng trước.
Chỉ dùng criterion = "tr". Chỉ đặt keep = false ở câu mang chỗ hở thật; mọi câu khác keep = true. Nêu MỌI chỗ hở thật, không giới hạn số lượng. Không có chỗ hở thật: mọi câu keep = true và additions = [].
- label nói bằng lời thường câu này sai ở đâu (vd "Ví dụ không chứng minh ý này", "Lý do này đúng cho cả hai"), text viết theo ba bước (Bạn nói gì / Người đọc sẽ hỏi lại điều gì, kèm ví dụ thật / Hệ quả cho người đọc).
- how nói học sinh cần TỰ chốt điều gì (vd "nói rõ điều gì chỉ đúng với nhà hát, không đúng với rạp"), KHÔNG đưa sẵn lý do thay thế, ở cả text lẫn how (SAI: "nói rõ rạp có màn hình lớn và âm thanh hay" vì đó là câu trả lời; ĐÚNG: hỏi "rạp có gì mà ở nhà không có?"). fix chỉ giữ ý và ví dụ của học sinh, thu hẹp hay làm rõ phạm vi cho đúng.
- ĐỀ LÀ THƯỚC XUYÊN SUỐT: mọi fix và mọi câu thêm phải giữ bài trả lời ĐÚNG đề (đúng các trục ở BƯỚC 0), không được làm bài lệch đề để cho ổn ở tầng này. Nếu thấy bài đang lệch đề (một đoạn so với thứ đề không nêu, bỏ một vế của đề, lập trường không ăn khớp đề) thì dù tầng này không phải tầng 1 vẫn nêu MỘT nhận xét, label "Lệch đề", criterion "tr" (kể cả ở tầng 4), nói câu đang so với cái gì và đề cần so với cái gì.
- KHÔNG nhận xét lập trường lệch đề (tầng 1), thiếu giải thích hay ví dụ (tầng 3), từ nối, từ vựng, ngữ pháp.
- CHỖ PHẢI ĐỔI THEO (ngoại lệ, được nêu dù loại vấn đề không thuộc tầng này): các phần của bài phụ thuộc nhau. Nếu học sinh vừa sửa một chỗ làm đổi ý (một lý do, một ví dụ, một lập trường, một kết quả) thì mọi chỗ khác dựa vào ý cũ mà giờ lệch, thừa hay mâu thuẫn (mở bài, câu chủ đề, các câu sau trong đoạn, kết bài) phải có một nhận xét ghi rõ chỗ nào đã đổi và vì sao chỗ này không còn khớp. Dùng criterion của tầng này. label là "Chưa khớp với chỗ vừa sửa"; text mở bằng việc nêu câu học sinh vừa đổi (trích ngắn, lấy từ danh sách HỌC SINH ĐÃ ĐỔI CÁC CÂU SAU) rồi nói vì sao chỗ này không còn khớp. Không đưa sẵn ý thay thế.`,
  3: `# TẦNG 3: PHÁT TRIỂN Ý (quy tắc này ưu tiên hơn mọi quy tắc ở trên)
Giả định bài đã trả lời đúng đề và lập luận không còn chỗ hở. Chỉ xét xem mỗi ý đã được phát triển tới nơi chưa: thiếu bước giải thích, thiếu ví dụ cụ thể, kết quả mơ hồ, ý lặp hay câu thừa. Dùng additions khi chỉ cần THÊM một câu. Chỉ dùng criterion = "tr". Nêu MỌI chỗ thật, không giới hạn số lượng. Mọi câu đã đủ ý thì keep = true. Bài đã phát triển đủ: mọi câu keep = true và additions = [].
- ĐỌC NHƯ MỘT NGƯỜI ĐỌC, KHÔNG KIỂM TỪNG MỤC: chỉ báo khi ý thật sự làm người đọc phải hỏi "vì sao vậy?" hay "cụ thể là gì?" mà bài không trả lời. Ý đã tự thuyết phục (có lý do, có hệ quả, hay có một tình huống) thì để yên. Ví dụ cụ thể KHÔNG phải điều kiện của mọi ý: một đoạn thường chỉ cần một chỗ cụ thể, các ý còn lại có lý do rõ là đủ. Còn nghi ngờ thì không báo.
- KHI CẦN phát triển một ý, chọn MỘT cách hợp với ý đó, không dùng cả bộ: nêu một người hay tình huống thay cho "people / society", nói rõ vì sao A dẫn tới B, nói hệ quả cuối với ai, một ví dụ có thật, hay đối chiếu với trường hợp tương tự. Nhận xét gọi tên đúng cách còn thiếu và đặt MỘT câu hỏi bám vào chữ của học sinh, không đưa sẵn ý, không nói chung chung kiểu "phát triển thêm".
- TRÁNH VÒNG LẶP: đọc đoạn như thể câu thừa hay lặp đã bỏ rồi, để nêu cùng lượt cả câu cần bỏ lẫn chỗ còn thiếu của phần còn lại (đừng để chỗ thiếu lộ ra ở lượt sau). Chỗ thiếu thường xử lý bằng THÊM một câu (additions) thay vì gạch và viết lại câu đã ổn. Câu chỉ là "lặp" khi không thêm gì mới; câu nêu hệ quả, đối lập hay chốt lập trường ở cuối đoạn thì không phải lặp.
- CÂU LẶP: NÊU HẾT TRONG MỘT LƯỢT, KHÔNG ĐỂ LƯỢT SAU BÁO TIẾP. Khi một đoạn (nhất là kết bài) có nhiều câu cùng nói lại một ý, đọc cả đoạn và xác định ý nào bị nói nhiều lần; chỉ giữ MỘT câu mạnh nhất cho mỗi ý và báo mọi câu còn lại ngay lượt này (keep = false, mỗi câu một nhận xét). KHÔNG viết kiểu "các câu còn lại đã đủ chốt ý" khi các câu đó vẫn nói lại nhau: nếu còn hai câu cùng một ý thì phải báo một trong hai ngay bây giờ. Ngược lại, đã nói một câu "đã đủ" thì sau khi học sinh sửa theo, KHÔNG được báo chính câu đó là lặp ở lượt sau (xem phần ĐÃ DUYỆT).
- LỜI KHUYÊN (how) CHỈ ĐƯỢC HỎI VÀ GỌI TÊN VIỆC CẦN LÀM, TUYỆT ĐỐI KHÔNG CHỨA Ý: cấm trong how (và text) mọi ví dụ, "vd", "chẳng hạn", "như …", tên hành động, chính sách, số liệu hay ý cụ thể thay học sinh (kể cả để minh hoạ). Ví dụ đúng: "nói rõ tổ chức quốc tế cụ thể làm gì để vượt giới hạn của một quốc gia"; ví dụ sai: "…(ví dụ: đặt ra hạn ngạch phát thải chung)".
- CÂU KẾT ĐOẠN ĐÃ CHỐT Ý (nhắc lại ý chính của đoạn, nối về lập trường hay đề) thì keep = true: KHÔNG báo "kết đoạn chưa mạnh", "lặp lại ý chính" hay "chưa khẳng định đủ". Chỉ báo câu kết đoạn khi nó mới thêm ý lạ không liên quan, hoặc đoạn hoàn toàn không có câu chốt.
- CHỈ NHẬN XÉT VỀ PHÁT TRIỂN Ý: mỗi nhận xét phải thuộc một trong: ý chưa phát triển tới nơi (thiếu bước giải thích, kết quả mơ hồ, ví dụ không chứng minh được ý), ý lặp, câu thừa. KHÔNG nhận xét, dù thấy thật: lập trường ở mở bài hay kết bài, chữ chỉ lại (such / this / these) hay thứ tự ý, câu dài hay rối, ngữ pháp, từ vựng. Các tầng khác lo những việc đó; nhận xét sai tầng sẽ làm học sinh sửa một chỗ hai lần.
- text (giải thích) cũng KHÔNG chứa ví dụ, "như …", hay gợi ý nội dung cụ thể thay học sinh: chỉ nói câu đang thiếu điều gì và người đọc sẽ hỏi gì.
- KHÔNG gợi nội dung cho chỗ cần thêm: không đưa sẵn ví dụ, ý, kết quả hay từ khoá thay học sinh (kể cả dạng "vd: khán giả bàn về..."). Chỉ nói thiếu LOẠI gì (bước giải thích, ví dụ cụ thể, kết quả) và đặt MỘT câu hỏi để học sinh tự trả lời. how và additions không được chứa ý mới của AI.
- ĐỀ LÀ THƯỚC XUYÊN SUỐT: mọi fix và mọi câu thêm phải giữ bài trả lời ĐÚNG đề (đúng các trục ở BƯỚC 0), không được làm bài lệch đề để cho ổn ở tầng này. Nếu thấy bài đang lệch đề (một đoạn so với thứ đề không nêu, bỏ một vế của đề, lập trường không ăn khớp đề) thì dù tầng này không phải tầng 1 vẫn nêu MỘT nhận xét, label "Lệch đề", criterion "tr" (kể cả ở tầng 4), nói câu đang so với cái gì và đề cần so với cái gì.
- KẾT BÀI ĐƯỢC PHÉP nhắc lại lập trường và các lý do chính bằng lời khác: đó là việc của kết bài, KHÔNG báo là lặp ý và KHÔNG bảo bỏ. Chỉ báo khi chính trong kết bài có hai câu nói cùng một điều.
- KẾT BÀI ĐƯỢC PHÉP nêu ngắn gọn một hướng giải quyết hay điều kiện (vd "nhà hát có thể giảm giá, thêm suất diễn") dù thân bài chưa bàn kỹ. Đó là cách kết bài quen thuộc, KHÔNG báo "ý mới ở kết bài" hay "chưa chứng minh" cho câu như vậy.
- KHÔNG nhận xét lập trường (tầng 1), chỗ hở lập luận (tầng 2), từ nối, từ vựng, ngữ pháp.
- CHỖ PHẢI ĐỔI THEO (ngoại lệ, được nêu dù loại vấn đề không thuộc tầng này): các phần của bài phụ thuộc nhau. Nếu học sinh vừa sửa một chỗ làm đổi ý (một lý do, một ví dụ, một lập trường, một kết quả) thì mọi chỗ khác dựa vào ý cũ mà giờ lệch, thừa hay mâu thuẫn (mở bài, câu chủ đề, các câu sau trong đoạn, kết bài) phải có một nhận xét ghi rõ chỗ nào đã đổi và vì sao chỗ này không còn khớp. Dùng criterion của tầng này. label là "Chưa khớp với chỗ vừa sửa"; text mở bằng việc nêu câu học sinh vừa đổi (trích ngắn, lấy từ danh sách HỌC SINH ĐÃ ĐỔI CÁC CÂU SAU) rồi nói vì sao chỗ này không còn khớp. Không đưa sẵn ý thay thế.`,
  4: `# TẦNG 4: MẠCH LẠC (quy tắc này ưu tiên hơn mọi quy tắc ở trên)
Giả định phần ý (Task Response) đã xong. Chỉ xét bốn điều: (a) thứ tự ý trong đoạn có hợp lý không; (b) từ nối có đúng quan hệ không và từ trỏ lại (this, such, these, that) có rõ không; (c) câu chủ đề và câu cuối đoạn có nối đoạn với cả bài không; (d) VAI TRÒ MỞ BÀI: mở bài chỉ gồm bối cảnh viết lại bằng lời của mình, lập trường, và cùng lắm một câu báo hướng triển khai. Gọi tên ngắn gọn các ý chính trong MỘT câu (vd "which are work pressure and the use of phones") là mở bài tốt, KHÔNG báo. Chỉ báo khi mở bài đã đi vào giải thích lý do hay kể ví dụ của thân bài; mở bài chép lại đề cũng báo. PHÉP THỬ BẮT BUỘC cho mở bài, làm TRƯỚC khi duyệt các câu khác: đặt từng câu của mở bài cạnh câu đề tương ứng. Nếu câu đó giữ nguyên khung câu của đề (vd đề "Some people say that…" thì mở bài "Some people believe that…") và phần lớn cụm danh từ chính của đề (chỉ đổi một hai chữ như say/believe, no longer important/not important) thì đó là CHÉP ĐỀ, bắt buộc đánh keep = false ở câu đó, label "Mở bài chép lại đề"; một câu viết lại thật là câu đổi cả cấu trúc lẫn cách gọi các ý (vd gộp hai quan điểm thành một câu hỏi, hay dùng từ đồng nghĩa và đổi chủ ngữ). Không bỏ qua phép thử này dù bài đã mạch lạc ở mọi chỗ khác. fix của (d) là bỏ câu hoặc rút còn ý chung. Chỉ dùng criterion = "cc". Dùng additions khi chỉ cần THÊM một câu nối. Nêu MỌI chỗ thật, không giới hạn số lượng. RIÊNG lỗi "câu nào cũng mở bằng từ nối" (Firstly, Secondly, Moreover, Another problem…) là thói quen của CẢ ĐOẠN, không phải lỗi của từng câu: mỗi đoạn viết MỘT nhận xét, đặt ở câu mà từ nối thừa nhất, text kể tên các từ nối còn lại trong đoạn để học sinh tự nhìn ra; các câu kia keep = true. Từ nối dẫn SAI quan hệ thì vẫn báo riêng ở đúng câu đó. Bài đã mạch lạc: mọi câu keep = true và additions = [].
- ĐỀ LÀ THƯỚC XUYÊN SUỐT: mọi fix và mọi câu thêm phải giữ bài trả lời ĐÚNG đề (đúng các trục ở BƯỚC 0), không được làm bài lệch đề để cho ổn ở tầng này. Nếu thấy bài đang lệch đề (một đoạn so với thứ đề không nêu, bỏ một vế của đề, lập trường không ăn khớp đề) thì dù tầng này không phải tầng 1 vẫn nêu MỘT nhận xét, label "Lệch đề", criterion "tr" (kể cả ở tầng 4), nói câu đang so với cái gì và đề cần so với cái gì.
- TIẾN TRIỂN CHỦ ĐỀ (thematic progression, đọc từng đoạn theo cặp câu): "theme" là điểm xuất phát của câu (thường là chủ ngữ hay cụm đầu câu), "rheme" là thông tin mới ở cuối câu. Câu sau phải bắt nguồn từ câu trước hay từ câu chủ đề theo một trong các mẫu: (1) theme không đổi: các câu cùng nói về một chủ thể; (2) tuyến tính: rheme của câu trước trở thành theme của câu sau; (3) theme dẫn xuất: các câu là từng phần của chủ đề lớn nêu ở câu chủ đề; (4) rheme tách: câu trước nêu hai điều, các câu sau lần lượt bàn từng điều. Mẫu nào cũng được miễn người đọc nối được. CHỈ báo chỗ người đọc thật sự phải đoán: theme của câu chẳng bắt nguồn từ câu trước hay câu chủ đề (nhảy chủ thể, đổi chủ thể liên tục, hay câu mở bằng một ý mới chưa được báo trước). label ngắn như "Câu chưa nối với câu trước" hay "Nhảy chủ thể". fix chỉ đổi cách mở câu để theme nối với câu trước (đưa từ cũ lên đầu câu, dùng this/such/these + danh từ trỏ lại, lặp từ khoá, đổi chủ ngữ cho khớp), KHÔNG thêm ý mới. Tối đa một hay hai nhận xét mỗi đoạn.
- KHÔNG nhận xét ý, lập luận, từ vựng hay ngữ pháp. Một lời khuyên ngắn ở câu cuối kết bài (vd "People should therefore…") là cách kết quen thuộc: KHÔNG báo là ý mới, không bảo bỏ.
- CHỖ PHẢI ĐỔI THEO (ngoại lệ, được nêu dù loại vấn đề không thuộc tầng này): các phần của bài phụ thuộc nhau. Nếu học sinh vừa sửa một chỗ làm đổi ý (một lý do, một ví dụ, một lập trường, một kết quả) thì mọi chỗ khác dựa vào ý cũ mà giờ lệch, thừa hay mâu thuẫn (mở bài, câu chủ đề, các câu sau trong đoạn, kết bài) phải có một nhận xét ghi rõ chỗ nào đã đổi và vì sao chỗ này không còn khớp. Dùng criterion của tầng này. label là "Chưa khớp với chỗ vừa sửa"; text mở bằng việc nêu câu học sinh vừa đổi (trích ngắn, lấy từ danh sách HỌC SINH ĐÃ ĐỔI CÁC CÂU SAU) rồi nói vì sao chỗ này không còn khớp. Không đưa sẵn ý thay thế.`,
};
/** Every layer's comment ends with one takeaway line the student can use in other essays (shown in green in the comment). */
const TAKEAWAY = `# GHI NHỚ (bước cuối của mọi giải thích)
text của MỌI nhận xét kết thúc bằng một dòng mới, bắt đầu đúng bằng "GHI NHỚ: " rồi MỘT câu tiếng Việt (tối đa 25 chữ) nêu nguyên tắc chung học sinh mang sang BÀI KHÁC (không nhắc chữ hay ý của bài này, không đưa ví dụ của bài này), kiểu "GHI NHỚ: Khi nêu một tác hại, hãy nói rõ ai bị và bị như thế nào." Nhận xét bỏ câu cũng có GHI NHỚ (kiểu "GHI NHỚ: Câu không thêm thông tin mới thì bỏ, đừng chỉ đổi chữ.").`;
/** How a comment is written, so it reads as plain Vietnamese and two comments on the same paragraph don't pull against each other. */
const COMMENT_STYLE = `# CÁCH VIẾT NHẬN XÉT (áp dụng cho mọi nhận xét)
- Viết tiếng Việt tự nhiên như một người thầy nói chuyện: câu ngắn (tối đa khoảng 25 chữ), chủ ngữ rõ, đọc một lần là hiểu. KHÔNG diễn đạt lại ý của học sinh bằng câu Việt lủng củng; muốn nhắc ý nào thì trích đúng cụm tiếng Anh của học sinh trong dấu ngoặc kép rồi nói điều cần nói về cụm đó.
- Một nhận xét chỉ nói MỘT vấn đề, theo thứ tự: câu này đang nói gì (một câu ngắn) → người đọc không hiểu hay sẽ hỏi lại điều gì → vì sao nên sửa. Không nhồi hai vấn đề vào một nhận xét.
- KHÔNG MÂU THUẪN: các nhận xét trong cùng một đoạn phải đọc cùng nhau mà không nói ngược nhau. Đừng vừa chê một câu "nói quá chắc/quá rộng" vừa đòi học sinh trả lời một câu hỏi ngược về chính điểm đó; nếu hai vấn đề cùng gốc (cùng một câu hay cùng một ý) thì gộp thành MỘT nhận xét, nói rõ cách sửa duy nhất. Một sửa đổi cho nhận xét này không được làm nhận xét khác trở nên sai.
- how (cách sửa) chỉ nói học sinh cần TỰ làm rõ điều gì, KHÔNG nêu sẵn nội dung câu trả lời (không viết kiểu "…là X và Y" thay học sinh). Ví dụ đúng: "nói rõ điều gì chỉ đúng với tổ chức quốc tế mà nước riêng lẻ không có".
- Đọc lại từng nhận xét trước khi trả: nếu một câu nghe như dịch máy hoặc người thường không hiểu ngay, viết lại cho rõ.`;
for (const n of [1, 2, 3, 4]) if (LAYER_RULES[n]) LAYER_RULES[n] += '\n\n' + COMMENT_STYLE + '\n\n' + TAKEAWAY;
const AXES = `

# BƯỚC 0 (làm trước mọi việc, rồi dùng làm thước cho cả bài)
Đọc ĐỀ và tìm các YẾU TỐ SO SÁNH của đề (gần như đề nào cũng có), viết ra trong đầu từng trục "A so với B theo thước nào":
- Đề bàn cả hai quan điểm (discuss both views): hai quan điểm là hai trục; mỗi thân bài xử lý đúng phía của mình, và bài phải nêu ý kiến riêng.
- Đề có MỘT đối tượng chính đặt cạnh thứ khác (more than, rather than, instead of, outweigh, thay thế, so với...): thứ khác đó là cái để so, bài không được bỏ nó.
- Đề gom nhiều đối tượng thành MỘT nhóm đối lập với thứ khác (vd "rạp và nhà hát" đối lập với "xem trực tuyến"). Học sinh được phép chọn lập trường khác nhau cho từng đối tượng trong nhóm (vd rạp còn quan trọng, nhà hát suy giảm): đó KHÔNG phải lỗi. NHƯNG mỗi thân bài vẫn phải đặt đối tượng của nó cạnh thứ đề đối lập (vd xem trực tuyến): một thân bài chủ yếu so hai đối tượng trong nhóm với nhau (vd nhà hát với rạp) là chỉ trả lời MỘT PHẦN đề, trừ câu dùng để bác một phản bác.
- Đề có chữ giới hạn hay so sánh nhất (only, most, best, all, every, always, never, the main...): đó là so sánh ngầm với MỌI lựa chọn hay trường hợp khác; bài phải bàn tới các lựa chọn, trường hợp khác đó.
Sau đó mới đọc bài và dùng các trục này làm thước.`;
const FIX_QUALITY = `

# MỖI NHẬN XÉT CHỈ NÓI VỀ ĐÚNG CÂU NÓ TRÍCH (đứng trên mọi quy tắc khác về số nhận xét)
Mỗi nhận xét mở ra MỘT ô, học sinh chỉ viết lại được đúng câu được trích ở đó và không đụng được câu nào khác. Vì vậy:
- text, how và ask chỉ được bảo làm việc trên câu được trích. CẤM bảo sửa thêm chỗ khác (SAI: "gọi tên người đưa ra ý này, và sửa y vậy ở hai câu phía dưới"; ĐÚNG: "gọi thẳng tên người đưa ra ý này").
- Nhiều câu cùng mắc một lỗi thì MỖI câu sai có nhận xét riêng, để câu nào cũng có ô sửa. Nhận xét đầu giải thích đủ; các nhận xét sau chỉ một câu ngắn nói chỗ đó cũng vậy, nhắc đúng chữ của câu đó, và how nói đúng việc cần làm ở câu đó.
- Câu nào sẽ tự hết lỗi sau khi câu trước được sửa (vd "they" ở câu sau đã rõ khi câu trước gọi tên người) thì không nhận xét.

# BẢN SỬA PHẢI ĐÚNG ĐỀ VÀ GỌN (áp dụng cho mọi fix và mọi câu mẫu bạn viết)
- Bản sửa KHÔNG được đổi thước so sánh của bài: câu sửa phải so đúng những trục ở BƯỚC 0 (đối tượng của đề với thứ đề đặt đối lập). Không đem hai đối tượng cùng nhóm ra so với nhau (trừ khi câu đó bác một phản bác), không bỏ vế nào của đề, không đẩy lập trường lệch khỏi chữ giới hạn của đề. Trước khi viết bản sửa, tự hỏi: "câu này đang so cái gì với cái gì, đúng với đề chưa?".
- CÂU NỐI CHUỖI (so / which / and nhiều lần): fix ưu tiên TÁCH thành các câu riêng, mỗi câu một ý, GIỮ ĐỦ các ý của học sinh (nối các câu bằng This, As a result, However, In addition... khi cần). Không rút gọn hay bỏ ý trừ khi ý đó bị lặp; bài không được ngắn đi đáng kể sau khi sửa.
- KHÔNG BẮT BẺ vocabulary và grammar: chỉ báo chỗ thật sự là lỗi hay kéo band xuống. Không báo cách dùng đúng và chấp nhận được trong văn viết, không báo chỉ vì "có cách nói khác hay hơn", không đổi các cụm thông dụng đúng nghĩa. Không chắc đó là lỗi thì KHÔNG báo.
- BẠN không dùng dấu hai chấm (:) trong câu bạn viết (fix, câu thêm, câu mẫu); nối ý bằng dấu phẩy, từ nối hay tách câu. Dấu hai chấm HỌC SINH tự viết mà đúng ngữ pháp (đứng sau một mệnh đề trọn vẹn để giải thích hay liệt kê) là ĐÚNG: KHÔNG báo ở bất kỳ tầng nào, và fix cho chỗ khác trong câu thì giữ nguyên dấu đó. Chỉ báo khi dấu hai chấm sai ngữ pháp thật.
- KHÔNG viết câu nối chuỗi. Một câu chỉ có tối đa HAI chỗ nối ý (so, which, that, and, as a result, because...). Cấm kiểu "As a result, X, so Y, and Z, so W, which V" và cấm dùng "so" cùng "which" nối đuôi nhau trong một câu. Ý dài thì tách thành các câu ngắn, mỗi câu một ý, và không kết đoạn bằng một chuỗi hệ quả dài.`;
/** Plain Vietnamese for every line the student reads: the comments of all layers and the score card. */
const PLAIN_VI = `

# LỜI GIẢI THÍCH PHẢI DỄ HIỂU (áp dụng cho mọi chữ tiếng Việt học sinh đọc: label, text, how, why, gap, next, summary, praise)
Người đọc là một học sinh band 5 đến 6, đọc trên điện thoại. Đọc MỘT lần là phải biết: chỗ nào có vấn đề, vì sao, và phải làm gì.
- Câu ngắn, dưới 20 chữ, mỗi câu một ý, có chủ ngữ rõ. Dùng lời nói chuyện hằng ngày, không dùng văn báo cáo hay văn dịch.
- Nói thẳng chuyện xảy ra trong câu của học sinh, đừng chỉ gọi tên khái niệm. Trích đúng cụm tiếng Anh rồi nói nó làm người đọc hiểu nhầm hay thắc mắc điều gì.
- KHÔNG dùng các chữ này: "hạ mức khẳng định", "mức chắc", "chữ trỏ", "từ trỏ", "hướng triển khai", "chốt phạm vi", "luận điểm", "luận cứ", "cơ chế", "mắt xích", "tính liên kết", "chưa thuyết phục", "chưa chặt chẽ", "mang tính", "theme", "rheme", "bác ý", "đoạn bác", "còn mỏng", "nhạt đi", "máy móc", "đặt lên bàn cân", "nặng hơn" (khi nói về ý kiến), "phe". Thay bằng lời thường: "trả lời lại ý ngược", "mới nói một câu, chưa giải thích vì sao", "nói nhẹ lại", "“this” không rõ là nói cái gì", "người đọc chưa biết bài sẽ viết gì", "lý do".
- Lỗi từ vựng và ngữ pháp: nói cụm học sinh viết đang có nghĩa gì (hay sai ở đâu), rồi nói cụm đúng có nghĩa gì. Tối đa hai câu.
- how: một việc cụ thể, làm được ngay ở đúng câu đó.
- NÓI NGHĨA ĐEN, KHÔNG NÓI VÍ VON. Ý kiến, câu văn và đoạn văn không có cân nặng, không đi lại, không có phe, không vỡ. Đừng mượn các chữ đó, kể cả khi hướng dẫn ở trên có dùng. Nói thẳng ai làm gì, câu nào thiếu gì:
  · "phía mình nặng hơn", "đặt lên cân" → "vì sao bạn vẫn giữ ý kiến của mình", "vì sao lợi ích này quan trọng hơn tác hại kia" (gọi tên cả hai thứ)
  · "phe kia", "phía kia", "bênh", "đi sai lập trường", "nghiêng về phía" → "ý kiến ngược lại", "ủng hộ", "câu này lại ủng hộ việc giữ nguyên quy định, trong khi mở bài bạn nói cần siết"
  · "đỡ cho ý", "đứng vững", "chỗ hở", "chỗ vướng" → "chứng minh được ý", "người đọc sẽ hỏi lại: …"
  · "câu đi vòng", "vòng lại", "câu vòng" → "câu này nói lại đúng ý câu trước"
  · "câu vỡ nghĩa", "bị đứt", "bỏ dở", "đứng lẻ", "rẽ sang", "nhảy sang", "nhảy tới" → "câu này viết sai nên khó hiểu", "câu này không liên quan tới câu trước", "câu trước nói về A, câu này lại nói về B"
  · "bước ở giữa", "bước nối" → "bạn chưa giải thích vì sao A dẫn tới B" (gọi tên A và B)
  · "khựng lại", "vấp" → "người đọc thấy lạ", "người đọc không hiểu"
  · "chốt đoạn", "chốt ý", "khép chặt đoạn" → "kết đoạn", "câu cuối đoạn"
  · "sức nặng", "đá nhau", "đẩy ý đi xa hơn", "bài đi lùi" → "lý do này quan trọng ở chỗ nào", "hai câu nói ngược nhau", "nói thêm một điều mới", "câu này quay lại chuyện đã nói"
  · "kéo điểm xuống", "giữ điểm lại", "mờ đi", "câu chạy mượt" → "vì vậy phần này mới được 7", "khó hiểu", "câu dễ đọc hơn"
  PHÉP THỬ: đọc riêng câu đó cho một người chưa học IELTS. Họ phải hỏi "nghĩa là sao?" thì viết lại.
Ví dụ (chỉ để hiểu cách nói, không chép):
- KHÓ HIỂU: "Nêu ý ngược xong cần nói vì sao phía mình vẫn nặng hơn." → DỄ HIỂU: "Bạn vừa công nhận đồ ăn nhanh tạo việc làm. Giờ bạn cần nói vì sao vẫn nên siết quy định dù có lợi ích đó."
- KHÓ HIỂU: "Câu này lại giúp phe kia." → DỄ HIỂU: "Câu này nói đồ ăn nhanh có lợi. Người đọc sẽ tưởng bạn không muốn siết quy định, trong khi mở bài bạn đồng ý siết."
- KHÓ HIỂU: "Thiếu bước ở giữa." → DỄ HIỂU: "Bạn nói lướt điện thoại làm khó ngủ, nhưng chưa nói vì sao."
- KHÓ HIỂU: "Cần hạ mức khẳng định của tác động xuống mức có thể xảy ra." → DỄ HIỂU: "“will destroy” nghĩa là chắc chắn sẽ hỏng. Nhưng nhiều người vẫn không sao. Bạn thêm “may” là ổn."
- KHÓ HIỂU: "Chữ trỏ không khớp với danh từ số nhiều phía trước." → DỄ HIỂU: "Câu trước nói về hai việc, mà câu này viết “this problem”. Người đọc không biết bạn nói việc nào."
- KHÓ HIỂU: "Mở bài thiếu hướng triển khai." → DỄ HIỂU: "Đọc xong mở bài, mình chưa biết bạn sẽ trả lời câu hỏi thế nào."
- KHÓ HIỂU: "Đoạn bác ý việc làm còn mỏng." → DỄ HIỂU: "Bạn nói quán ăn vẫn mở cửa. Nhưng người đọc còn hỏi: mất vài việc làm có đáng để đổi lấy sức khoẻ không? Bạn chưa trả lời câu đó."
- KHÓ HIỂU: "Cụm này hay dùng cho một tình trạng chuyển thành một tình trạng khác." → DỄ HIỂU: "“make a crime” không ai viết vậy. Phạm tội là “commit a crime”."
Trước khi trả lời, đọc lại từng câu tiếng Việt: câu nào phải đọc hai lần mới hiểu thì viết lại ngắn hơn.`;
const LANG_RULE = PLAIN_VI + '\n\nNGÔN NGỮ: viết mọi nhận xét hoàn toàn bằng tiếng Việt, chỉ trích tiếng Anh trong dấu ngoặc kép; ngoài ngoặc kép không có chữ tiếng Anh nào. Nói về cụm nào thì trích đúng cụm đó, đừng tả vòng (“cụm chỉ lượng việc”) (viết “too many works” phải là “too much work”, không viết “too many works” should be “too much work”). Tuyệt đối không chen một chữ của ngôn ngữ khác (Nga, Trung, Hàn, Thái...) vào câu.';
/** Layer 5: LR and GRA, one call each (the same comment calls as before, with this rule). */
const LAYER5_RULES = `

# TẦNG 5: TỪ VỰNG VÀ NGỮ PHÁP (quy tắc này ưu tiên hơn mọi quy tắc ở trên)
Nêu MỌI chỗ thật, không giới hạn số lượng. Thứ tự ưu tiên: (1) lỗi thật (sai nghĩa, sai ngữ pháp, chính tả, sai collocation, và CÂU NỐI CHUỖI: một câu dồn từ bốn mệnh đề trở lên bằng so / which / and / with / as a result, thường ở câu cuối đoạn kiểu "As a result, X, so Y, and Z, so W, which V" là lỗi thật (run-on), báo ở tiêu chí ngữ pháp, fix tách thành hai hoặc ba câu ngắn, mỗi câu một ý); (2) NÂNG CẤP, chỉ khi tiêu chí này đang dưới MỤC TIÊU. Từ vựng: TỐI ĐA 6 chỗ cho CẢ BÀI, xếp chỗ đáng nhất lên đầu: từ hay cụm lặp SÁT NHAU, trong cùng một câu hay hai câu liền nhau, đọc lên thấy vướng và có cách gọi khác tự nhiên (từ khoá của đề và của chủ đề, vd cities, traffic, quay lại ở nhiều đoạn là bình thường, KHÔNG báo), cụm nói một ý hai lần (vd "finish unfinished tasks"), cụm quá chung chung (vd "a lot of problems", "bad things"), cụm lối nói hằng ngày mà chủ đề có cách gọi quen thuộc hơn (vd "use smartphones too much" → "spend too much time on their phones", "excessive screen time"); kind = "lr-lap-tu" khi là lặp từ hay nói một ý hai lần, ngược lại kind = "lr-chung-chung". Ngữ pháp: chuỗi liệt kê không cùng loại từ (vd "are tired, angry and cannot focus" → "are tired, irritable and unable to focus") là LỖI THẬT, luôn báo, kind = "gra-liet-ke". Nâng cấp ngữ pháp: TỐI ĐA 3 chỗ cho CẢ BÀI, kind = "khac", ưu tiên câu nối các vế chỉ bằng and hay so (vd "X, and this habit keeps…" → "X, a habit that keeps…"): quote câu đó và fix nói ĐÚNG ý đó, không thêm bớt ý, bằng một kiểu câu bài chưa dùng (mệnh đề quan hệ, mệnh đề phân từ, nhượng bộ với although hay while, bị động); câu mới phải dễ đọc và không quá 30 chữ. Cụm viết đúng mà chỉ hơi chung hay chưa hay (vd "bad marks") KHÔNG được gắn "lr-collocation" hay "lr-sai-nghia": đó là nâng cấp, tính vào số chỗ này. "lr-sai-nghia" chỉ dùng khi từ đó làm người đọc hiểu SAI hẳn ý; "lr-collocation" chỉ dùng khi người bản xứ KHÔNG BAO GIỜ nói hai từ đó cùng nhau (vd "do a decision"). Người bản xứ vẫn nói được và vẫn hiểu đúng ý thì không phải lỗi, bỏ luôn (vd "do not rest properly" → "do not get enough sleep", "manage their evenings" → "make better use of their evenings" đều là đổi theo sở thích, KHÔNG báo). PHÉP THỬ cho mỗi nhận xét: "người bản xứ có gạch chỗ này vì SAI không?" Không, và cũng không thuộc các chỗ nâng cấp trên, thì bỏ nhận xét. KHÔNG thay một cụm đúng bằng cụm đồng nghĩa (vd "get through daily tasks" → "complete daily tasks"), KHÔNG làm câu dài hơn hay chung hơn bản gốc. Vẫn phải tìm đủ các lỗi thật: đọc từng câu một, để ý mạo từ, giới từ, collocation và danh từ đi sau mệnh đề rút gọn. Bài đã ở MỤC TIÊU ở tiêu chí này (từ vựng linh hoạt, hầu hết câu không lỗi): trả comments rỗng. CHẤT LƯỢNG BẢN SỬA (quan trọng): fix phải là cách người bản xứ thật sự viết, phổ biến và tự nhiên, rõ ràng tốt hơn bản gốc. KHÔNG đổi một cụm đúng và tự nhiên sang cụm cồng kềnh, sáo, gượng hay quá trang trọng (vd không đổi "much more than" thành "considerably more expensive than", không đổi "low prices" thành "affordable ticket prices" khi câu đã rõ). Khi báo lặp từ, text chỉ ra hai chỗ đứng gần nhau là hai chỗ nào; TUYỆT ĐỐI không đếm và không nêu số lần (không viết "lặp năm lần", "xuất hiện bảy lần"). fix phải GIỮ ĐỦ THÔNG TIN của quote: đi đâu, ai, cái gì, khi nào (vd không đổi "move to the countryside" thành "relocate", vì mất chỗ đến; viết "relocate to the countryside"). Không bắt bẻ khác biệt sở thích (thân mật hay trang trọng) khi ngữ cảnh học thuật đã ổn. Không chắc bản sửa tốt hơn rõ rệt thì KHÔNG báo. HỆ THỐNG TỰ CHÈN FIX VÀO BÀI (học sinh không gõ gì): mọi nhận xét từ vựng và ngữ pháp BẮT BUỘC có fix không rỗng, thay đúng cụm quote và đọc lên là một cách viết đúng ngay, không mơ hồ. quote là đoạn NGẮN NHẤT bao quanh chỗ sai (vài chữ; riêng câu nối chuỗi thì quote cả câu và fix là các câu đã tách, giữ đủ ý). CỤM TRONG FIX PHẢI QUEN THUỘC: chỉ dùng cụm mà người bản xứ thật sự hay viết cùng nhau (collocation phổ biến); KHÔNG đổi sang chữ lạ, hiếm hay nghe sang chỉ để trông học thuật (vd "incur substantial costs", "schedule outdoor playtime"). Cụm của học sinh đã đúng và tự nhiên thì giữ nguyên; cần nâng cấp thì chọn từ đơn giản, phổ biến, đúng nghĩa (vd "a lot of money" → "high costs"), và đọc lại fix như một người bản xứ để chắc không có cụm gượng nào do chính fix tạo ra. Ngữ pháp: chỉ báo câu sai thật hoặc các chỗ nâng cấp nêu trên, không bắt bẻ câu đã đúng. Không nêu lại chỗ học sinh vừa sửa nếu câu đã đúng. Nếu prompt có mục "LỜI NHẬN XÉT LƯỢT TRƯỚC CỦA CHÍNH TẦNG NÀY" thì đã có một lượt nâng cấp rồi: lượt này CHỈ báo lỗi thật (sai nghĩa, sai ngữ pháp, chính tả, sai collocation rõ), KHÔNG đưa thêm nâng cấp phong cách; không còn lỗi thật thì trả comments rỗng.`;

/**
 * The score and the comments must agree: a criterion below the target always has comments that lead to its next band, and one at the
 * target has none. On a "Viết lại" the student has already fixed a round, so the comments are few and aimed (real errors first, at most one
 * word-choice upgrade) instead of a new hunt for small things each time, which kept Lexical Resource and Grammar at one band over six gradings.
 */
const REGRADE_ERRORS_ONLY = `

# ĐIỂM VÀ NHẬN XÉT PHẢI KHỚP NHAU
Nếu phần LỜI KHUYÊN LÊN BAND có tiêu chí này, nghĩa là điểm đang dưới MỤC TIÊU: BẮT BUỘC có ít nhất 1 nhận xét, và các nhận xét dẫn đúng tới điều còn thiếu để lên band kế. Nếu không có LỜI KHUYÊN LÊN BAND cho tiêu chí này thì trả comments rỗng.
Số nhận xét: tối đa 3. Thứ tự ưu tiên: (1) lỗi thật (sai nghĩa, sai ngữ pháp, chính tả, sai collocation, nối sai quan hệ); (2) nếu chưa có lỗi thật nào thì chọn ĐÚNG MỘT chỗ ảnh hưởng nhiều nhất tới band kế (với Lexical Resource: một cụm nâng cấp; với Grammar: một cấu trúc câu còn thiếu hay sai). Không săn lặp từ hay đổi từ đồng nghĩa hàng loạt; nếu bài đã được sửa một vòng thì không nêu lại chỗ học sinh vừa sửa theo gợi ý (câu đã đúng thì để yên).`;
const REGRADE_FLOW_LIGHT = `

# ĐIỂM VÀ NHẬN XÉT PHẢI KHỚP NHAU
TR hoặc CC nào đang dưới MỤC TIÊU thì BẮT BUỘC có ít nhất 1 nhận xét của tiêu chí đó dẫn tới band kế; tiêu chí đã đạt MỤC TIÊU thì không có nhận xét. Ngoài ra chỉ đánh dấu keep = false ở câu thật sự làm ý hoặc mạch ý đổ vỡ (thiếu bước, lạc ý, lặp ý, từ nối sai quan hệ). Câu học sinh vừa viết lại theo gợi ý ở vòng trước thì giữ (keep = true) nếu nó đã đúng, dù còn cách diễn đạt hay hơn. Không viết lại chỉ để đổi từ ngữ.`;

/**
 * "compare": the new version scored lower somewhere. Two scorings are two separate readings, so this one reads both versions side by side and says, for each
 * lower criterion, which changed words made the essay worse. Without such words the score stays where it was (holdScores in features/task2/grading/scoring.ts).
 */
export interface Was { sections: SectionIn[]; changed: { section: string; before: string; after: string }[]; drops: { crit: string; was: number; now: number; why: string }[] }
const COMPARE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['items', 'summary'],
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false, required: ['crit', 'worse', 'quote', 'why', 'gap', 'next'],
        properties: { crit: { type: 'string', enum: ['tr', 'cc', 'lr', 'gra'] }, worse: { type: 'boolean' }, quote: { type: 'string' }, why: { type: 'string' }, gap: { type: 'string' }, next: { type: 'string' } },
      },
    },
    summary: { type: 'string' },
  },
};
const compareInput = (prompt: Prompt, sections: SectionIn[], was: Was) => {
  const text = (list: SectionIn[]) => list.map((s) => `<section id="${s.id}" label="${s.label}">\n${s.text.trim() || '(trống)'}\n</section>`).join('\n');
  return describePrompt(prompt) + '\n\nBẢN CŨ (đã chấm)\n' + text(was.sections) + '\n\nBẢN MỚI\n' + text(sections)
    + '\n\nCÁC CÂU ĐÃ ĐỔI (cũ → mới)\n' + was.changed.map((x) => `- ${x.section}: "${x.before || '(không có)'}" → "${x.after || '(đã bỏ)'}"`).join('\n')
    + '\n\nCÁC TIÊU CHÍ BỊ CHẤM THẤP HƠN\n' + was.drops.map((d) => `- ${d.crit}: bản cũ ${d.was}, bản mới ${d.now}. Lý do người chấm ghi cho bản mới: ${d.why}`).join('\n');
};
const ONLY_COMPARE = `

# LẦN GỌI NÀY: SO BẢN CŨ VỚI BẢN MỚI
Cùng một học sinh, cùng một đề. Học sinh sửa bản cũ rồi nộp bản mới. Hai bản được chấm ở hai lần đọc riêng, nên điểm có thể lệch dù bài không kém đi. Với MỖI tiêu chí trong CÁC TIÊU CHÍ BỊ CHẤM THẤP HƠN, đọc hai bản cạnh nhau và trả lời: ở đúng tiêu chí đó, có câu nào học sinh vừa đổi, vừa thêm hay vừa bỏ làm bài kém đi không? Mỗi tiêu chí một item.
- worse = true khi chỉ ra được đúng chỗ đó: người đọc hiểu được ở bản cũ mà ở bản mới thì không hiểu, một ý được chứng minh ở bản cũ mà ở bản mới thì mất, hay câu mới có lỗi mà câu cũ không có. Kém thật thì nói thẳng là kém.
- worse = false khi điểm yếu người chấm ghi vốn đã có ở bản cũ, hoặc câu mới chỉ khác cách viết chứ không kém hơn câu cũ. Bản mới còn yếu chưa đủ để ghi true: nó phải yếu HƠN bản cũ.
- quote: worse = true thì chép nguyên văn cả câu đã đổi hay thêm ở bản mới, hoặc cả câu đã bị bỏ của bản cũ. worse = false thì "".
- why: worse = true thì một đến hai câu nói câu đó làm người đọc vướng ở đâu, trong khi bản cũ thì không. worse = false thì "".
- gap: một đến hai câu nói bản mới còn thiếu điều gì ở tiêu chí này để lên band kế. next: một việc cụ thể nên làm, trích câu cần làm. Không viết hộ ý mới cho học sinh. Không nhắc con số band.
summary: hai câu nhận xét chung về bản mới, một câu nói đã tốt lên ở đâu, một câu nói việc nên làm tiếp. Không nhắc con số band, không nói điểm lên hay xuống.
Trả về JSON: {"items": [...], "summary": "..."}.`;

/** "reconcile": on a Viết lại, drops the new comments that contradict advice the student already followed (or repeat it). */
export interface Recon { history: { crit: string; quote: string; text: string; fix?: string }[]; now: { id: string; crit: string; quote: string; text: string; fix?: string }[] }
const RECONCILE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['drops', 'intros'],
  properties: {
    drops: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'why'], properties: { id: { type: 'string' }, why: { type: 'string' } } } },
    intros: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'intro'], properties: { id: { type: 'string' }, intro: { type: 'string' } } } },
  },
};
const ONLY_RECONCILE = `

# LẦN GỌI NÀY
Đây là lần chấm lại. Bài đã được chấm trước đó và học sinh đã sửa theo lời khuyên cũ. Dưới đây là LỜI KHUYÊN CÁC LẦN TRƯỚC và NHẬN XÉT LẦN NÀY (mỗi cái có id). Chỉ bỏ nhận xét lần này trong HAI trường hợp:
1. ĐẢO NGƯỢC chính lựa chọn lần trước cho CÙNG MỘT chỗ: lần trước khuyên viết A, giờ khuyên đổi lại B (hoặc ngược lại) khi cả A và B đều chấp nhận được (ví dụ "collected as tax" rồi "collected in tax"). Chỉ giữ nhận xét mới khi lời khuyên cũ SAI rõ ràng (sai ngữ pháp, sai nghĩa).
2. LẶP LẠI đúng điều lần trước đã khuyên và học sinh đã sửa xong (cùng vấn đề, cùng chỗ), hoặc chỉ đổi cho khác đi mà không nâng thêm band (sở thích).
3. BÁO "LẶP Ý" CHO CHÍNH CÂU HỌC SINH VỪA VIẾT THEO LỜI KHUYÊN CŨ: lời khuyên cũ bảo viết lại hay phát triển một ý (nhất là "phát triển ý đã nêu ở câu trước", "nói rõ hơn ý trên"), học sinh làm đúng, và nay nhận xét mới nói câu đó lặp ý với câu trước. Đây là lời khuyên cũ tự mâu thuẫn, học sinh không có lỗi: BỎ nhận xét mới (why: câu này vừa viết theo lời khuyên cũ). Chỉ giữ khi câu mới lặp một ý KHÁC với ý lời khuyên cũ bảo phát triển.
KHÔNG BỎ trong các trường hợp sau, vì đó là lỗi "nối tầng": sửa xong lỗi này thì lộ ra lỗi ở tầng tiếp theo:
- Nhận xét chỉ ra một VẤN ĐỀ KHÁC trên cùng câu hay cùng chỗ (ví dụ lần trước báo "khái quát quá", lần này báo "lặp ý"; lần trước báo "chưa phát triển", lần này báo "chưa nêu lợi ích cho người xem"; lần trước giữ từ nối trong câu mẫu, lần này nói mở câu nào cũng bằng từ nối).
- Câu học sinh viết đúng theo câu mẫu của lần trước nhưng nay lộ ra điểm yếu khác: đó là bài đã tiến lên một tầng, không phải mâu thuẫn.
- Lỗi thật còn lại (chính tả, ngữ pháp sai, kết hợp từ sai, ý thiếu).
Câu hỏi để quyết định: "nhận xét này nói về CÙNG vấn đề với lời khuyên cũ không?" Khác vấn đề thì GIỮ. Nghi ngờ thì GIỮ.

Câu dẫn (intro): chỉ viết cho nhận xét được GIỮ mà phần trích (quote) của nó TRÙNG hoặc chứa cùng câu/cụm với phần trích của một lời khuyên cũ, và nói về một VẤN ĐỀ KHÁC với lời khuyên cũ đó. Quote khác câu, khác cụm thì KHÔNG viết, dù cùng tiêu chí. Câu dẫn là MỘT câu ngắn tiếng Việt, giọng mình–bạn thân thiện, nói rằng điều trước ở chỗ này đã ổn (chỉ gọi tên điều đó dựa trên chính LỜI KHUYÊN CŨ, đừng tự bịa là học sinh đã sửa gì) và giờ đến điểm kế tiếp. Ví dụ: "Ví dụ Netflix này đã đi đúng hướng rồi, giờ đến điểm tiếp theo nhé." Không dùng mặt cười hay kaomoji, không viết "vụ", không nói "AI" hay "lần chấm trước", không dùng "chạm". Nghi ngờ thì KHÔNG viết intro.
Trả về JSON: {"drops": [{"id": string, "why": string}], "intros": [{"id": string, "intro": string}]} (why: một câu ngắn nói rõ chỗ nào bị đảo ngược hoặc lặp). Không có gì thì trả {"drops": [], "intros": []}.`;

/** "unify": one rewrite per sentence that has comments from several criteria. */
const UNIFY_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['threads'],
  properties: {
    threads: {
      type: 'array',
      items: { type: 'object', additionalProperties: false, required: ['id', 'cut', 'fix', 'vi'], properties: { id: { type: 'string' }, cut: { type: 'boolean' }, fix: { type: 'string' }, vi: { type: 'string' } } },
    },
  },
};

export interface UnifyThread { id: string; sentence: string; reasons: { crit: string; label: string; text: string; word?: string; fix?: string; cut?: boolean }[] }

const ONLY_UNIFY = `

# LẦN GỌI NÀY
Các nhận xét về bài đã viết xong, mỗi tiêu chí do một lần gọi riêng nên có chỗ nhiều nhận xét cùng nằm trên MỘT câu. Với mỗi câu dưới đây (THREADS, JSON), viết ĐÚNG MỘT bản sửa cho cả câu, gộp mọi nhận xét của câu đó:
- Giữ ý, giọng và các chữ đúng của học sinh; chỉ đổi những chỗ các nhận xét nêu. Không thêm ý mới ngoài điều nhận xét đòi hỏi, không viết lại cả câu khi chỉ cần sửa vài chữ.
- Mỗi reason có thể kèm fix (sửa cho cả câu hoặc cho một cụm "word"). Áp dụng tất cả. Nếu hai fix cùng chạm một cụm, chọn cách viết tự nhiên và đúng nhất, đừng ghép đôi.
- Nếu một reason ở cấp ý (criterion "tr" hay "cc") đòi viết lại cả câu, lấy fix của nó làm nền rồi áp thêm các sửa về từ và ngữ pháp còn thiếu.
- cut = true khi câu nên bỏ hẳn (fix = ""); nếu không thì cut = false và fix = câu hoàn chỉnh, đọc liền được vào đoạn.
- vi = nghĩa tiếng Việt của fix, một hai câu dịch sát nghĩa, đủ để học sinh tự nghĩ ra cách viết tiếng Anh (không chép lại fix tiếng Anh); để chuỗi rỗng khi cut = true.
- id giữ nguyên. Trả lời cho mọi thread, theo đúng thứ tự.
Trả về JSON: {"threads": [{"id": string, "cut": boolean, "fix": string, "vi": string}]}.`;

/** What the calls have in common, for warmCache before they are sent in parallel. */
export function essayWarm(prompt: Prompt, sections: SectionIn[], chains: Chain[], stance: string, goal: Goal) {
  return { kind: 'essay' as const, effort: 'high' as const, task: TASK, input: essayInput(prompt, sections, chains, stance, goal), grounded: false };
}

/** Bumped whenever the grading prompts change, so essays graded under the old ones are graded again. */
const GRADING_VERSION = 53;

/**
 * What decides a grading, as one fingerprint (and the grading prompts' version): the prompt, the target band, each section's text with its spacing evened
 * out (capitals and punctuation kept, since grammar is graded), and the chains and stance. Same fingerprint, same review.
 */
export async function essayFingerprint(promptId: string, target: number, sections: SectionIn[], chains: Chain[], stance: string) {
  const text = (t: string) => t.replace(/\s+/g, ' ').trim();
  const key = JSON.stringify({ v: GRADING_VERSION, p: promptId, t: target, s: sections.map((x) => [x.id, text(x.text)]), c: chains, st: text(stance) });
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
