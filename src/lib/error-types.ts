/**
 * The error types of Task 2, by criterion: the names the grading AI gives each mistake. The grading AI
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
  /** The general way to avoid it next time. */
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
  { id: "tr-y-chua-phat-trien", crit: "tr", name: "Ý chưa phát triển", hint: "ý chỉ được nêu ra rồi bỏ, không có lý do, ví dụ hay kết quả nào đi kèm; hoặc một nhóm người bài nhắc tới mà chưa được bàn. KHÔNG dùng khi câu đó hay câu ngay trước đã nói lý do, hay khi ai cũng biết lý do (ăn đồ ngọt, ít vận động gây tăng cân và bệnh tim)",
    rule: "Nhớ là sau mỗi câu bạn viết ra thì cần giải thích, ví dụ để chứng minh cho khẳng định đó nhe. Mọi thứ đều xoay quanh các chủ thể nên các chủ thể là điểm mấu chốt để phát triển ý đó nhế. Xem liệu điều đó thay đổi chủ thể như nào, rồi việc chủ thể đó thay đổi thì sẽ ảnh hưởng tới các chủ thể tiếp theo như nào,...cứ như vậy là phát triển được ý thoai... T_T",
    example: "✗ Childcare courses are very useful for parents.\n✓ **Parents** who take a course learn to cook healthy meals, so **their children** eat better and fall ill less often, which means **the family** spends less on medicine." },
  { id: "tr-vi-du", crit: "tr", name: "Ví dụ chưa chứng minh được ý", hint: "ví dụ không khớp với ý, chỉ kể lại ý vừa nói bằng một nhân vật, hay chỉ là chuyện của một người quen (my cousin)",
    rule: "Đọc kỹ xem ý chính của bạn muốn chứng minh gì nhế, xem chứng minh gì là tốt gì là xấu rùi làm tương tự với ví dụ thoai, cái gì tốt, cái gì xấu,... (´；ω；`)",
    example: "Ý chính: Public transport reduces pollution.\n✗ Many people take the bus to work.\n✓ In cities with many metro lines, such as Tokyo, fewer cars are on the road, so there is less exhaust." },

  { id: "tr-dung-ca-hai", crit: "tr", name: "Lý do đúng cho cả hai bên", hint: "lý do dùng để ủng hộ một bên mà bên kia cũng có y như vậy, hoặc người đọc nghĩ ra ngay một ngoại lệ mà bài chưa trả lời",
    rule: "Viết xong một lý do thì bạn thử hỏi: bên kia có điều này không? Có thì tìm điều chỉ bên mình có nha :(",
    example: "✗ Cinemas are better because people can watch films there.\n✓ Cinemas are better because the big screen and sound cannot be copied at home." },
  { id: "tr-lap-y", crit: "tr", name: "Lặp lại ý", hint: "hai câu nói cùng một điều bằng chữ khác mà không thêm gì mới; ví dụ minh hoạ cho ý thì không phải lặp",
    rule: "Mỗi câu nên cho người đọc biết thêm một điều mới. Câu nào bỏ đi mà bài không mất gì thì bạn bỏ luôn nhé :<",
    example: "✗ Parents have no time. They are too busy to be with their children.\n✓ Parents have no time, so their children often eat dinner alone." },
  { id: "tr-cau-thua", crit: "tr", name: "Câu không liên quan", hint: "câu không giúp gì cho ý chính của đoạn, hay nói sang chuyện khác",
    rule: "Đọc từng câu rồi hỏi: câu này giúp gì cho ý chính của đoạn? Không giúp gì thì bỏ nha T_T",
    example: "Ý chính: Thiếu ngủ làm học sinh học kém.\n✗ Their parents also worry about them.\n✓ They fall asleep in class and miss the lesson." },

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

  { id: "cc-cau-rong", crit: "cc", name: "Câu mở ý chưa nói gì", hint: "câu chỉ đánh số hay gọi tên chủ đề (The first effect is on health.) mà chưa nói chuyện gì xảy ra",
    rule: "Mở một ý thì nói luôn điều gì xảy ra với ai, đừng chỉ báo là sắp nói về chủ đề nào nhé :)",
    example: "✗ The first effect is on health.\n✓ The first effect is that tired people fall ill more often." },
  { id: "cc-khong-noi", crit: "cc", name: "Câu chưa nối với câu trước", hint: "câu mở bằng một chủ thể hay một chuyện mà câu trước và câu chủ đề chưa nhắc tới",
    rule: "Mở câu bằng điều người đọc vừa biết ở câu trước, rồi mới thêm điều mới nha (>_<)",
    example: "✗ Students sleep late. Marks are important.\n✓ Students sleep late. This habit lowers their marks." },
  { id: "cc-chep-de", crit: "cc", name: "Mở bài chép lại đề", hint: "câu mở bài giữ gần nguyên khung câu và các cụm chính của đề",
    rule: "Bạn nói lại đề bằng lời của mình: đổi cả chủ ngữ lẫn cách viết câu, đừng chỉ thay một hai chữ nhé :'(",
    example: "Đề: Many people today do not get enough sleep.\n✗ Nowadays, many people do not have enough sleep.\n✓ Sleeping too little has become common in modern life." },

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
  { id: "lr-lap-tu", crit: "lr", name: "Lặp từ", hint: "cùng một từ hay cụm đứng sát nhau, trong một câu hay hai câu liền nhau, nghe vướng; từ khoá của đề được nhắc lại thoải mái",
    rule: "Hai câu sát nhau mà dùng lại đúng một từ thì bạn thử đổi cách nói hoặc dùng đại từ thay nhé (>_<)",
    example: "✗ People move to cities because people want jobs and people want better schools.\n✓ People move to cities because they want jobs and better schools." },

  { id: "lr-chung-chung", crit: "lr", name: "Từ quá chung chung", hint: "từ đúng nhưng chưa nói rõ điều gì (bad, good, a lot of problems, things)",
    rule: "Thay từ chung bằng đúng điều bạn muốn nói: \"bad\" là hại sức khoẻ, tốn tiền hay nguy hiểm? :<",
    example: "✗ Fast food is bad.\n✓ Fast food is unhealthy." },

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
  { id: "gra-liet-ke", crit: "gra", name: "Liệt kê lệch loại từ", hint: "các phần trong một chuỗi liệt kê không cùng loại từ (tired, angry and cannot focus)",
    rule: "Các phần nối với nhau bằng dấu phẩy và and phải cùng loại: cùng là tính từ, cùng là danh từ hay cùng là động từ nha.",
    example: "✗ They are tired, angry and cannot focus.\n✓ They are tired, irritable and unable to focus." },
  { id: "gra-trat-tu", crit: "gra", name: "Trật tự từ", hint: "từ đứng sai chỗ trong câu, hay gặp nhất là trạng từ (They also can get)",
    rule: "Trạng từ như also, often, usually đứng sau can, may, will và trước động từ chính nha.",
    example: "✗ They also can get ill.\n✓ They can also get ill." },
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

/** The layer of "Sửa bài cùng mình" a type is dealt with in. */
export const layerOfKind = (id: string): number => {
  const crit = errorType(id)?.crit;
  if (crit === 'tr') return id === 'tr-quan-diem' || id === 'tr-lech-de' ? 1 : id === 'tr-khai-quat' || id === 'tr-dung-ca-hai' ? 2 : 3;
  return crit === 'cc' ? 4 : 5;
};

/** The id the AI may answer with when none fits; such comments are shown but not counted. */
export const OTHER_KIND = 'khac';

/** The prompt block listing the types the AI chooses `kind` from, for the given criteria. */
export function kindRules(crits: string[]): string {
  const list = ERROR_TYPES.filter((t) => crits.includes(t.crit)).map((t) => `  - ${t.id}: ${t.name} (${t.hint})`).join('\n');
  return `\n- kind: loại lỗi của nhận xét này, chọn ĐÚNG MỘT mã trong danh sách (chỉ chép mã). Nếu không loại nào hợp thì "${OTHER_KIND}".\n${list}`;
}
