/**
 * Chinese, Japanese or Korean characters that slip into Vietnamese text (any model can do it, GLM and Muse most often).
 * `fixCjk` runs on every model's reply: only the strings that have them are sent to be translated back, and the reply is
 * given up on (the next model answers) when that cannot be done.
 */
import { callBudget, REPAIR_TASK } from './glm';
import { callMuse, museConfigured } from './muse';

export const CJK = /[㐀-鿿぀-ヿ가-힯]/;

/** One string, repaired by the cheap route (GLM) when it is set up, otherwise by Muse. Throws when neither is, or the repair still has the characters. */
async function repairOne(e: CloudflareEnv, kind: string, s: string): Promise<string> {
  let text: string;
  if (e.AI_HINT_API_KEY) text = (await callBudget(e, kind as never, REPAIR_TASK, s, 'low', 600)).text;
  else if (museConfigured(e)) text = (await callMuse(e, { system: REPAIR_TASK, input: s, maxTokens: 800, timeoutMs: 60_000 })).text;
  else throw new Error('cjk_no_repair');
  text = text.trim();
  if (!text || CJK.test(text)) throw new Error('cjk_unrepaired');
  return text;
}

/** The reply with every JSON string (or, for a plain-text reply, the whole text) that holds CJK characters repaired. */
export async function fixCjk(e: CloudflareEnv, kind: string, text: string): Promise<string> {
  if (!CJK.test(text)) return text;
  const t = text.trim();
  if (!/^[{[]/.test(t) && !/^```/.test(t)) {
    console.warn('ai_cjk', kind, 'plain');
    return repairOne(e, kind, text);
  }
  const lits = [...new Set((text.match(/"(?:[^"\\]|\\.)*"/g) || []).filter((l) => CJK.test(l)))];
  console.warn('ai_cjk', kind, lits.length);
  const fixed = new Map<string, string>();
  await Promise.all(lits.map(async (l) => {
    let s: string;
    try { s = JSON.parse(l) as string; } catch { throw new Error('cjk_unrepaired'); }
    fixed.set(l, JSON.stringify(await repairOne(e, kind, s)));
  }));
  return text.replace(/"(?:[^"\\]|\\.)*"/g, (l) => fixed.get(l) ?? l);
}
