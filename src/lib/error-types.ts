/**
 * The error types of Task 2, by criterion: the names a student sees in "Lần sau" and "Thư viện lỗi". The grading AI
 * files each comment under one of these ids (its `kind`), so counts in the library mean the same thing week to week.
 * The names follow crackwriting.com/thu-vien-loi-sai, reworded where a plainer name reads better. Task 1 has its own.
 */
export type ErrorCrit = 'tr' | 'cc' | 'lr' | 'gra';

export interface ErrorType {
  id: string;
  crit: ErrorCrit;
  name: string;
  /** What the AI looks for, one line (sent in the grading prompt, never shown). */
  hint: string;
}

export const ERROR_TYPES: ErrorType[] = [
  { id: 'tr-quan-diem', crit: 'tr', name: 'Quan điểm chưa rõ ràng', hint: 'không nói rõ đồng ý hay không, hoặc quan điểm đổi giữa bài' },
  { id: 'tr-lech-de', crit: 'tr', name: 'Lệch trọng tâm câu hỏi', hint: 'trả lời một câu hỏi gần giống thay vì đúng câu đề hỏi, hoặc bỏ sót một phần của đề' },
  { id: 'tr-thieu-can-cu', crit: 'tr', name: 'Khẳng định thiếu căn cứ', hint: 'nêu một điều chắc chắn mà không có lý do đi kèm' },
  { id: 'tr-khai-quat', crit: 'tr', name: 'Khái quát quá mức', hint: 'nói chắc cho tất cả (all, always, never, everyone) trong khi chỉ đúng với một số' },
  { id: 'tr-y-chua-phat-trien', crit: 'tr', name: 'Ý chưa phát triển', hint: 'ý chính dừng ở kết quả, thiếu bước giải thích hay hệ quả' },
  { id: 'tr-vi-du', crit: 'tr', name: 'Ví dụ chưa chứng minh được ý', hint: 'ví dụ không khớp hoặc không chứng minh cho ý nó đi kèm' },

  { id: 'cc-cau-chu-de', crit: 'cc', name: 'Câu chủ đề còn yếu', hint: 'câu đầu đoạn không nói được ý chính của cả đoạn' },
  { id: 'cc-tu-noi-sai', crit: 'cc', name: 'Từ nối sai', hint: 'từ nối dẫn sai quan hệ giữa hai câu (However cho ý cùng chiều, Therefore khi không phải kết quả)' },
  { id: 'cc-lam-dung-tu-noi', crit: 'cc', name: 'Lạm dụng từ nối', hint: 'câu nào cũng mở bằng từ nối, nghe máy móc' },
  { id: 'cc-dai-tu', crit: 'cc', name: 'Đại từ chưa rõ chỉ gì', hint: 'this, they, it, these... không rõ chỉ vào ai hay cái gì' },
  { id: 'cc-nhay-coc', crit: 'cc', name: 'Nhảy cóc', hint: 'hai câu liền nhau thiếu bước nối, người đọc phải tự đoán' },

  { id: 'lr-collocation', crit: 'lr', name: 'Sai collocation', hint: 'hai từ không đi cùng nhau được (do a decision, make a crime)' },
  { id: 'lr-sai-nghia', crit: 'lr', name: 'Dùng sai nghĩa từ', hint: 'từ có nghĩa khác điều học sinh muốn nói' },
  { id: 'lr-dang-tu', crit: 'lr', name: 'Sai dạng từ', hint: 'đúng từ gốc nhưng sai dạng (danh từ, tính từ, trạng từ…)' },
  { id: 'lr-van-noi', crit: 'lr', name: 'Văn nói', hint: 'từ hay cụm thân mật không hợp bài học thuật (kids, a lot of, stuff, gonna)' },
  { id: 'lr-dich-chu', crit: 'lr', name: 'Dịch word-by-word', hint: 'dịch từng chữ từ tiếng Việt nên câu tiếng Anh lạ (open the light)' },
  { id: 'lr-chinh-ta', crit: 'lr', name: 'Chính tả', hint: 'viết sai chữ' },
  { id: 'lr-lap-tu', crit: 'lr', name: 'Lặp từ', hint: 'cùng một từ hay cụm quay lại nhiều lần mà không đổi cách nói' },

  { id: 'gra-chu-vi', crit: 'gra', name: 'Hòa hợp chủ – vị', hint: 'động từ không khớp chủ ngữ (The number of students are)' },
  { id: 'gra-thi', crit: 'gra', name: 'Sai thì', hint: 'thì của động từ không hợp thời điểm hay ý câu' },
  { id: 'gra-mao-tu', crit: 'gra', name: 'Mạo từ', hint: 'thiếu, thừa hay sai a / an / the' },
  { id: 'gra-gioi-tu', crit: 'gra', name: 'Giới từ', hint: 'dùng sai giới từ (depend of, in the other hand)' },
  { id: 'gra-so-nhieu', crit: 'gra', name: 'Số ít – số nhiều', hint: 'thiếu hay thừa -s, danh từ không đếm được bị chia số nhiều' },
  { id: 'gra-thieu-thanh-phan', crit: 'gra', name: 'Câu thiếu thành phần', hint: 'câu thiếu chủ ngữ hoặc động từ chính (câu chưa trọn)' },
  { id: 'gra-cau-dinh', crit: 'gra', name: 'Câu dính', hint: 'hai mệnh đề độc lập nối bằng dấu phẩy hay không nối gì (comma splice, run-on)' },
  { id: 'gra-quan-he', crit: 'gra', name: 'Mệnh đề quan hệ', hint: 'sai who / which / that, thiếu hay thừa đại từ quan hệ' },
  { id: 'gra-bi-dong', crit: 'gra', name: 'Bị động', hint: 'sai cấu trúc bị động hoặc dùng bị động khi cần chủ động' },
  { id: 'gra-to-v', crit: 'gra', name: 'to V / V-ing', hint: 'sau động từ này phải dùng to V hay V-ing, học sinh dùng ngược' },
  { id: 'gra-dau-cau', crit: 'gra', name: 'Dấu câu', hint: 'dấu phẩy, chấm, chấm phẩy dùng sai hoặc thiếu' },
];

const BY_ID = new Map(ERROR_TYPES.map((t) => [t.id, t]));

export const errorType = (id: unknown): ErrorType | undefined => (typeof id === 'string' ? BY_ID.get(id) : undefined);

/** The type ids a comment of this criterion may carry. */
export const typesOf = (crit: string): ErrorType[] => ERROR_TYPES.filter((t) => t.crit === crit);

/** A `kind` the AI sent, kept only when it is a known type of one of the criteria (else undefined). */
export function cleanKind(kind: unknown, crits: string | string[]): string | undefined {
  const t = errorType(kind);
  return t && (Array.isArray(crits) ? crits : [crits]).includes(t.crit) ? t.id : undefined;
}

/** The id the AI may answer with when none fits; such comments are shown but not counted. */
export const OTHER_KIND = 'khac';

/** The prompt block listing the types the AI chooses `kind` from, for the given criteria. */
export function kindRules(crits: string[]): string {
  const list = ERROR_TYPES.filter((t) => crits.includes(t.crit)).map((t) => `  - ${t.id}: ${t.name} (${t.hint})`).join('\n');
  return `\n- kind: loại lỗi của nhận xét này, chọn ĐÚNG MỘT mã trong danh sách (chỉ chép mã). Nếu không loại nào hợp thì "${OTHER_KIND}".\n${list}`;
}
