/** Does a reply hold Chinese, Japanese or Korean text? Pure: used by the server's reply checks. */
const CJK = /[\u3400-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]/;

/**
 * The faces our own voice guide tells the models to use, like (・o・) or （；へ；）, are drawn with Japanese characters. They are not text: counting them as
 * foreign threw away good replies and paid for a second model (seen 23/12/2026). A bracket counts as a face when it is short, holds a symbol
 * (or is one single character), and has no Chinese or Korean character and no word in it.
 */
const face = (inner: string) => !/[\p{Script=Han}\p{Script=Hangul}]|\p{Script=Latin}{2}/u.test(inner) && (/[^\p{L}\p{N}\s]/u.test(inner) || [...inner].length === 1);

export const hasCjk = (text: string) => CJK.test(text) && CJK.test(text.replace(/[(（]([^()（）"]{1,14})[)）]/g, (m, inner: string) => (face(inner) ? '' : m)));
