/** The cheap route: GLM 5.3 Flash through OpenRouter (AI_HINT_API_KEY), tried before the main route on calls marked `budget`. */
import { parseReply } from '../json';
import { BUDGET_MS, type AiKind, type Usage } from '../config';

export interface Budget { rules?: string; check?: (out: unknown) => string }

// The cheap route (calls marked `budget`: Gợi ý, Kiểm tra, Viết bài plan, Sửa câu, translator, word lookups). GLM 5.3 Flash sometimes slips a few Chinese characters into Vietnamese text: only the
// strings that have them are sent back to be translated, and the main route answers the whole call if that fails too.
import { hasCjk } from '../cjk-check';
export const REPAIR_TASK = 'Bạn sửa MỘT câu tiếng Việt bị lỗi máy: có thể lẫn chữ Trung, Nhật, Hàn hoặc chữ bị vỡ. Dịch phần chữ nước ngoài sang tiếng Việt cho khớp nghĩa câu, sửa chữ bị vỡ cho đúng ý, giữ nguyên mọi phần khác (giọng văn, dấu câu, ngoặc kép). Chỉ trả lại câu đã sửa, không giải thích.';

export async function callBudget(e: CloudflareEnv, kind: AiKind, system: string, input: string, effort: string, maxTokens: number, timeoutMs?: number) {
  const url = (e.AI_HINT_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/+$/, '') + '/chat/completions';
  const only = (e.AI_HINT_PROVIDERS || 'wafer/us,cohere/nvfp4').split(',').map((s) => s.trim()).filter(Boolean);
  const model = e.AI_HINT_MODEL || 'z-ai/glm-5.3-flash';
  const started = Date.now();
  const res = await fetch(url, {
    method: 'POST', signal: AbortSignal.timeout(timeoutMs ?? BUDGET_MS[kind]),
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + e.AI_HINT_API_KEY },
    body: JSON.stringify({
      model, max_tokens: maxTokens, reasoning: { effort },
      messages: [{ role: 'system', content: system }, { role: 'user', content: input }],
      ...(only.length ? { provider: { only, allow_fallbacks: false } } : {}),
    }),
  });
  if (!res.ok) throw new Error('http_' + res.status + ' ' + (await res.text().catch(() => '')).slice(0, 200));
  const j = (await res.json()) as { choices?: { message?: { content?: string }; finish_reason?: string }[]; usage?: { prompt_tokens?: number; completion_tokens?: number } };
  const c = j.choices?.[0];
  const u = { input: j.usage?.prompt_tokens || 0, output: j.usage?.completion_tokens || 0 };
  console.log('ai_call', kind, model, (Date.now() - started) + 'ms', 'in=' + u.input, 'out=' + u.output, c?.finish_reason);
  return { text: c?.message?.content || '', stop: c?.finish_reason === 'length' ? 'max_tokens' : 'end_turn', usage: u };
}

/** Every string in a parsed reply, with a setter, so a broken one can be swapped for its repair. */
function strings(v: unknown, set: (s: string) => void, out: { text: string; set: (s: string) => void }[] = []) {
  if (typeof v === 'string') out.push({ text: v, set });
  else if (Array.isArray(v)) v.forEach((x, i) => strings(x, (s) => { v[i] = s; }, out));
  else if (v && typeof v === 'object') for (const k of Object.keys(v)) strings((v as Record<string, unknown>)[k], (s) => { (v as Record<string, unknown>)[k] = s; }, out);
  return out;
}

/**
 * The call on the cheap route. Returns undefined (after logging why) when the main route should answer instead:
 * not set up, an error, a cut-off or unreadable reply, or Chinese text the repair couldn't remove.
 */
export async function budgetAsk<T>(e: CloudflareEnv, kind: AiKind, { system, input, schema, effort, maxTokens, check, timeoutMs }: { system: string; input: string; schema?: Record<string, unknown>; effort: string; maxTokens: number; timeoutMs?: number; check?: (out: unknown) => string }, record: (u: Usage) => unknown): Promise<T | undefined> {
  try {
    const r = await callBudget(e, kind, system, input, effort, maxTokens, timeoutMs);
    await record(r.usage);
    if (r.stop === 'max_tokens') throw new Error('max_tokens');
    let box: { v: unknown } = { v: r.text.trim() };
    if (schema) box = { v: parseReply<unknown>(r.text, r.stop, (schema.required as string[]) || []) };
    if (!box.v) throw new Error('empty');
    const broken = strings(box.v, (s) => { box.v = s; }).filter((x) => hasCjk(x.text));
    if (broken.length) {
      console.warn('ai_budget_cjk', kind, broken.length);
      await Promise.all(broken.map(async (x) => {
        const fix = await callBudget(e, kind, REPAIR_TASK, x.text, 'low', 600);
        await record(fix.usage);
        const text = fix.text.trim();
        if (!text || hasCjk(text) || fix.stop === 'max_tokens') throw new Error('cjk_unrepaired');
        x.set(text);
      }));
    }
    const why = check?.(box.v);
    if (why) throw new Error('check: ' + why);
    return box.v as T;
  } catch (err) {
    console.warn('ai_budget_fallback', kind, err instanceof Error ? err.message : err);
    return undefined;
  }
}
