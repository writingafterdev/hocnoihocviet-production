/** Reading a model's JSON reply. Pure: used by the server (ask) and the browser (streamed essay review). */
import { jsonrepair } from 'jsonrepair';

/** The JSON object inside a reply that may carry code fences or stray text (non-Claude models). */
export function jsonPart(text: string) {
  const t = text.replace(/```(?:json)?/gi, '');
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  return a >= 0 && b > a ? t.slice(a, b + 1) : t;
}

/** Repairs a reply cut off mid-JSON; null unless every required top-level field survived. */
export function salvage(text: string, required: string[]): Record<string, unknown> | null {
  const a = text.indexOf('{');
  if (a < 0) return null;
  try {
    const out = JSON.parse(jsonrepair(text.slice(a).replace(/```\s*$/, '')));
    if (!out || typeof out !== 'object' || !required.every((k) => k in out)) return null;
    // The item that was being written when the reply stopped is incomplete: drop it.
    const last = Object.keys(out).pop();
    if (Array.isArray(out[last])) out[last].pop();
    return out;
  } catch { return null; }
}

/**
 * Parses a reply: as is, then with the JSON cut out of any surrounding text, then repaired (unescaped quotes,
 * trailing commas). A reply that stopped at max_tokens is salvaged when its top-level fields are complete.
 * Throws 'max_tokens' or 'invalid_json'.
 */
/** Stray words with a known Vietnamese meaning (longest first): put in its place, since the sentence without them reads broken ("Câu này chỉ повтор lại"). */
const STRAY: Record<string, string> = {
  'повторяет': 'lặp', 'повторять': 'lặp', 'повтор': 'lặp', 'менее': 'ít', 'более': 'nhiều', 'только': 'chỉ', 'конкретно': 'cụ thể', 'пример': 'ví dụ',
  '展开': 'viết rõ', '重复': 'lặp lại', '具体': 'cụ thể', '例子': 'ví dụ', '解释': 'giải thích', '说明': 'nói rõ', '读者': 'người đọc', '原因': 'nguyên nhân', '结果': 'kết quả', '影响': 'ảnh hưởng',
};
const TONED = /[đăơưĐĂƠƯ\u1EA0-\u1EF9]/;
const ONSET = '(?:ngh|ng|nh|ch|gh|gi|kh|ph|qu|th|tr|[bcdđghklmnprstvx])?';
const SYLLABLE = new RegExp('^' + ONSET + '[aeiouy]{1,3}(?:ch|ng|nh|[cmnpt])?$', 'i');
const GLUED = new RegExp('^(' + ONSET + '[aeiouyăâêôơưà-ãè-êìíò-õùúýĩũ\\u1EA0-\\u1EF9]{1,3}(?:ch|ng|nh|[cmnpt])?)([a-z]{3,})$', 'i');
/** A Vietnamese syllable with other letters stuck to it ("đọcardan"): the letters go, or get their space back when they are a word ("đọccho"). Only when the syllable has a letter no other language here uses, so English and French words are left alone. */
const unglue = (text: string) => text.replace(/\p{L}{5,}/gu, (w) => {
  const m = GLUED.exec(w);
  if (!m || !TONED.test(m[1])) return w;
  return SYLLABLE.test(m[2]) ? m[1] + ' ' + m[2] : m[1];
});
/** A model sometimes drops a word of another script (Cyrillic, Chinese, Thai...) into a Vietnamese sentence: take it out. */
export function stripStray(text: string): string {
  return unglue(text).replace(/([”"] )should (?:be|is)(?= [“"\\])/g, '$1phải là').replace(new RegExp('[ \\t]*(' + Object.keys(STRAY).join('|') + ')[ \\t]*', 'g'), (_, w: string) => ' ' + STRAY[w] + ' ').replace(/[ \t]*[\u0370-\u03FF\u0400-\u052F\u0590-\u06FF\u0900-\u097F\u0E00-\u0E7F\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF]+[ \t]*/g, ' ');
}

export function parseReply<T>(text: string, stop: string, required: string[]): T {
  if (stop === 'max_tokens') {
    const kept = salvage(text, required);
    if (!kept) throw new Error('max_tokens');
    return kept as T;
  }
  try { return JSON.parse(text) as T; } catch { /* below */ }
  try { return JSON.parse(jsonPart(text)) as T; } catch { /* below */ }
  try { return JSON.parse(jsonrepair(jsonPart(text))) as T; } catch { throw new Error('invalid_json'); }
}
