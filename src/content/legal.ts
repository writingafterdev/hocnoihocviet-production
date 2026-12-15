/**
 * Privacy policy and terms of service, shown at /privacy and /terms (the links Google's OAuth consent screen asks for).
 * Keep the text in step with what the app really stores and sends: migrations/ for the data, src/lib/ai for the AI calls.
 */
export interface LegalSection { h: string; p: string[] }
export interface LegalDoc { title: string; updated: string; vi: LegalSection[]; en: LegalSection[] }

/** Where people reach us about their data. */
export const CONTACT_EMAIL = 'contact@hocnoihocviet.com';
const CONTACT_VI = CONTACT_EMAIL ? 'Email: ' + CONTACT_EMAIL : 'Liên hệ qua email hỗ trợ của hocnoihocviet.';
const CONTACT_EN = CONTACT_EMAIL ? 'Email: ' + CONTACT_EMAIL : 'Contact the hocnoihocviet support email.';

/** The registered household business that runs the site (Giấy chứng nhận đăng ký hộ kinh doanh, 15/12/2026): shown in the footer and the policies. */
export const BUSINESS = {
  name: 'HỘ KINH DOANH HỌC NÓI HỌC VIẾT',
  taxCode: '033207005971',
  issued: '15/12/2026',
  issuer: 'Phòng Tài chính - UBND Phường Tam Sơn',
  address: 'Xóm Tự, Tam Sơn, Từ Sơn, Bắc Ninh, Phường Tam Sơn, Thành phố Bắc Ninh, Việt Nam',
  phone: '0978764811',
  email: 'contact@hocnoihocviet.com',
  /** The email on the registration certificate; contact@ is forwarded to it. */
  registeredEmail: 'writingafterx@gmail.com',
};

const BIZ_VI = `Email: ${BUSINESS.email}.`;
const BIZ_EN = `Email: ${BUSINESS.email}.`;
const BIZ_FULL_VI = `${BUSINESS.name}, mã số hộ kinh doanh / mã số thuế ${BUSINESS.taxCode}, cấp ngày ${BUSINESS.issued} bởi ${BUSINESS.issuer}. Địa chỉ: ${BUSINESS.address}. Điện thoại: ${BUSINESS.phone}. Email: ${BUSINESS.email} (thư gửi tới địa chỉ này được chuyển tới email đăng ký kinh doanh ${BUSINESS.registeredEmail}).`;
const BIZ_FULL_EN = `${BUSINESS.name} (household business), registration / tax number ${BUSINESS.taxCode}, issued ${BUSINESS.issued} by ${BUSINESS.issuer}. Address: ${BUSINESS.address}. Phone: ${BUSINESS.phone}. Email: ${BUSINESS.email} (mail sent to this address is forwarded to the registered business email ${BUSINESS.registeredEmail}).`;

/** The date of the policy text students agree to; stored with their consent. Change it whenever the Privacy Policy, Terms or Payment policy change. */
export const POLICY_VERSION = '2026-12-15';

export const PRIVACY: LegalDoc = {
  title: 'Chính sách quyền riêng tư · Privacy Policy',
  updated: POLICY_VERSION,
  vi: [
    { h: 'hocnoihocviet là gì', p: ['hocnoihocviet là ứng dụng web giúp học sinh luyện IELTS Writing Task 2: xây mạch lập luận, chép mẫu, học từ vựng và nhận nhận xét cho bài viết. Chính sách này nói rõ ứng dụng lưu gì về bạn và dùng nó ra sao.'] },
    { h: 'Dữ liệu chúng tôi thu thập', p: ['Khi bạn đăng nhập bằng Google: tên, địa chỉ email và ảnh đại diện trong tài khoản Google của bạn (quyền openid, email, profile). Chúng tôi không đọc Gmail, Drive, danh bạ hay bất kỳ dữ liệu Google nào khác.','Những gì bạn viết trong ứng dụng: các mạch lập luận, lập trường, bài viết, nhận xét nhận được, từ vựng bạn lưu và tiến độ học.','Thông tin dùng thử: số lượt nhờ AI mỗi ngày, số token đã dùng, và nhật ký lỗi của các lượt gọi AI, để áp giới hạn dùng mỗi ngày và sửa lỗi.','Một mã ngẫu nhiên cho trình duyệt (cookie hnhv_dev, cũng lưu trong bộ nhớ trình duyệt). Mọi tài khoản miễn phí dùng trên cùng một trình duyệt chia chung một lượt dùng AI mỗi ngày; mã này không cho biết bạn là ai và không dùng vào việc gì khác.','Thông tin phiên đăng nhập: cookie phiên, địa chỉ IP và loại trình duyệt, để bạn không phải đăng nhập lại và để bảo vệ tài khoản.','Địa chỉ kết nối (IP) của bạn được băm một chiều để giới hạn lượt dùng AI miễn phí theo mạng; chúng tôi không lưu địa chỉ IP gốc cho việc này.','Thống kê truy cập: chúng tôi dùng Google Analytics (qua Google Tag Manager) để biết các trang nào được xem. Google đặt cookie và nhận địa chỉ IP, loại trình duyệt và các trang bạn mở; chúng tôi không gửi bài viết hay nội dung bạn nhập cho dịch vụ này.','Khi bạn mua gói Pro: mã đơn, gói đã mua, số tiền và thời điểm thanh toán. Việc thanh toán do PayOS xử lý; chúng tôi không nhận và không lưu số thẻ hay thông tin tài khoản ngân hàng của bạn.','Thời điểm bạn đồng ý với Điều khoản và Chính sách này.'] },
    { h: 'Chúng tôi dùng dữ liệu để làm gì', p: ['Để đăng nhập cho bạn, lưu và đồng bộ bài làm giữa các thiết bị, tạo nhận xét bằng AI, áp giới hạn dùng và sửa lỗi. Chúng tôi không bán dữ liệu của bạn, không chạy quảng cáo và không dùng bài viết của bạn để quảng bá.'] },
    { h: 'AI xử lý nội dung của bạn', p: ['Khi bạn bấm xin nhận xét, dịch hoặc làm phong phú một từ vựng, văn bản bạn gửi (bài viết, mạch, từ hoặc cụm từ) được chuyển ra nước ngoài tới nhà cung cấp mô hình AI để tạo câu trả lời. Hiện nay các bên này gồm Google (Gemini) và OpenRouter, đơn vị định tuyến yêu cầu tới các mô hình như Muse Spark của Meta, Claude của Anthropic và GLM của Zhipu AI. Danh sách có thể thay đổi, và chúng tôi cập nhật chính sách khi đổi. Chúng tôi chỉ gửi văn bản cần thiết cho yêu cầu đó, không gửi tên hay email của bạn. Vì vậy, đừng nhập thông tin cá nhân của bạn hoặc của người khác (số điện thoại, địa chỉ, giấy tờ tùy thân) vào bài viết. Các bên này xử lý văn bản theo điều khoản riêng của họ. Với các gói AI miễn phí, nhà cung cấp có thể dùng nội dung được gửi tới để cải thiện sản phẩm của họ, và nhân viên của họ có thể đọc nội dung đó. Lưu ý: bài viết của bạn có thể được dùng để huấn luyện AI.'] },
    { h: 'Nơi lưu trữ và bên xử lý', p: ['Dữ liệu được lưu trên nền tảng Cloudflare (máy chủ và cơ sở dữ liệu), đặt ngoài lãnh thổ Việt Nam. Google xử lý việc đăng nhập, PayOS xử lý thanh toán. Google, OpenRouter và các nhà cung cấp mô hình AI xử lý văn bản như nêu ở trên. Việc đưa dữ liệu ra nước ngoài này được báo cáo tới cơ quan chuyên trách bảo vệ dữ liệu cá nhân theo quy định hiện hành.'] },
    { h: 'Thời gian lưu và xoá dữ liệu', p: ['Chúng tôi giữ dữ liệu trong thời gian tài khoản còn tồn tại. Bạn có thể tự tải dữ liệu của mình và tự xoá tài khoản cùng toàn bộ bài làm trong mục "Tài khoản và dữ liệu" của ứng dụng; việc xoá có hiệu lực ngay. Bạn cũng có thể yêu cầu qua email, chúng tôi sẽ xử lý trong vòng 30 ngày. ' + CONTACT_VI] },
    { h: 'Căn cứ pháp lý', p: ['Chính sách này được lập theo Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 và các văn bản hướng dẫn thi hành.'] },
    { h: 'Quyền của bạn', p: ['Bạn có quyền biết, xem, tải về, chỉnh sửa và xoá dữ liệu cá nhân của mình, rút lại sự đồng ý, hạn chế hoặc phản đối việc xử lý dữ liệu theo Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15. Phần lớn việc này bạn tự làm được trong mục "Tài khoản và dữ liệu"; cần gì thêm, hãy liên hệ chúng tôi: ' + BIZ_VI],
    },
    { h: 'Trẻ em', p: ['Ứng dụng dành cho người từ 16 tuổi trở lên. Nếu bạn dưới 16 tuổi, hãy dùng ứng dụng khi có sự đồng ý của cha mẹ hoặc người giám hộ. Chúng tôi không cố ý thu thập dữ liệu của trẻ em khi chưa có sự đồng ý đó, và sẽ xoá dữ liệu nếu biết điều này xảy ra.'] },
    { h: 'Đơn vị quản lý dữ liệu', p: [BIZ_FULL_VI] },
    { h: 'Thay đổi và liên hệ', p: ['Khi chính sách thay đổi, chúng tôi cập nhật ngày ở đầu trang. Câu hỏi về dữ liệu của bạn: ' + CONTACT_VI] },
  ],
  en: [
    { h: 'What hocnoihocviet is', p: ['hocnoihocviet is a web app that helps students practise IELTS Writing Task 2: building argument chains, copying model answers, learning vocabulary and getting feedback on their writing. This policy explains what the app stores about you and how it is used.'] },
    { h: 'Data we collect', p: ['When you sign in with Google: the name, email address and profile picture of your Google account (scopes openid, email, profile). We do not read your Gmail, Drive, contacts or any other Google data.','What you write in the app: argument chains, your stance, essays, the feedback you receive, vocabulary you save and your progress.','Usage information: the number of AI requests per day, tokens used, and error logs of AI requests, to apply daily limits and fix problems.','A random id for your browser (cookie hnhv_dev, also kept in browser storage). All free accounts used on the same browser share one daily AI allowance; the id does not say who you are and is used for nothing else.','Session information: a session cookie, your IP address and browser type, so you stay signed in and to protect your account.','Your connection address (IP) is hashed one way to limit free AI use per network; we do not store the raw IP address for this.','Traffic statistics: we use Google Analytics (through Google Tag Manager) to see which pages are viewed. Google sets cookies and receives your IP address, browser type and the pages you open; we do not send it your essays or anything you type.','When you buy a Pro plan: the order number, the plan, the amount and the time of payment. Payment is handled by PayOS; we do not receive or store your card or bank account details.','The time you agreed to the Terms and this Policy.'] },
    { h: 'How we use it', p: ['To sign you in, save and sync your work across devices, generate AI feedback, apply usage limits and fix errors. We do not sell your data, show ads, or use your writing to promote anything.'] },
    { h: 'AI processes your content', p: ['When you ask for feedback, a translation or help enriching a vocabulary item, the text you submit (an essay, a chain, a word or phrase) is sent abroad to an AI model provider to produce the reply. Today these are Google (Gemini) and OpenRouter, which routes requests to models such as Meta Muse Spark, Anthropic Claude and Zhipu AI GLM. The list may change, and we update this policy when it does. We send only the text needed for that request, not your name or email. Please do not type personal information of yours or of others (phone numbers, addresses, ID numbers) into your writing. These providers handle the text under their own terms. On free AI plans, the provider may use the content sent to improve its own products, and its staff may read it. Note: your writing may be used to train AI.'] },
    { h: 'Where data is kept and who processes it', p: ['Data is stored on Cloudflare (servers and database), located outside Vietnam. Google handles sign-in and PayOS handles payment. Google, OpenRouter and the AI model providers process text as described above. This transfer of data abroad is reported to the personal data protection authority as the regulations require.'] },
    { h: 'Retention and deletion', p: ['We keep your data while your account exists. You can download your data and delete your account and all your work yourself in the "Account and data" page of the app; deletion takes effect immediately. You can also ask us by email and we will act within 30 days. ' + CONTACT_EN] },
    { h: 'Legal basis', p: ['This policy is made under the Law on Personal Data Protection No. 91/2025/QH15 and its guiding regulations.'] },
    { h: 'Your rights', p: ['You have the right to know, view, download, correct and delete your personal data, to withdraw your consent, and to restrict or object to its processing, as the Law on Personal Data Protection (No. 91/2025/QH15) provides. Most of this you can do yourself in the "Account and data" page; for anything else, contact us: ' + BIZ_EN] },
    { h: 'Children', p: ['The app is meant for people aged 16 and over. If you are under 16, use it with the consent of a parent or guardian. We do not knowingly collect data of children without that consent, and we delete it if we learn that this happened.'] },
    { h: 'Who controls the data', p: [BIZ_FULL_EN] },
    { h: 'Changes and contact', p: ['When this policy changes we update the date at the top. Questions about your data: ' + CONTACT_EN] },
  ],
};

export const TERMS: LegalDoc = {
  title: 'Điều khoản sử dụng · Terms of Service',
  updated: POLICY_VERSION,
  vi: [
    { h: 'Dùng ứng dụng', p: ['hocnoihocviet là công cụ luyện viết IELTS Writing Task 2. Bằng việc đăng nhập, bạn đồng ý với các điều khoản này và với Chính sách quyền riêng tư. Ứng dụng có gói miễn phí và gói Pro trả phí (xem Chính sách thanh toán, giao nhận và hoàn trả); tính năng và giới hạn dùng có thể thay đổi.'] },
    { h: 'Điều kiện và hạn chế khi dùng dịch vụ', p: ['Dịch vụ dùng được trên web, mọi nơi có Internet. Bạn cần một tài khoản Google để đăng nhập, và dùng từ 16 tuổi trở lên hoặc có cha mẹ hay người giám hộ đồng ý.','Thanh toán gói Pro chỉ hỗ trợ chuyển khoản bằng mã QR (VietQR) qua ngân hàng ở Việt Nam.','Gói miễn phí có giới hạn lượt dùng theo tuần, tháng và ngày như nêu ở trang Bảng giá. Mỗi tài khoản Pro dùng trên tối đa một điện thoại và một máy tính cùng lúc; đăng nhập thêm máy cùng loại thì máy cũ tự đăng xuất.','Không dùng dịch vụ để làm quá tải hệ thống, tự động hoá việc gọi AI, chia sẻ hay bán lại tài khoản, hoặc đăng nội dung vi phạm pháp luật. Chúng tôi có thể khoá tài khoản vi phạm.'] },
    { h: 'Tài khoản', p: ['Bạn đăng nhập bằng tài khoản Google và chịu trách nhiệm về những gì xảy ra trong tài khoản của mình. Hãy dùng ứng dụng đúng mục đích học tập, không lạm dụng hay làm quá tải hệ thống.'] },
    { h: 'Nội dung của bạn', p: ['Bài viết, mạch và từ vựng bạn tạo vẫn thuộc về bạn. Bạn cho phép chúng tôi lưu và xử lý nội dung đó (kể cả gửi tới nhà cung cấp AI) chỉ để vận hành các tính năng bạn dùng.'] },
    { h: 'Gói Pro và thanh toán', p: ['Gói Pro mở thêm lượt dùng AI và Tài liệu. Giá, cách thanh toán, thời hạn và việc hoàn tiền được nêu trong Chính sách thanh toán, giao nhận và hoàn trả. Mỗi tài khoản Pro dùng trên tối đa một điện thoại và một máy tính; không chia sẻ tài khoản.'] },
    { h: 'Nhận xét của AI', p: ['Nhận xét, điểm và gợi ý do AI tạo ra chỉ mang tính tham khảo, có thể chưa chính xác và không phải điểm thi chính thức. hocnoihocviet không liên kết với IELTS, British Council, IDP hay Cambridge.'] },
    { h: 'Dịch vụ và trách nhiệm', p: ['Dịch vụ được cung cấp "như hiện có", không cam kết hoạt động liên tục hay không có lỗi. Trong phạm vi pháp luật cho phép, chúng tôi không chịu trách nhiệm về thiệt hại phát sinh từ việc dùng ứng dụng.'] },
    { h: 'Đơn vị cung cấp dịch vụ', p: [BIZ_FULL_VI] },
    { h: 'Thay đổi và liên hệ', p: ['Chúng tôi có thể cập nhật các điều khoản này và sẽ đổi ngày ở đầu trang. ' + CONTACT_VI] },
  ],
  en: [
    { h: 'Using the app', p: ['hocnoihocviet is a tool for practising IELTS Writing Task 2. By signing in you agree to these terms and to the Privacy Policy. The app has a free plan and a paid Pro plan (see the Payment and Refund Policy); features and limits may change.'] },
    { h: 'Conditions and limits of the service', p: ['The service is used on the web, anywhere with Internet. You need a Google account to sign in, and must be 16 or older or have a parent or guardian\'s consent.','Paying for Pro is supported only by QR transfer (VietQR) through banks in Vietnam.','The free plan has weekly, monthly and daily limits as shown on the Pricing page. A Pro account may be used on at most one phone and one computer at a time; signing in on another device of the same kind signs the old one out.','Do not use the service to overload the system, automate AI calls, share or resell accounts, or post content that breaks the law. We may suspend accounts that do.'] },
    { h: 'Your account', p: ['You sign in with your Google account and are responsible for what happens under it. Use the app for learning and do not abuse it or overload the system.'] },
    { h: 'Your content', p: ['The essays, chains and vocabulary you create remain yours. You allow us to store and process them (including sending them to an AI provider) only to run the features you use.'] },
    { h: 'Pro plan and payment', p: ['The Pro plan adds AI use and the Tài liệu library. Prices, how to pay, duration and refunds are set out in the Payment and Refund Policy. Each Pro account may be used on at most one phone and one computer; do not share accounts.'] },
    { h: 'AI feedback', p: ['Feedback, scores and suggestions produced by AI are for guidance only, may be inaccurate, and are not official exam scores. hocnoihocviet is not affiliated with IELTS, the British Council, IDP or Cambridge.'] },
    { h: 'Service and liability', p: ['The service is provided "as is", with no promise that it is always available or error-free. To the extent the law allows, we are not liable for damage arising from using the app.'] },
    { h: 'Who provides the service', p: [BIZ_FULL_EN] },
    { h: 'Changes and contact', p: ['We may update these terms and will change the date at the top. ' + CONTACT_EN] },
  ],
};

/** Payment, digital delivery and refunds, shown at /refund. The refund rules are the owner's choice: change them here and the date above. */
export const REFUND: LegalDoc = {
  title: 'Chính sách thanh toán, giao nhận và hoàn trả · Payment, Delivery and Refund Policy',
  updated: POLICY_VERSION,
  vi: [
    { h: 'Dịch vụ bán ra', p: ['hocnoihocviet bán gói Pro, là dịch vụ số dùng trực tiếp trên website: thêm lượt dùng AI và quyền xem Tài liệu. Chúng tôi không bán hàng hoá cần giao tận nơi.','Các gói hiện có: Pro 1 tháng (99.000đ, dùng 30 ngày) và Pro 3 tháng (249.000đ, dùng 90 ngày). Giá niêm yết bằng đồng Việt Nam trên trang Bảng giá và là số tiền bạn trả, không có phụ phí nào khác.'] },
    { h: 'Chính sách giá', p: ['Giá được niêm yết công khai bằng đồng Việt Nam trên trang Bảng giá: Pro 1 tháng 99.000đ, Pro 3 tháng 249.000đ (tính ra khoảng 83.000đ mỗi tháng, thấp hơn 16% so với mua 3 lần gói 1 tháng). Gói miễn phí giá 0đ, với số lượt dùng mỗi tuần và mỗi tháng nêu trên trang Bảng giá.','Số tiền bạn thấy trên trang thanh toán là số tiền bạn phải trả, không có phụ phí hay khoản thu nào khác. Mua gói nào chỉ trả một lần cho gói đó; chúng tôi không tự động gia hạn và không tự trừ tiền lần sau.','Khi có chương trình tặng ngày Pro hoặc giảm giá, điều kiện được nêu ngay tại nơi hiển thị. Chúng tôi có thể đổi giá về sau; giá mới chỉ áp dụng cho các lần mua sau khi đổi, không ảnh hưởng gói bạn đã mua.'] },
    { h: 'Cách thanh toán', p: ['Bạn thanh toán bằng cách quét mã QR (VietQR) bằng app của bất kỳ ngân hàng nào ở Việt Nam. Thanh toán do PayOS xử lý. Chúng tôi không nhận và không lưu số thẻ hay thông tin tài khoản ngân hàng của bạn.','Chỉ chuyển khoản đúng số tiền và đúng nội dung trên mã QR do trang thanh toán tạo ra.'] },
    { h: 'Giao dịch vụ', p: ['Khi ngân hàng xác nhận thanh toán, gói Pro được bật tự động cho tài khoản của bạn, thường trong vài giây đến vài phút. Không có phí giao nhận.','Nếu bạn mua khi đang dùng Pro, số ngày mới được cộng thêm vào số ngày còn lại. Hết hạn, tài khoản quay về gói miễn phí; bài đã viết vẫn được giữ.','Nếu đã chuyển tiền mà sau 24 giờ Pro vẫn chưa bật, hãy liên hệ chúng tôi (mục "Cách gửi yêu cầu").'] },
    { h: 'Khi nào được hoàn tiền', p: ['Chúng tôi hoàn tiền 100% số tiền đã trả trong các trường hợp sau: (1) bạn đã trả tiền nhưng Pro không được bật và chúng tôi không xử lý được trong 3 ngày làm việc; (2) bạn bị trừ tiền hai lần cho cùng một đơn, thì hoàn phần trả thừa; (3) lỗi từ phía chúng tôi làm bạn không dùng được Pro trong thời gian dài, thì chúng tôi cộng bù ngày hoặc hoàn phần tiền tương ứng với số ngày chưa dùng được, theo lựa chọn của bạn.','Các trường hợp còn lại, khi Pro đã được bật và bạn đã dùng, chúng tôi không hoàn tiền, trừ khi pháp luật có quy định khác.'] },
    { h: 'Cách gửi yêu cầu', p: ['Gửi yêu cầu hoàn tiền hoặc hỏi về thanh toán qua email ' + BUSINESS.email + ', kèm email tài khoản, thời điểm chuyển tiền và nội dung chuyển khoản (dạng "HNHV…") hoặc ảnh chụp giao dịch.','Yêu cầu được chấp nhận sẽ được hoàn trong vòng 7 ngày làm việc, về đúng tài khoản ngân hàng đã chuyển tiền. Nếu hoàn tiền, gói Pro của đơn đó sẽ được tắt.'] },
    { h: 'Khiếu nại và giải quyết tranh chấp', p: ['Mọi khiếu nại về thanh toán hoặc dịch vụ được tiếp nhận qua email trên. Chúng tôi phản hồi trong vòng 3 ngày làm việc và cố gắng giải quyết trong vòng 15 ngày kể từ khi nhận đủ thông tin.','Nếu hai bên không tự thoả thuận được, tranh chấp được giải quyết theo quy định của pháp luật Việt Nam, tại cơ quan có thẩm quyền ở Việt Nam.'] },
    { h: 'Đơn vị bán', p: [BIZ_FULL_VI] },
  ],
  en: [
    { h: 'What we sell', p: ['hocnoihocviet sells the Pro plan, a digital service used on the website: more AI use and access to the Tài liệu library. We do not sell goods that need delivery.','Plans today: Pro 1 month (99,000 VND, used for 30 days) and Pro 3 months (249,000 VND, used for 90 days). Prices are listed in Vietnamese dong on the Pricing page and are what you pay, with no other fees.'] },
    { h: 'Pricing policy', p: ['Prices are published in Vietnamese dong on the Pricing page: Pro 1 month 99,000 VND, Pro 3 months 249,000 VND (about 83,000 VND a month, 16% less than buying the 1-month plan three times). The free plan costs 0 VND, with the weekly and monthly allowances shown on the Pricing page.','The amount shown on the payment page is the amount you pay, with no extra fees or charges. Each purchase is a single payment for that plan; we do not renew automatically and do not charge you again later.','When there is a free Pro days gift or a discount, its conditions are stated where it is shown. We may change prices later; a new price applies only to purchases made after the change and does not affect a plan you already bought.'] },
    { h: 'How to pay', p: ['You pay by scanning a QR code (VietQR) with the app of any bank in Vietnam. Payment is handled by PayOS. We do not receive or store your card or bank account details.','Transfer only the exact amount and the exact transfer note shown on the QR code made by the payment page.'] },
    { h: 'Delivery', p: ['When the bank confirms the payment, Pro is switched on for your account automatically, usually within seconds to a few minutes. There is no delivery fee.','If you buy while already on Pro, the new days are added to the days you have left. When Pro ends, the account goes back to the free plan; your writing is kept.','If you have paid and Pro is still not on after 24 hours, contact us (see "How to ask").'] },
    { h: 'When we refund', p: ['We refund 100% of what you paid in these cases: (1) you paid but Pro was not switched on and we could not fix it within 3 working days; (2) you were charged twice for the same order, in which case we refund the extra payment; (3) a fault on our side kept you from using Pro for a long time, in which case we add days back or refund the part for the days you could not use, as you choose.','In other cases, once Pro has been switched on and used, we do not refund, unless the law says otherwise.'] },
    { h: 'How to ask', p: ['Send a refund request or a question about payment by email to ' + BUSINESS.email + ', with your account email, the time of the transfer and the transfer note (like "HNHV…") or a screenshot of the transaction.','An accepted request is refunded within 7 working days to the same bank account that paid. If we refund, the Pro plan of that order is switched off.'] },
    { h: 'Complaints and disputes', p: ['Complaints about payment or the service are received by the email above. We reply within 3 working days and aim to settle within 15 days of receiving the full information.','If we cannot agree between ourselves, the dispute is settled under Vietnamese law by the competent authority in Vietnam.'] },
    { h: 'Seller', p: [BIZ_FULL_EN] },
  ],
};
