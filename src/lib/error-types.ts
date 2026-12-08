/**
 * The error types of Task 2, by criterion: the names a student sees in "Lần sau" and "Thư viện lỗi". The grading AI
 * files each comment under one of these ids (its `kind`), so counts in the library mean the same thing week to week.
 * The names follow crackwriting.com/thu-vien-loi-sai, reworded where a plainer name reads better ("thiếu căn cứ" is folded into "Ý chưa phát triển": the grader could not tell them apart). Task 1 has its own.
 */
export type ErrorCrit = 'tr' | 'cc' | 'lr' | 'gra';

export interface ErrorType {
  id: string;
  crit: ErrorCrit;
  name: string;
  /** What the AI looks for, one line (sent in the grading prompt, never shown). */
  hint: string;
  /** The general way to avoid it next time, shown in "Lần sau" and Thư viện lỗi. */
  rule: string;
  /** One example, behind a dropdown: lines starting ✗ (wrong) or ✓ (right), **bold** for the words to look at. */
  example: string;
}

export const ERROR_TYPES: ErrorType[] = [
  { id: "tr-quan-diem", crit: "tr", name: "Quan điểm chưa rõ ràng", hint: "không nói rõ đồng ý hay không, hoặc quan điểm đổi giữa bài",
    rule: "Nên nói rõ là bạn đồng ý/không đồng ý hoặc đồng ý/ko đồng ý ở mức độ nào và tại sao lại thế nhế. Ví dụ partially thì tại sao lại partial (thường là tuỳ vào trường hợp hoặc kết hợp các phương án với nhau) (；へ；)",
    example: "✗ I partly agree with this.\n✓ I partly agree: free university helps students from poor families, but it only works if the government can afford it." },
  { id: "tr-lech-de", crit: "tr", name: "Lệch trọng tâm câu hỏi", hint: "trả lời một câu hỏi gần giống thay vì đúng câu đề hỏi, hoặc bỏ sót một phần của đề",
    rule: "Nhớ gạch chân các từ khoá quan trọng như là all, best, only, và các đề mang tinh chất so sánh nhế, rồi xem liệu bài của bạn đã giải quyết được các từ khoá này chưa nha :(",
    example: "Đề: \"**Only** governments can solve environmental problems.\"\n✗ Bài chỉ nói chính phủ làm được nhiều việc cho môi trường.\n✓ Bài phải trả lời đúng chữ \"only\": người dân và công ty có góp phần được không, rồi mới kết luận." },
  { id: "tr-khai-quat", crit: "tr", name: "Khái quát quá mức", hint: "nói chắc cho tất cả (all, always, never, everyone) trong khi chỉ đúng với một số",
    rule: "Nhớ là không gì là hoàn hảo nên nhớ giới hạn lại lập luận của mình nhe, trong trường hợp nào này, hoàn cảnh nào này, đối tượng như nào,....chứ đừng là everyone nhê :<",
    example: "✗ Everyone prefers online shopping.\n✓ Many city workers prefer online shopping because they have little free time." },
  { id: "tr-y-chua-phat-trien", crit: "tr", name: "Ý chưa phát triển", hint: "ý chính dừng ở kết quả, hoặc khẳng định không có lý do đi kèm, thiếu bước giải thích hay hệ quả",
    rule: "Nhớ là sau mỗi câu bạn viết ra thì cần giải thích, ví dụ để chứng minh cho khẳng định đó nhe. Mọi thứ đều xoay quanh các chủ thể nên các chủ thể là điểm mấu chốt để phát triển ý đó nhế. Xem liệu điều đó thay đổi chủ thể như nào, rồi việc chủ thể đó thay đổi thì sẽ ảnh hưởng tới các chủ thể tiếp theo như nào,...cứ như vậy là phát triển được ý thoai... T_T",
    example: "✗ Childcare courses are very useful for parents.\n✓ **Parents** who take a course learn to cook healthy meals, so **their children** eat better and fall ill less often, which means **the family** spends less on medicine." },
  { id: "tr-vi-du", crit: "tr", name: "Ví dụ chưa chứng minh được ý", hint: "ví dụ không khớp hoặc không chứng minh cho ý nó đi kèm",
    rule: "Đọc kỹ xem ý chính của bạn muốn chứng minh gì nhế, xem chứng minh gì là tốt gì là xấu rùi làm tương tự với ví dụ thoai, cái gì tốt, cái gì xấu,... (´；ω；`)",
    example: "Ý chính: Public transport reduces pollution.\n✗ Many people take the bus to work.\n✓ In cities with many metro lines, such as Tokyo, fewer cars are on the road, so there is less exhaust." },

  { id: "cc-cau-chu-de", crit: "cc", name: "Câu chủ đề còn yếu", hint: "câu đầu đoạn không nói được ý chính của cả đoạn",
    rule: "Nhớ xem đoạn đó nói về chủ thể nào và thay đổi điều gì ở chủ thể đó nhế, tóm gọn chủ thể + sự thay đổi của họ là xong roàii :'(",
    example: "Chủ thể: new parents. Thay đổi: chăm con an toàn hơn.\n✓ New parents who take a course look after their babies more safely." },
  { id: "cc-tu-noi-sai", crit: "cc", name: "Từ nối sai", hint: "từ nối dẫn sai quan hệ giữa hai câu (However cho ý cùng chiều, Therefore khi không phải kết quả)",
    rule: "Chắc là....nhìn rõ mối quan hệ thoai...Nhân quả, bổ trợ, nhượng bộ, tương phản, và nếu-thì là 5 mối quan hệ phổ biến nhấc (>_<)",
    example: "✗ Cars are expensive. However, many families cannot afford them.\n✓ Cars are expensive. As a result, many families cannot afford them.\n(Đây là nhân quả, không phải tương phản.)" },
  { id: "cc-lam-dung-tu-noi", crit: "cc", name: "Lạm dụng từ nối", hint: "câu nào cũng mở bằng từ nối, nghe máy móc",
    rule: "Nên sử dụng các references và substitutions cũng như ellipsis nhế, ý nào quan trọng cần nhấn mạnh thì đặt từ nối lên đầu để tạo sự chú ý thoai :(",
    example: "✗ Moreover, children learn faster. In addition, they remember more. Furthermore, they enjoy school.\n✓ Children learn faster and remember more. They also enjoy school." },
  { id: "cc-dai-tu", crit: "cc", name: "Đại từ chưa rõ chỉ gì", hint: "this, they, it, these... không rõ chỉ vào ai hay cái gì",
    rule: "Vì this, they, it có thể chỉ nhiều thứ nằm trước đó và gây nhầm lẫn khó hiểu cho người đọc, nên là là là phải nhắc lại danh từ để làm rõ hơn nhế (；へ；)",
    example: "✗ The council banned cars. This reduced noise.\n✓ The council banned cars. This policy reduced noise.\n(this policy, these students)" },
  { id: "cc-nhay-coc", crit: "cc", name: "Nhảy cóc", hint: "hai câu liền nhau thiếu bước nối, người đọc phải tự đoán",
    rule: "Tương tự như ý chưa phát triển thì nhớ là mọi thứ đều xoay quanh các chủ thể nên nhớ là tìm ra sự thay đổi của chủ thể đầu rồi xem nó gây ra ảnh hưởng như nào tới chủ thể tiếp theo,....tiếp tiếp tiếp cho tới chủ thể cuối cùng - tức ý cuối, là xong roài :D. T_T",
    example: "✗ Prices rose. Fewer tourists came.\n✓ Prices rose, so **tourists** found the city too expensive, **hotels** lost customers, and **local workers** lost their jobs." },

  { id: "lr-collocation", crit: "lr", name: "Sai collocation", hint: "hai từ không đi cùng nhau được (do a decision, make a crime)",
    rule: "Mỗi từ có \"bạn đồng hành\" quen thuộc của nó, nên bạn học từ theo cả cụm nha, đừng ghép từng chữ nhé :<",
    example: "✗ do a decision\n✓ make a decision" },
  { id: "lr-sai-nghia", crit: "lr", name: "Dùng sai nghĩa từ", hint: "từ có nghĩa khác điều học sinh muốn nói",
    rule: "Hai từ gần nghĩa chưa chắc thay nhau được đâu, nên chưa chắc thì bạn xem câu ví dụ của từ đó trước khi dùng nha (╥﹏╥)",
    example: "✗ He lost the bus.\n✓ He missed the bus." },
  { id: "lr-dang-tu", crit: "lr", name: "Sai dạng từ", hint: "đúng từ gốc nhưng sai dạng (danh từ, tính từ, trạng từ…)",
    rule: "Bạn nhìn vị trí của từ trong câu nhé: sau mạo từ và tính từ cần danh từ, trước danh từ cần tính từ, bổ nghĩa cho động từ cần trạng từ :(",
    example: "✗ the develop of a country\n✓ the development of a country" },
  { id: "lr-van-noi", crit: "lr", name: "Văn nói", hint: "từ hay cụm thân mật không hợp bài học thuật (kids, a lot of, stuff, gonna)",
    rule: "Bài học thuật thì mình đổi từ thân mật sang từ trang trọng hơn nha, đọc lên sẽ \"chuẩn bài thi\" hơn nhiều (´；ω；`)",
    example: "✗ Kids get a lot of stuff from school.\n✓ Children gain a great deal of knowledge at school." },
  { id: "lr-dich-chu", crit: "lr", name: "Dịch word-by-word", hint: "dịch từng chữ từ tiếng Việt nên câu tiếng Anh lạ (open the light)",
    rule: "Mình hay nghĩ bằng tiếng Việt rồi dịch từng chữ, nhưng tiếng Anh có cách nói riêng đó. Nhớ research thêm nhé, hoặc hỏi AI xem cách dùng đúng của cụm đó là như nào nha :'(",
    example: "✗ open the light\n✓ turn on the light" },
  { id: "lr-chinh-ta", crit: "lr", name: "Chính tả", hint: "viết sai chữ",
    rule: "Viết xong bạn nhớ đọc lại một lượt để proofread và sửa chính tả nhế, nhất là mấy từ dài dài như unnecessary :')",
    example: "✗ unecessary, enviroment\n✓ unnecessary, environment" },
  { id: "lr-lap-tu", crit: "lr", name: "Lặp từ", hint: "cùng một từ hay cụm quay lại nhiều lần mà không đổi cách nói",
    rule: "Một từ quay lại tới lần thứ ba rồi thì bạn thử đổi cách nói hoặc dùng đại từ thay nhé (>_<)",
    example: "✗ People move to cities because people want jobs and people want better schools.\n✓ People move to cities because they want jobs and better schools." },

  { id: "gra-chu-vi", crit: "gra", name: "Hòa hợp chủ – vị", hint: "động từ không khớp chủ ngữ (The number of students are)",
    rule: "Bạn tìm đúng chủ ngữ chính rồi mới chia động từ theo nó nhé, đừng chia theo danh từ đứng sát động từ T_T",
    example: "✗ The number of students are rising.\n✓ The number of students is rising." },
  { id: "gra-thi", crit: "gra", name: "Sai thì", hint: "thì của động từ không hợp thời điểm hay ý câu",
    rule: "Chuyện luôn đúng hoặc nói chung thì mình dùng hiện tại đơn nha, chỉ đổi thì khi nói về quá khứ hay tương lai :(",
    example: "✗ Nowadays, many people used cars to go to work.\n✓ Nowadays, many people use cars to go to work." },
  { id: "gra-mao-tu", crit: "gra", name: "Mạo từ", hint: "thiếu, thừa hay sai a / an / the",
    rule: "Danh từ đếm được số ít luôn cần một từ đứng trước nhé (a, an, the, hoặc my, this…) (；へ；)",
    example: "✗ Internet has changed our lives.\n✓ The internet has changed our lives." },
  { id: "gra-gioi-tu", crit: "gra", name: "Giới từ", hint: "dùng sai giới từ (depend of, in the other hand)",
    rule: "Giới từ hay đi theo cụm cố định, nên bạn học cả cụm luôn nha :<",
    example: "✗ depend of\n✓ depend on" },
  { id: "gra-so-nhieu", crit: "gra", name: "Số ít – số nhiều", hint: "thiếu hay thừa -s, danh từ không đếm được bị chia số nhiều",
    rule: "Nói chung về cả một nhóm thì mình dùng số nhiều nha, còn danh từ không đếm được (information, advice) thì không thêm -s nhé (╥﹏╥)",
    example: "✗ Informations are easy to find.\n✓ Information is easy to find." },
  { id: "gra-thieu-thanh-phan", crit: "gra", name: "Câu thiếu thành phần", hint: "câu thiếu chủ ngữ hoặc động từ chính (câu chưa trọn)",
    rule: "Mỗi câu cần ít nhất một chủ ngữ và một động từ chính, bạn soát lại từng câu một lượt nha :'(",
    example: "✗ Because the cost is too high.\n✓ Because the cost is too high, many families cannot afford it." },
  { id: "gra-cau-dinh", crit: "gra", name: "Câu dính", hint: "hai mệnh đề độc lập nối bằng dấu phẩy hay không nối gì (comma splice, run-on)",
    rule: "Hai câu trọn vẹn thì mình tách bằng dấu chấm, hoặc nối bằng and, but, so, because nhé (´；ω；`)",
    example: "✗ Many families raise children well, they do not need courses.\n✓ Many families raise children well, so they do not need courses." },
  { id: "gra-quan-he", crit: "gra", name: "Mệnh đề quan hệ", hint: "sai who / which / that, thiếu hay thừa đại từ quan hệ",
    rule: "Người thì who, vật thì which nha, còn thông tin thêm thì mình đặt giữa hai dấu phẩy nhé (>_<)",
    example: "✗ Parents which take the course learn a lot.\n✓ Parents who take the course learn a lot." },
  { id: "gra-bi-dong", crit: "gra", name: "Bị động", hint: "sai cấu trúc bị động hoặc dùng bị động khi cần chủ động",
    rule: "Bị động là be + V3 nha, và mình hay dùng khi người làm không quan trọng hoặc ai cũng biết :(",
    example: "✗ The law is pass in 2010.\n✓ The law was passed in 2010." },
  { id: "gra-to-v", crit: "gra", name: "to V / V-ing", hint: "sau động từ này phải dùng to V hay V-ing, học sinh dùng ngược",
    rule: "Mỗi động từ đi với một mẫu riêng, nên bạn học cả mẫu nhé: want to do, avoid doing, enjoy doing T_T",
    example: "✗ Many people avoid to use public transport.\n✓ Many people avoid using public transport." },
  { id: "gra-dau-cau", crit: "gra", name: "Dấu câu", hint: "dấu phẩy, chấm, chấm phẩy dùng sai hoặc thiếu",
    rule: "Bạn nhớ đặt dấu phẩy sau từ nối đầu câu (However, Moreover) và đừng nối hai câu bằng dấu phẩy nha :<",
    example: "✗ However students still prefer paper books.\n✓ However, students still prefer paper books." },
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
