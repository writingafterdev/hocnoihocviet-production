/**
 * Vilao (api.vilao.ai, an OpenAI-compatible gateway) for an admin's Task 2 grading only, to judge a model's quality on real reviews before
 * anyone else uses it (see askStream). Secrets: VILAO_API_KEY (required), VILAO_BASE_URL and VILAO_MODEL (optional). Each call is logged to
 * ai_trial (the admin's "So sánh model") with provider 'vilao'; it is not counted in the student cost tables or the daily spend cap.
 */
import { recordCost, recordTrial } from './cost';

export const VILAO_BASE = 'https://api.vilao.ai/v1';
export const VILAO_DEFAULT_MODEL = 'chib/deepseek-v4.1-flash';
// chib is billed by tokens (18/12/2026: 304 đ per 1M in, 1,215 đ per 1M out, cached input about 8% of that); creq/deepseek-v4.1-flash-req is billed 12 đ per request whatever the tokens. Both feed the dollars shown in "So sánh model".
// The model thinks before it answers and the thinking counts against max_tokens: at 16000 one part (TR/CC comments) used all of it and was cut off, so it gets far more room.
const VILAO_MAX_TOKENS = 64_000;
const VND_PER_REQUEST = 12, VND_PER_USD = 26_000;
const vilaoVnd = (model: string, u: { input?: number; cached?: number; output?: number }) => {
  if (model.startsWith('creq/')) return VND_PER_REQUEST;
  const input = u.input || 0, cached = Math.min(u.cached || 0, input);
  return ((input - cached) * 304 + cached * 24 + (u.output || 0) * 1215) / 1_000_000;
};

/**
 * Added to the system prompt of the scores and ideas/flow parts when Vilao grades (never to the shared grading prompt, and never for Muse or Gemini):
 * the DeepSeek models tended to judge Task Response from the first body point only, where Muse checked every point against the question.
 */
export const VILAO_TR_NOTE = `

# LƯU Ý THÊM KHI CHẤM TASK RESPONSE (chỉ cho lượt chấm này)
Trước khi kết luận về Task Response, tự liệt kê MỌI ý mà bài đã bàn: mở bài, từng ý chính của từng đoạn thân bài, và kết bài. Rồi đối chiếu TỪNG ý với đúng tiêu chí hay thước đo mà đề hỏi (ví dụ đề hỏi về lợi ích cho một nhóm đối tượng cụ thể, hay đặt hai khoản bên nhau để so, thì mỗi ý phải nối được về nhóm đó hoặc về phép so sánh đó).
Mỗi đoạn thân bài phải có một kết luận riêng về Task Response. Nếu ý chính của đoạn không quay lại tiêu chí của đề, hoặc chỉ nói về một phía mà đề cần so hai phía, thì nêu thành một nhận xét Task Response gắn vào câu của đoạn đó, kể cả khi ý ấy "cũng dùng được" hay không sai. Nhận xét Task Response phải phủ đủ mọi đoạn thân bài, không dừng ở ý đầu tiên, ở mở bài hay ở kết bài.`;

/** Added to every part when Vilao grades: the DeepSeek models read dry and leave out the smiles the shared voice asks for. It points back at that voice; it adds no new faces. */
export const VILAO_TONE_NOTE = `

# NHẮC LẠI GIỌNG VĂN (quan trọng với lượt này)
Mọi chữ học sinh đọc phải nghe như một người bạn đang nói chuyện: ấm, tự nhiên, có tiếng đệm cuối câu ("nha", "nè", "luôn"...) và có mặt cười ở khoảng một nửa số nhận xét, chỉ dùng đúng các mặt cười đã liệt kê ở phần giọng văn phía trên, gắn đúng lúc.
TUYỆT ĐỐI không dùng emoji hình ảnh (như 😮 😅 👍), chỉ dùng mặt cười gõ bằng ký tự đã liệt kê. Dòng "Cách sửa" và các lời khuyên ngắn cũng phải có tiếng đệm cuối câu, không viết cụt như một mệnh lệnh.
Không viết kiểu liệt kê khô hay văn báo cáo, không mở đầu nhận xét bằng một câu ra lệnh ("Viết thêm…", "Thêm…"). Mỗi nhận xét nhắc một chi tiết cụ thể lấy từ bài của học sinh, rồi nói bằng giọng bạn bè đang cùng sửa. Mọi quy tắc khác giữ nguyên.`;

export const vilaoConfigured = (e: CloudflareEnv) => !!e.VILAO_API_KEY;
// The models tried in turn (first = main, the rest answer if it fails, is cut off, or writes Chinese): VILAO_MODELS (comma-separated) or VILAO_MODEL, else these two, both DeepSeek v4.1 flash.
export const VILAO_DEFAULT_CHAIN = ['creq/deepseek-v4.1-flash-req', VILAO_DEFAULT_MODEL];
export const vilaoModels = (e: CloudflareEnv) => {
  const list = (e.VILAO_MODELS || e.VILAO_MODEL || '').split(',').map((x) => x.trim()).filter(Boolean);
  return list.length ? list : VILAO_DEFAULT_CHAIN;
};

/**
 * The DeepSeek models sometimes stop one closing brace short (seen on a scores reply: 4980 characters, valid except for the last "}"), and the browser
 * then shows "AI trả về kết quả lỗi". A reply that is only missing closers at the end is closed here; anything else that doesn't parse is a failed step.
 */
export function closeJson(text: string): string | null {
  const t = text.replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
  if (!t.startsWith('{')) return t;
  try { JSON.parse(t); return t; } catch { /* try closing it below */ }
  const stack: string[] = [];
  let inStr = false, esc = false;
  for (const ch of t) {
    if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true;
    else if (ch === '{') stack.push('}');
    else if (ch === '[') stack.push(']');
    else if (ch === '}' || ch === ']') { if (stack.pop() !== ch) return null; }
  }
  if (inStr || !stack.length) return null;
  const fixed = t + stack.reverse().join('');
  try { JSON.parse(fixed); return fixed; } catch { return null; }
}

export async function callVilao(e: CloudflareEnv, { system, input, maxTokens, timeoutMs, model, track }: { system: string; input: string; maxTokens: number; timeoutMs: number; model: string; track?: { userId: string; kind: string; label?: string; ref?: string } }) {
  const started = Date.now();
  const log = async (ok: boolean, status: string, u: { input?: number; cached?: number; output?: number } = {}, stop = '') => {
    if (!track) return;
    const usd = vilaoVnd(model, u) / VND_PER_USD;
    await recordTrial(e.DB, { userId: track.userId, kind: track.kind, model, ms: Date.now() - started, ok, status, usd, input: u.input || 0, cached: u.cached || 0, output: u.output || 0, stop, label: track.label, ref: track.ref, provider: 'vilao' });
    // What Vilao charged goes on the same meter as Muse's (ai_spend): a free account's grading is limited by it. A reply that came back (even one that was cut or unreadable) was paid for.
    if (ok || status === 'cut' || status === 'bad_json') await recordCost(e.DB, track.userId, track.kind, { usd, input: u.input || 0, cached: u.cached || 0, output: u.output || 0 });
  };
  let res: Response;
  try {
    res = await fetch((e.VILAO_BASE_URL || VILAO_BASE).replace(/\/$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + e.VILAO_API_KEY, 'content-type': 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({ model, max_tokens: Math.max(maxTokens, VILAO_MAX_TOKENS), messages: [{ role: 'system', content: system }, { role: 'user', content: input }] }),
    });
  } catch (err) { await log(false, err instanceof Error && err.name === 'TimeoutError' ? 'timeout' : 'network'); throw err; }
  const j = (await res.json().catch(() => ({}))) as { choices?: { message?: { content?: string }; finish_reason?: string }[]; usage?: { prompt_tokens?: number; completion_tokens?: number; prompt_tokens_details?: { cached_tokens?: number } } };
  const text = j.choices?.[0]?.message?.content || '';
  const used = { input: j.usage?.prompt_tokens || 0, cached: j.usage?.prompt_tokens_details?.cached_tokens || 0, output: j.usage?.completion_tokens || 0 };
  console.log('ai_cost', 'vilao', model, 'in', used.input, 'cached', used.cached, 'out', used.output, (Date.now() - started) + 'ms', res.status);
  const stop = j.choices?.[0]?.finish_reason === 'length' ? 'max_tokens' : 'end_turn';
  // A reply that ran out of tokens is cut in the middle of its JSON: that part would come back with no comments, so the next step answers instead.
  const cut = res.ok && !!text && stop === 'max_tokens';
  const json = res.ok && !!text && !cut ? closeJson(text) : text;
  const bad = res.ok && !!text && !cut && json === null;
  await log(res.ok && !!text && !cut && !bad, res.ok ? (text ? (cut ? 'cut' : bad ? 'bad_json' : 'ok') : 'empty') : String(res.status), used, stop);
  if (cut) throw new Error('vilao_cut');
  if (bad) throw new Error('vilao_bad_json');
  if (!res.ok || !text) throw new Error('vilao_http_' + res.status + (res.ok ? '_empty' : ''));
  return { text: json || text, stop, input: used.input, output: used.output, model };
}

/**
 * The small jobs (everything but grading) run on Vilao: its models answer in turn, and the next one answers if a model fails, is cut off or writes
 * Chinese, Japanese or Korean. Throws the last error when none answers.
 */
export async function callVilaoChain(e: CloudflareEnv, grading: boolean, o: { system: string; input: string; maxTokens: number; timeoutMs: number; track?: { userId: string; kind: string; label?: string; ref?: string } }) {
  let last: unknown = new Error('vilao_not_configured');
  // Grading: the per-request model first (a flat 12đ, measured 20/12/2026); a small job: the token-billed one first (a small call costs a few đ there, 12đ on the flat model).
  const custom = !!(e.VILAO_MODELS || e.VILAO_MODEL);
  const order = custom || grading ? vilaoModels(e) : [...vilaoModels(e)].reverse();
  for (const model of order) {
    try {
      const r = await callVilao(e, { ...o, model });
      if (/[㐀-鿿぀-ヿ가-힯]/.test(r.text)) { last = new Error('vilao_cjk'); continue; }
      return r;
    } catch (err) { last = err; }
  }
  throw last;
}
