/**
 * Chinese, Japanese or Korean characters that slip into Vietnamese text (any model can do it).
 * `fixCjk` runs on every model's reply: only the strings that have them are sent to be translated back, and the reply is
 * given up on (the next model answers) when that cannot be done.
 */
import { hasCjk } from '../cjk-check';
import { callVilao, VILAO_DEFAULT_MODEL, vilaoConfigured } from './vilao';
import { callGemini, geminiKeys, LITE_GRADE_MODELS } from './gemini';

const REPAIR_TASK = 'Bạn sửa MỘT câu tiếng Việt bị lỗi máy: có thể lẫn chữ Trung, Nhật, Hàn hoặc chữ bị vỡ. Dịch phần chữ nước ngoài sang tiếng Việt cho khớp nghĩa câu, sửa chữ bị vỡ cho đúng ý, giữ nguyên mọi phần khác (giọng văn, dấu câu, ngoặc kép). Chỉ trả lại câu đã sửa, không giải thích.';

/**
 * One string, repaired: a Flash Lite model first, then Vilao's small model. Each answer is checked for CJK; the next route tries when one fails or still has
 * the characters, and it only throws (cjk_unrepaired) when every route that is set up has failed. Each failure is logged with its route.
 */
async function repairOne(e: CloudflareEnv, kind: string, s: string): Promise<string> {
  const routes: { name: string; run: () => Promise<string> }[] = [];
  if (geminiKeys(e).length) routes.push({ name: 'gemini', run: async () => (await callGemini(e, { system: REPAIR_TASK, input: s, maxTokens: 1000, timeoutMs: 40_000, effort: 'low', only: LITE_GRADE_MODELS })).text });
  if (vilaoConfigured(e)) routes.push({ name: 'vilao', run: async () => (await callVilao(e, { system: REPAIR_TASK, input: s, maxTokens: 4000, timeoutMs: 60_000, model: VILAO_DEFAULT_MODEL })).text });
  if (!routes.length) throw new Error('cjk_no_repair');
  for (const r of routes) {
    try {
      const text = (await r.run()).trim();
      if (text && !hasCjk(text)) return text;
      console.warn('ai_cjk_repair_failed', kind, r.name, text ? 'still_cjk' : 'empty');
    } catch (err) {
      console.warn('ai_cjk_repair_failed', kind, r.name, err instanceof Error ? err.message : err);
    }
  }
  throw new Error('cjk_unrepaired');
}

/** The reply with every JSON string (or, for a plain-text reply, the whole text) that holds CJK characters repaired. */
export async function fixCjk(e: CloudflareEnv, kind: string, text: string): Promise<string> {
  if (!hasCjk(text)) return text;
  const t = text.trim();
  if (!/^[{[]/.test(t) && !/^```/.test(t)) {
    console.warn('ai_cjk', kind, 'plain');
    return repairOne(e, kind, text);
  }
  const lits = [...new Set((text.match(/"(?:[^"\\]|\\.)*"/g) || []).filter((l) => hasCjk(l)))];
  console.warn('ai_cjk', kind, lits.length);
  const fixed = new Map<string, string>();
  await Promise.all(lits.map(async (l) => {
    let s: string;
    try { s = JSON.parse(l) as string; } catch { throw new Error('cjk_unrepaired'); }
    fixed.set(l, JSON.stringify(await repairOne(e, kind, s)));
  }));
  return text.replace(/"(?:[^"\\]|\\.)*"/g, (l) => fixed.get(l) ?? l);
}
