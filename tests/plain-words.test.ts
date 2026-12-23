import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plainWords } from '../src/core/essay/plain-words';
import { stripStray } from '../src/lib/ai/json';

test('hard words become everyday ones', () => {
  assert.equal(plainWords('Từ nối hơi máy móc và Thân bài 2 còn mỏng.'), 'Từ nối hơi rập khuôn và Thân bài 2 còn sơ sài.');
  assert.equal(plainWords('Luận điểm này chưa thuyết phục, thêm câu giải thích cơ chế.'), 'Ý chính này chưa làm người đọc tin, thêm câu giải thích vì sao.');
  assert.equal(plainWords('Người đọc phải tự nối hai cơ chế này lại.'), 'Người đọc phải tự nối hai lý do này lại.');
  assert.equal(plainWords('Đoạn bác ý việc làm chưa rõ.'), 'Đoạn trả lời lại ý việc làm chưa rõ.');
});

test('figures of speech are said plainly', () => {
  assert.equal(plainWords('Nêu ý ngược xong cần nói vì sao phía mình vẫn nặng hơn.'), 'Nêu ý ngược xong cần nói vì sao bạn vẫn giữ ý kiến của mình.');
  assert.equal(plainWords('Câu này lại giúp phe kia'), 'Câu này ủng hộ ý kiến ngược lại');
  assert.equal(plainWords('Ví dụ này chưa đỡ cho ý trên.'), 'Ví dụ này chưa chứng minh được ý trên.');
  assert.equal(plainWords('Câu vỡ nghĩa'), 'Câu khó hiểu');
  assert.equal(plainWords('Câu cũng nhảy tới rối loạn lo âu.'), 'Câu cũng nói ngay sang rối loạn lo âu.');
  assert.equal(plainWords('Nhớ lái ý nhượng bộ về phe mình'), 'Nhớ nói vì sao bạn vẫn giữ ý kiến của mình');
  assert.equal(plainWords('không là thành giúp phe kia đó'), 'không là thành ủng hộ ý kiến ngược lại đó');
  assert.equal(plainWords('Nhớ chốt câu hỏi ngược'), 'Nhớ trả lời điều người đọc sẽ hỏi lại');
  assert.equal(plainWords('còn bỏ trống là thành nhảy cóc ngay'), 'còn bỏ trống là thiếu lời giải thích ngay');
  assert.equal(plainWords('Nhớ mở đoạn ôm hết cả đoạn'), 'Nhớ viết câu đầu nêu đủ ý của đoạn');
  assert.equal(plainWords('cứ thêm một bước ở giữa từ sự việc tới tác động'), 'cứ thêm một câu giải thích từ sự việc tới tác động');
  assert.equal(plainWords('Thiếu bước ở giữa'), 'Thiếu câu giải thích');
});

test('the same words with another meaning stay', () => {
  for (const t of ['Máy móc thay con người ở nhà máy.', 'Nhiều công ty dùng máy móc, còn máy móc thì cần người sửa.', 'Hai bên thảo luận điểm này.', 'Cơ chế thị trường làm giá tăng.', 'Hộp này nặng hơn hộp kia.', 'Phụ huynh đỡ lo hơn.', '“luxury goods are a machine”']) assert.equal(plainWords(t), t);
});

test('a stray foreign word is put into Vietnamese, or taken out when unknown', () => {
  assert.equal(stripStray('Câu này chỉ повтор lại hai điều đó.'), 'Câu này chỉ lặp lại hai điều đó.');
  assert.equal(stripStray('hay ốm cần được展开 thêm một tình huống'), 'hay ốm cần được viết rõ thêm một tình huống');
  assert.equal(stripStray('bạn cần thêm từ менее phổ biến'), 'bạn cần thêm từ ít phổ biến');
  assert.equal(stripStray('Câu này странно hơi dài.'), 'Câu này hơi dài.');
});

test('letters stuck to a Vietnamese word are taken off, normal words stay', () => {
  assert.equal(stripStray('Lỗi không làm người đọcardan hiểu sai.'), 'Lỗi không làm người đọc hiểu sai.');
  assert.equal(stripStray('người đọccho rằng'), 'người đọc cho rằng');
  for (const t of ['Nghiêng về phương hướng trường học, khuyến khích những người thường xuyên đọc nghiêm túc.', 'Chuyện được giải quyết triệt để nhưng khoảng cách vẫn rộng.', '“café society, naïve clichés and résumés”', 'quyển truyện nguyên bản khuynh hướng ngoằn ngoèo khuỷu tay']) assert.equal(stripStray(t), t);
});

test('an English "should be" between two quotes is put into Vietnamese', () => {
  assert.equal(stripStray('“too many works” should is “too much work”'), '“too many works” phải là “too much work”');
});
