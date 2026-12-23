/**
 * Hard words the grader still lets through now and then, swapped for everyday ones before a student reads them. Only where the meaning is
 * certain: "từ nối hơi máy móc" is swapped, "máy móc thay con người" (an essay about robots) is not.
 * The first group of each pattern is what must stand before the word and is kept (no lookbehind: older iPhones can't read it).
 */
const SWAPS: [RegExp, string][] = [
  [/((?:hơi|khá|rất|quá|một cách|lặp|đều và|nối|nối còn|nối dùng|nối còn dùng) )máy móc/giu, 'rập khuôn'],
  [/(còn )máy móc(?=[.,;]| (?:và|hoặc|hay) (?:lặp|chưa|rời|đều))/giu, 'rập khuôn'],
  [/()còn mỏng/giu, 'còn sơ sài'],
  [/(giải thích (?:rõ )?)cơ chế/giu, 'vì sao'],
  [/(nói rõ )cơ chế/giu, 'lý do'],
  [/(^|[^\p{L}])cơ chế(?= (?:này|đó|khiến|vì sao))/giu, 'lý do'],
  [/(^|[^\p{L} ]|(?:^|[^\p{L}])(?!(?:thảo|bình|kết|tranh|lý) )\p{L}+ )luận điểm/giu, 'ý chính'],
  [/(^|[^\p{L}])luận cứ/giu, 'lý do'],
  [/(^|[^\p{L}])đoạn bác(?= ý| lại)(?: lại)?/giu, 'đoạn trả lời lại'],
  [/(^|[^\p{L}])bác ý(?= (?:ngược|việc|của|kinh tế|phía|đó|này))/giu, 'trả lời lại ý'],
  [/()(?:chữ|từ) trỏ/giu, 'từ thay thế'],
  [/()mắt xích/giu, 'lời giải thích'],
  [/()hướng triển khai/giu, 'cách bài sẽ đi tiếp'],
  [/()tính liên kết/giu, 'cách nối ý'],
  [/()chưa thuyết phục/giu, 'chưa làm người đọc tin'],
  [/()chưa chặt chẽ/giu, 'chưa hợp lý'],
  [/()hạ mức (?:khẳng định|chắc)(?: xuống)?/giu, 'nói nhẹ lại'],
  [/()nhạt đi/giu, 'yếu đi'],
  // Figures of speech (an opinion that "weighs more", "the other camp", a sentence that "breaks"): the plain meaning instead.
  [/(vì sao )(?:phía|bên|ý) (?:mình|bạn|của mình|của bạn) (?:vẫn )?nặng (?:ký )?hơn/giu, 'bạn vẫn giữ ý kiến của mình'],
  [/()(?:đang |lại )?(?:giúp|bênh)(?: cho)? (?:phe|phía|bên) kia/giu, 'ủng hộ ý kiến ngược lại'],
  [/()phe (?:kia|đối lập|bên kia)/giu, 'ý kiến ngược lại'],
  [/(câu (?:này )?)(?:bị )?vỡ nghĩa/giu, 'khó hiểu'],
  [/((?:chưa|không|có) )đỡ (?:được |cho )?(?=(?:ý|lý do|lập trường)(?:[^\p{L}]|$))/giu, 'chứng minh được '],
  [/((?:lập trường|lý do|lập luận|ý kiến|ý)(?: của bạn)?(?: này)? (?:vẫn |chưa |đã |mới )*)đứng vững/giu, 'hợp lý'],
  [/()lái ý nhượng bộ về phe mình/giu, 'nói vì sao bạn vẫn giữ ý kiến của mình'],
  [/()phe mình/giu, 'ý kiến của mình'],
  [/()thành (?:giúp|bênh) (?:phe|phía) kia/giu, 'thành ủng hộ ý kiến ngược lại'],
  [/()chốt câu hỏi ngược/giu, 'trả lời điều người đọc sẽ hỏi lại'],
  [/(là ý )nặng ký/giu, 'rõ ràng'],
  [/((?:mạch ý|câu|đoạn|là)(?: đọc)? )(?:chạy (?:mượt|êm)|mượt)/giu, 'dễ đọc'],
  [/()(?:hơi |là |thành |thành là )?nhảy cóc/giu, 'thiếu lời giải thích'],
  [/((?:giám khảo|người đọc)(?: từ vựng)? )(?:khựng(?: lại)?(?: giữa chừng)?|vấp)/giu, 'thấy khó hiểu'],
  [/(làm câu (?:hơi )?)khựng/giu, 'khó đọc'],
  [/()mỗi câu đẩy ý đi thêm một bước/giu, 'câu nào cũng thêm thông tin mới'],
  [/(thấy )hơi vòng vòng/giu, 'bị lặp'],
  [/()đẩy mạch ý tới kết quả/giu, 'viết mạch ý tới tận kết quả'],
  [/()dừng ở chỗ tiện/giu, 'dừng giữa chừng'],
  [/(câu nghe )mượt/giu, 'tự nhiên'],
  [/()(?:thêm )?một bước ở giữa/giu, 'thêm một câu giải thích'],
  [/(trước khi )chốt câu/giu, 'viết xong câu'],
  [/()chốt luôn bạn nghiêng bên nào/giu, 'nói rõ bạn đồng ý hay không đồng ý'],
  [/(bạn )lái ngay sang/giu, 'nói ngay tới'],
  [/()mở đoạn ôm hết cả đoạn/giu, 'viết câu đầu nêu đủ ý của đoạn'],
  [/()đi từ đầu tới cuối mượt lắm/giu, 'rõ từ đầu tới cuối'],
  [/(độ mạch lạc )trật nhịp/giu, 'bị giảm'],
  [/(câu (?:này |cũng |lại )*)nhảy (?:thẳng )?(?:tới|sang)(?= )/giu, 'nói ngay sang'],
  [/((?:thiếu|chưa có) )(?:một )?bước (?:nối|ở giữa)/giu, 'câu giải thích'],
  [/(người đọc (?:sẽ |hơi |phải )*)khựng lại(?: một chút| một nhịp)?/giu, 'thấy khó hiểu'],
];

export const plainWords = (text: string) => SWAPS.reduce((t, [re, to]) => t.replace(re, (m, before: string) => {
  const first = m[before.length];
  return before + (first !== first.toLowerCase() ? to[0].toUpperCase() + to.slice(1) : to);
}), text);
