import type { GuideId } from '@/core/guide/ids';

/** Points at a place on the screen (`data-tour`), with one or two sentences beside it. `phone*`: said or pointed at differently on a phone. */
export interface Tip { kind: 'tip'; target: string; text: string; phoneTarget?: string; phoneText?: string }
/** A card in the middle of the screen, before the tips. */
export interface Popup {
  kind: 'popup'; title: string; art?: string; lead?: string; steps?: string[];
  /** A mạch ý as an example: English, Vietnamese. */
  chain?: [string, string][]; why?: string; foot?: string; button: string;
  /** The button when no tip follows. */
  alone?: string;
}
/** The writing workflow, one slide at a time (Carousel.tsx). */
export interface Slides { kind: 'slides'; task1?: boolean }
export type Step = Tip | Popup | Slides;

const tip = (target: string, text: string, phone?: { target?: string; text?: string }): Tip => ({ kind: 'tip', target, text, phoneTarget: phone?.target, phoneText: phone?.text });

/** Guides about a moment (a comment arrived, a box is done): they open by themselves once, and "?" leaves them out. */
export const MOMENTS: ReadonlySet<GuideId> = new Set<GuideId>(['drill-note', 'drill-done', 'challenge-go', 'challenge-next']);

/** What every guide says. **Words** are bold; {name} comes from the screen (`vars`). */
export const GUIDES: Record<GuideId, Step[]> = {
  library: [tip('library-card', 'Thích đề nào thì bấm đề đó nha. Lười chọn thì có **Đề ngẫu nhiên** nè (¬‿¬)')],
  mode: [tip('modes', '**Tự viết**: bạn tự viết hết, rồi AI chấm.\n**Viết có hướng dẫn**: mình chỉ từng bước, từ chọn hướng bài tới viết từng câu. Chưa quen Task 2 thì chọn cái này nha.')],
  write: [{ kind: 'slides' }],
  'task1-library': [tip('library-card', 'Đề mới thi nằm trên cùng nha. Bấm một đề là viết được liền, lười chọn thì có **Đề ngẫu nhiên** nè (¬‿¬)')],
  'task1-write': [{ kind: 'slides', task1: true }],
  'task1-chart': [tip('t1-chart', 'Nhìn biểu đồ mà hông chắc chỗ đó là bao nhiêu hả? **Bấm vô biểu đồ** là hiện số liền nè. Bấm lại lần nữa là tắt nha.')],

  direction: [
    { kind: 'popup', art: 'woman-brainstorming-and-choosing-ideas', title: 'Viết có hướng dẫn', steps: ['Chọn hướng bài: bạn phản đối, đồng ý hay cân bằng', 'Dựng mạch ý cho từng thân bài', 'Viết bài, mỗi lần một câu'], button: 'Bắt đầu' },
    tip('directions', 'Bạn nghĩ sao về đề này? Chọn một cột nha, mỗi cột ghi sẵn từng phần của bài sẽ nói gì.',
      { target: 'direction', text: 'Bạn nghĩ sao về đề này? Chọn một thẻ nha, mỗi thẻ ghi sẵn từng phần của bài sẽ nói gì. Kéo xuống là thấy **{second}** với **{third}**.' }),
    tip('direction-next', 'Chọn xong rồi thì qua **Dựng mạch ý** thoai.'),
  ],
  chains: [tip('chain-card', 'Mỗi thân bài là một mạch ý. Điền **{start}** với **{end}** trước nha, rồi mới viết mấy bước ở giữa.')],
  guided: [
    tip('guided-frame', 'Khung câu với vài từ nên dùng, mình để sẵn cho bạn rồi nè.'),
    tip('guided-box', 'Viết nguyên câu vào đây rồi bấm **Câu tiếp**. Bí quá thì bấm **Vẫn bí? Gợi ý chi tiết** nha.'),
  ],

  statements: [tip('statement-card', 'Mỗi thẻ là một chủ đề, trong đó có vài mạch ý. Bấm một thẻ để tập, hoặc bấm **Câu ngẫu nhiên** cho lẹ nha.')],
  drill: [
    {
      kind: 'popup', title: 'Mạch ý là gì nè?', lead: 'Là từng bước giải thích vì sao chuyện này dẫn tới chuyện kia. Ví dụ nha:',
      chain: [['Working from home', 'Làm việc ở nhà'], ['People do not travel to the office', 'Mọi người không phải đi tới văn phòng'], ['There are fewer cars on the road', 'Trên đường có ít xe hơn'], ['Less air pollution', 'Không khí bớt ô nhiễm']],
      why: '**Đi thi rất cần phần này.** Trong 1 bài Task 2, việc giải thích ý của bạn một cách đầy đủ là siêu siêu cần thiết đó nhê :\')',
      foot: 'Câu đầu với câu cuối có sẵn rồi, bạn viết mấy bước ở giữa thoai.', button: 'Viết thử',
    },
    tip('chain-step', 'Viết bước đầu tiên ở đây, một câu tiếng Anh ngắn là được. Bấm Enter để thêm bước nữa nha.'),
    tip('chain-hint', 'Chưa nghĩ ra hả? Bấm **Gợi ý** nha, mỗi câu được 2 lượt.'),
    tip('chain-check', 'Viết xong thì bấm **Kiểm tra**, AI đọc rồi nói bước nào chưa rõ. AI cũng có lúc nói sai, đừng tin 100% nha (¬‿¬)'),
    tip('help', 'Lỡ quên cách làm thì bấm dấu **?** này, mình chỉ lại từ đầu cho nè.'),
  ],
  'drill-note': [tip('chain-note', 'Câu nào chưa rõ là có nhận xét ở đây nè. Bạn tự sửa câu có cùng số, rồi bấm **Kiểm tra lại** nha.',
    { target: 'chain-mark', text: 'Câu tô màu là câu chưa rõ nè. Bấm vào số để đọc nhận xét, tự sửa rồi bấm **Kiểm tra lại** nha.' })],
  'drill-done': [tip('chain-done', 'Hết nhận xét, vậy là xong hộp này rùi đó! Bấm **Hoàn thành** để qua hộp khác nha.')],

  challenge: [
    {
      kind: 'popup', art: 'scuba-diver-opening-treasure-chest-of-opportunities', title: 'Thử thách này làm gì nè?',
      steps: ['Mở 4 hộp bạn thích, mỗi hộp viết một mạch ý ngắn', 'Chép sample, chỉ mở bài với thân bài 1 thoai', 'Mở 4 hộp còn lại', 'Viết một đoạn văn', 'Tải ảnh recap, khoe lên Threads rồi nhận hộp quà Pro'],
      foot: 'Hông cần làm hết trong một ngày đâu, xong hộp nào mình lưu hộp đó nha.', button: 'Mở hộp đầu tiên', alone: 'Hiểu rồi',
    },
    tip('challenge-box', '8 hộp đó, thích hộp nào thì mở hộp đó nha. Làm xong một hộp rồi mới mở được hộp khác.'),
  ],
  'challenge-go': [tip('challenge-go', 'Bấm **Làm hộp này** là vô luôn. Mỗi hộp có vài câu ngắn thoai.')],
  'challenge-next': [tip('challenge-next', '1 trên 4 hộp rồi nè (๑˃ᴗ˂)ﻭ Thêm 3 hộp nữa là qua bước 2. Mệt thì mai làm tiếp, mình lưu hết rồi nha.')],
  'challenge-write': [tip('paragraph-box', 'Giờ viết mạch ý của bạn thành một đoạn văn nha. Các bước có sẵn bên trái, cứ viết lần lượt từng bước.',
    { text: 'Giờ viết mạch ý của bạn thành một đoạn văn nha. Lỡ quên bước nào thì bấm **Mạch ý của bạn** ở trên để xem lại.' })],
  'challenge-share': [tip('threads-link', 'Tải ảnh bên trái rồi khoe lên Threads nha. Đăng xong dán link vào đây, thường trong 48 giờ là mình duyệt rồi mở hộp quà cho bạn.',
    { text: 'Tải ảnh ở trên rồi khoe lên Threads nha. Đăng xong dán link vào đây, thường trong 48 giờ là mình duyệt rồi mở hộp quà cho bạn.' })],

  samples: [tip('library-card', 'Chọn một bài mẫu nè, rồi tập viết lại từng câu tiếng Anh của bài đó.')],
  copy: [
    tip('copy-vi', 'Đọc câu tiếng Việt này trước nha, lát nữa bạn viết lại nó bằng tiếng Anh.'),
    tip('copy-words', 'Mỗi ô là một từ tiếng Anh, mình cho trước chữ cái đầu để bạn đoán nè.'),
    tip('copy-box', 'Viết nguyên câu tiếng Anh vào đây. Quên sạch luôn thì bấm **Hiện đáp án**, hông sao hết (¬‿¬)'),
  ],
  vocab: [tip('vocab-card', 'Bấm một chủ đề là ra mấy cụm từ hay dùng khi viết về chủ đề đó nè.')],
  'vocab-topic': [
    tip('vocab-row', 'Muốn học cụm nào thì tick cụm đó nha.'),
    tip('vocab-go', 'Rồi bấm **Ôn**. AI viết một đoạn mẫu có mấy cụm bạn chọn, bạn nhìn câu tiếng Việt rồi viết lại bằng tiếng Anh nha.'),
  ],
  docs: [
    tip('docs-vi', 'Đọc chưa hiểu hả? Bật **Hiện tiếng Việt** lên nha.'),
    tip('docs-practice', 'Đọc xong rồi thì vô đây tập viết lại mấy mạch ý vừa đọc nè.'),
  ],
  chat: [
    tip('chat-group', 'Nhóm chung của tụi mình nè, ai cũng đọc được. Hỏi bài hay khoe điểm gì cứ nhắn nha.'),
    tip('chat-dm', 'Muốn hỏi riêng thì nhắn **Admin** nha, chỉ có bạn với tụi mình đọc được thoai.'),
  ],
  history: [tip('history-card', 'Mấy đề bạn đã viết nằm hết ở đây nè. Bấm vào một đề để xem lại từng lần viết nha.')],
};
