/** "Nộp bài": the AI scores the essay on TR / CC / LR / GRA by the official band descriptors, and every comment quotes the essay. */
import type { Prompt } from '@/content/prompts';
import type { Chain } from '@/features/task2/chainlab/types';
import { CRITERIA } from '@/features/task2/desk/scoring';
import { ERROR_TYPES, kindRules, OTHER_KIND, typesOf } from '@/lib/error-types';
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
  required: ['position', 'criteria', 'summary', 'praise'],
  properties: {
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
const ONLY_SCORES_FREE = SKELETON_TASK + '\nTrả về JSON: {"position": {...}, "criteria": {...}, "summary": string, "praise": string, "skeleton": {...}}.';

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
        required: ['sectionId', 'sentences'],
        properties: {
          sectionId: { type: 'string' },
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

const ONLY_SCORES = '\n\n# LẦN GỌI NÀY\nTrước khi chấm, điền position: claim = mệnh đề đề bài đưa ra, chép đủ mọi chữ giới hạn (tần suất, mức độ, phạm vi, ai, ở đâu); answer = câu trả lời của bài cho đúng mệnh đề đó, một câu tiếng Việt, theo mở bài và kết bài; answers_claim = bài có nói đồng ý hay không (hay mức độ) với CHÍNH mệnh đề đó, kể cả chữ giới hạn, không phải trả lời một câu khác như lợi hay hại nhiều hơn; body_supports = thân bài có chứng minh đúng câu trả lời đó không (không bênh điều ngược với chữ giới hạn, và nếu lập trường nói một phía nặng hơn thì bài có thật sự đặt hai phía lên cân, không chỉ kể song song). answers_claim hay body_supports là false thì why của TR nói rõ vì sao; vẫn chấm TR theo bảng band, không đặt trần điểm.\nabsolute = chữ tuyệt đối trong mệnh đề của đề ("all", "every", "only", "always", "never", "the best", "the most important"…), chép đúng chữ; "" nếu không có. full_agree = bài đồng ý hoàn toàn (hay gần như hoàn toàn) với mệnh đề, không giới hạn lại. absolute_argued = thân bài có thật sự bàn tới chữ tuyệt đối đó (xét trường hợp ngoại lệ, những người hay nơi khó áp dụng, hay so với các cách khác); false nếu chỉ nêu lợi ích chung. Khi absolute khác "" mà full_agree = true và absolute_argued = false, luôn viết asks và reuse như với "wrong". fit: "ok" khi answers_claim và body_supports đều true. "adjust" khi thân bài vẫn bàn đúng điều đề hỏi, chỉ lập trường lệch một chữ giới hạn hay chưa so sánh đủ, nên chỉ cần sửa lập trường và vài câu chủ đề, câu kết đoạn. "wrong" khi bài trả lời một câu hỏi khác. Phép thử: câu nhắc lại đề ở mở bài có nói đúng điều đề hỏi không, với đúng nghĩa các chữ khoá? Nếu nó nhắc lại thành một mệnh đề khác (đổi nghĩa chữ khoá, vd "entitled to time off" thành "should not work") và thân bài lập luận theo mệnh đề khác đó (bênh hay bác điều đề không nói), thì là "wrong", kể cả khi thân bài cùng chủ đề và nêu được vài ý dùng lại được. Các trường hợp "wrong": đọc sai điều đề hỏi (vd đề hỏi người cha có nên ĐƯỢC NGHỈ PHÉP (entitled to time off) mà bài bàn người cha có nên ĐI LÀM hay không), hay đề hỏi so sánh mà cả bài chỉ bàn một bên (đề có "more… than", "outweigh", "rather than", "the best", "the only", "the most important" mà bài không hề đặt điều đề nêu cạnh bên kia hay các cách khác: chỉ kể lợi ích, hay lợi và hại, của riêng điều đề nêu); thân bài bàn chuyện khác nên sửa vài câu không cứu được. Đề có chữ tuyệt đối ("all", "every", "only", "always", "never", "the best", "the most important") mà bài đồng ý hoàn toàn nhưng không hề bàn tới chữ đó (không xét trường hợp ngoại lệ, không xét các cách khác): cũng là "wrong", vì chữ tuyệt đối gần như không chứng minh được (luôn có ngoại lệ) và sửa vài câu không cứu được lập trường. fit = "wrong" thì why của TR nói rõ vì sao; vẫn chấm TR theo bảng band, không đặt trần điểm. asks: khi fit khác "ok", một câu tiếng Việt nói đề thật sự hỏi gì, nhắc đúng những chữ khoá (vd "Đề hỏi có nên cho MỌI người cha QUYỀN nghỉ phép sau khi con ra đời không, không phải người cha có nên ngừng đi làm"); "" khi ok. Với chữ tuyệt đối, asks nói rõ chữ đó gần như không chứng minh được và gợi ý không đồng ý hay chỉ đồng ý một phần với ranh giới rõ (vd "Đề nói MỌI người cha. Gần như luôn có ngoại lệ (người làm tự do, công ty rất nhỏ), nên lập trường dễ bảo vệ nhất là chỉ đồng ý một phần: hầu hết người cha nên có quyền này, nhưng không phải mọi người trong mọi công việc"). reuse: khi fit = "wrong", 1–3 câu tiếng Việt nói ý nào của học sinh vẫn dùng lại được cho đúng câu hỏi và dùng thế nào, chỉ rõ đoạn (vd "Ý ở Thân bài 1 về thu nhập gia đình thành lý do nghỉ phép nên có lương hoặc ngắn ngày"); "" khi khác.\nChỉ trả về position, criteria, summary và praise. KHÔNG viết comments; các nhận xét chi tiết do những lần gọi khác viết. Vẫn đọc kỹ cả bài và chấm đúng theo bảng mô tả band ở trên. Trả về JSON: {"position": {...}, "criteria": {...}, "summary": string, "praise": string}.\nQUY TẮC VIẾT LỜI: summary, praise và why, gap, next được nhắc điểm và band (để giải thích trích đoạn bảng band), nhưng phải khớp đúng điểm bạn vừa chấm trong lần gọi này. Chỉ nói về bài đang chấm, không lặp lại nhận xét hay điểm của lần trước.';
const ONLY_COMMENTS = (id: string, name: string) => `\n\n# LẦN GỌI NÀY\nChỉ viết nhận xét chi tiết (comments) cho MỘT tiêu chí: ${name} (criterion = "${id}"). Không chấm điểm, không viết summary hay praise, không nhận xét tiêu chí khác (các lần gọi khác làm phần đó). Đọc hết cả bài và nêu mọi chỗ làm bài mất điểm ở tiêu chí này.` + (id === 'lr' || id === 'gra' ? LR_GRA_SPLIT : '') + (id === 'lr' ? LR_UPGRADE : '') + FIX_FIELDS(id) + kindRules([id]) + `\nTrả về JSON: {"comments": [...]}.`;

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
3. Tự kiểm tra trước khi trả lời: đọc lần lượt các câu keep và các fix (fix rỗng = câu bị bỏ) của một đoạn, đoạn văn phải đọc liền thành đúng bản ở bước 1. Rồi đọc mở bài, câu chủ đề và câu cuối của từng thân bài, và kết bài, đều theo bản đã sửa: tất cả phải nói cùng final, và mỗi thân bài là một lý do cho final. Học sinh sẽ sửa hết, nên mỗi fix phải nối được với câu đứng trước và sau nó TRONG BẢN ĐÃ SỬA.
- Đoạn đã đạt MỤC TIÊU ở cả TR và CC: mọi câu keep = true. Không bịa lỗi.
- criterion = "tr" khi chỗ đó là về ý: câu thừa hay lạc ý, ý lặp không thêm gì, thiếu bước, khái quát hay phóng đại quá mức, lập trường chưa rõ. criterion = "cc" khi về cách nối và sắp ý: câu không nối vào câu trước, từ nối sai quan hệ hay máy móc, chữ trỏ không rõ, thứ tự ý.
- fix là câu đúng hoàn chỉnh ở band MỤC TIÊU: nếu câu gốc có lỗi từ vựng hay ngữ pháp thì fix sửa luôn.
- Với mỗi câu keep = false (trừ câu được gộp vào câu trước):
  - label: vấn đề, 2–6 chữ, lời thường. text: tiếng Việt, khoảng 40 chữ, vì sao đó là vấn đề và giám khảo nghĩ gì khi đọc tới đó.${kindRules(['tr', 'cc'])}
  - vi: nghĩa tiếng Việt tự nhiên của fix ("" khi bỏ câu).
  - how: CÁCH SỬA: MỘT câu chỉ dẫn tiếng Việt, viết thường ở đầu, bắt đầu bằng động từ ("bỏ câu này…", "gộp…", "viết lại…", "thêm…", "nói rõ…"), nói đúng điều fix làm. Không đặt câu hỏi, không chép sẵn câu tiếng Anh.
Trả về JSON: {"position": {"student": string, "bodies": string, "wrong": boolean, "final": string}, "paragraphs": [{"sectionId": string, "sentences": [{"sentence": string, "keep": boolean, "criterion": "tr"|"cc", "label": string, "kind": string, "text": string, "fix": string, "vi": string, "how": string, "join": number}]}]}.`;

/** LR also lifts the student's own plainest words toward the target band, not only errors. */
const LR_UPGRADE = `

# NÂNG CẤP TỪ (theo MỤC TIÊU)
Ngoài lỗi, khi MỤC TIÊU cao hơn điểm LR của bài: thêm nhận xét NÂNG CẤP cho những từ hay cụm thông dụng nhất mà học sinh lặp lại hoặc dùng chung chung (vd "watching TV" lặp nhiều lần, "dangerous activities", "a lot of problems"). Tối đa 2 nhận xét nâng cấp khi MỤC TIÊU là 7, tối đa 4 khi là 8 hoặc 9. Mỗi nhận xét: quote = đúng cụm đó (một lần xuất hiện, chỗ dễ thấy nhất), fix = cụm chính xác hơn, ít phổ biến hơn, đúng collocation và đúng nghĩa câu của học sinh, thay thẳng được vào câu (vd "harmful content", "screen time"); label nói hậu quả (vd "Từ này lặp lại nhiều lần", "Từ này chung chung"); text nói vì sao cụm mới chính xác hơn và nó giúp tới band MỤC TIÊU thế nào. Chọn cụm hợp với câu đó, không dùng từ đao to khó hiểu.`;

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

/** The band the student is aiming for (chosen once at onboarding) and, on a Viết lại, the scores it starts from. */
export interface Goal { target: number; prev?: { tr: number; cc: number; lr: number; gra: number } | null; fixed?: { before: string; after: string }[] }

const essayInput = (prompt: Prompt, sections: SectionIn[], chains: Chain[], stance: string, goal: Goal) => {
  const words = sections.reduce((n, s) => n + (s.text.trim() ? s.text.trim().split(/\s+/).length : 0), 0);
  const essay = sections.map((s) => `<section id="${s.id}" label="${s.label}">\n${s.text.trim() || '(trống)'}\n</section>`).join('\n');
  const prev = goal.prev ? `\n\nĐIỂM LẦN TRƯỚC: TR ${goal.prev.tr}, CC ${goal.prev.cc}, LR ${goal.prev.lr}, GRA ${goal.prev.gra}` : '';
  const aim = goal.target < 9 ? ` (nếu bài đã đạt hoặc vượt band ${goal.target} thì coi MỤC TIÊU là band ${goal.target + 1}: mọi nhận xét, bản viết lại và nâng cấp từ nhắm band ${goal.target + 1})` : '';
  const fixed = goal.fixed?.length ? '\n\nHỌC SINH VỪA SỬA (bản mới đã nằm trong bài dưới đây; lỗi ở các chỗ này đã được sửa nên không tính nữa, chấm bản mới như một bài mới theo bảng band):\n' + goal.fixed.map((x) => `- "${x.before}" → "${x.after}"`).join('\n') : '';
  return describePrompt(prompt) + `\n\nMỤC TIÊU: band ${goal.target}` + aim + prev + fixed + '\n\n' + describeChains(prompt, chains, stance) + `\n\nBÀI VIẾT (${words} từ)\n` + essay;
};

/**
 * An essay review is four AI calls: "scores" (bands, descriptor quotes, why/gap/next, summary, praise), "flow" (the TR and
 * CC comments, from one rewrite of each paragraph), and "lr" and "gra" (their comments). Each is its own request, streamed
 * straight to the browser, which parses the reply (features/task2/desk/essay-parse.ts). "tr" and "cc" alone are kept for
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

export function essayCall(part: string, prompt: Prompt, sections: SectionIn[], chains: Chain[], stance: string, goal: Goal, threads?: UnifyThread[], recon?: Recon, advice?: Advice) {
  const input = essayInput(prompt, sections, chains, stance, goal);
  if (part === 'reconcile') return { kind: 'essay' as const, effort: 'medium' as const, task: TASK, tail: ONLY_RECONCILE, schema: RECONCILE_SCHEMA, input: input + '\n\nLỜI KHUYÊN CÁC LẦN TRƯỚC (JSON):\n' + JSON.stringify(recon?.history || []) + '\n\nNHẬN XÉT LẦN NÀY (JSON):\n' + JSON.stringify(recon?.now || []), grounded: false };
  if (part === 'unify') return { kind: 'essay' as const, effort: 'medium' as const, task: TASK, tail: ONLY_UNIFY, schema: UNIFY_SCHEMA, input: input + '\n\nTHREADS:\n' + JSON.stringify(threads || []), grounded: false };
  // The calls share TASK and the essay (cached, written once by essayWarm); only the tail differs.
  if (part === 'scores') {
    const free = !chains.length;
    return { kind: 'essay' as const, effort: 'high' as const, task: TASK, tail: ONLY_SCORES + (free ? ONLY_SCORES_FREE : ''), schema: free ? FREE_SCORE_SCHEMA : SCORE_SCHEMA, input, grounded: false };
  }
  if (part === 'flow') return { kind: 'essay' as const, effort: 'high' as const, task: TASK, tail: ONLY_FLOW, schema: FLOW_SCHEMA, input: input + adviceText(part, advice), grounded: false };
  const name = CRITERIA.find(([id]) => id === part)[1];
  return { kind: 'essay' as const, effort: 'high' as const, task: TASK, tail: ONLY_COMMENTS(part, name), schema: COMMENTS_SCHEMA([part]), input: input + adviceText(part, advice), grounded: false, lite: true };
}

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
const GRADING_VERSION = 12;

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
