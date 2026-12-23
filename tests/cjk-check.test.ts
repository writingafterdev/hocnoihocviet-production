// Which replies count as holding Chinese, Japanese or Korean text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hasCjk } from '@/lib/ai/cjk-check';

test('the faces from our own voice guide are not foreign text', () => {
  for (const s of ['Bạn sửa được rồi đó (・o・)', 'Câu này hơi khó hiểu （；へ；）', 'nhế (；へ；)', '(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧ xong rồi', 'chịu thôi ¯\\_(ツ)_/¯', 'Câu này ổn (´▽｀)']) assert.equal(hasCjk(s), false, s);
});

test('real Chinese, Japanese and Korean text is still caught', () => {
  for (const s of ['Câu này chỉ 重复 ý trên', 'Ý này (具体) chưa rõ', 'Bạn viết (ください) ở đây', '한국어', 'Câu này ổn (・o・) nhưng 例子 thì chưa']) assert.equal(hasCjk(s), true, s);
});
