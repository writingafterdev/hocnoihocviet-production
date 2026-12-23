/**
 * Vilao (api.vilao.ai, an OpenAI-compatible gateway): DeepSeek for Task 2 grading (free accounts and Pro: Vilao alone since 23/12/2026) and for
 * the small jobs (see askStream and callVilaoChain). Secrets: VILAO_API_KEY (required), VILAO_BASE_URL and VILAO_MODEL (optional). Each call is logged to
 * ai_trial (the admin's "So sánh model") with provider 'vilao'; it is not counted in the student cost tables or the daily spend cap.
 */
import { hasCjk } from '../cjk-check';
import { recordCost, recordTrial } from './cost';

export const VILAO_BASE = 'https://api.vilao.ai/v1';
export const VILAO_DEFAULT_MODEL = 'chib/deepseek-v4.1-flash';
// chib is billed by tokens (18/12/2026: 304 đ per 1M in, 1,215 đ per 1M out, cached input about 8% of that); creq/deepseek-v4.1-flash-req is billed 12 đ per request whatever the tokens; chim (23/12/2026) 40.5 đ per 1M in, 162 đ per 1M out, at least 8 đ a request, so a grading costs 8 đ there and a small job is cheaper on chib. All three write at the same speed (about 210 tokens a second, measured 23/12/2026). They feed the dollars shown in "So sánh model".
// The model thinks before it answers and the thinking counts against max_tokens: at 16000 one part (TR/CC comments) used all of it and was cut off, so it gets far more room.
const VILAO_MAX_TOKENS = 64_000;
const VND_PER_REQUEST = 12, VND_PER_USD = 26_000;
export const vilaoVnd = (model: string, u: { input?: number; cached?: number; output?: number }) => {
  if (model.startsWith('creq/')) return VND_PER_REQUEST;
  if (model.startsWith('chim/')) return Math.max(8, ((u.input || 0) * 40.5 + (u.output || 0) * 162) / 1_000_000);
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
export const VILAO_DEFAULT_CHAIN = ['chim/deepseek-v4.1-flash', VILAO_DEFAULT_MODEL];
/** The second try of a long grading part: another group of the same model, so one group being down (or not switched on for the key) doesn't fail both. */
export const VILAO_SECOND_MODEL = 'creq/deepseek-v4.1-flash-req';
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
  let raw: unknown = {};
  // Our own time limit can end while the reply is still being written: that is a timeout, not an empty reply.
  try { raw = await res.json(); } catch (err) { if (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')) { await log(false, 'timeout'); throw new Error('vilao_timeout'); } }
  const j = raw as { choices?: { message?: { content?: string }; finish_reason?: string }[]; usage?: { prompt_tokens?: number; completion_tokens?: number; prompt_tokens_details?: { cached_tokens?: number } } };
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

/** A weak essay can keep the model writing for over 2.5 minutes. Cutting it off there threw away a reply that was nearly done, and paid for it (23/12/2026). */
const SLOW_MS = 120_000;
/**
 * Two tries at most, the first to answer wins. The second starts at once when the first one fails, or beside it when it is still writing after `slowMs`
 * (two minutes for a long part of the grading); the first is never cut off, so a slow reply still counts. `call` runs one try.
 */
export function firstOfTwo<T>(call: (n: 0 | 1) => Promise<T>, slowMs = SLOW_MS): Promise<T> {
  return new Promise((done, fail) => {
    let started = 0, failed = 0;
    const go = () => {
      if (started > 1) return;
      call(started++ as 0 | 1).then((r) => { clearTimeout(timer); done(r); }, (err) => { failed++; if (started < 2) { clearTimeout(timer); go(); } else if (failed === 2) fail(err); });
    };
    const timer = setTimeout(go, slowMs);
    go();
  });
}

/** A small job normally answers in a few seconds; one still writing after this long gets the second model beside it. */
const SMALL_SLOW_MS = 20_000;
/**
 * The small jobs (everything but grading) run on Vilao: two models, the first to answer wins (firstOfTwo). A reply with Chinese, Japanese or Korean in it counts
 * as failed. `timeoutMs` is the limit for both together. The first model used to be cut off at 60 s and only then the second one asked (seen live, 23/12/2026).
 */
export async function callVilaoChain(e: CloudflareEnv, grading: boolean, o: { system: string; input: string; maxTokens: number; timeoutMs: number; track?: { userId: string; kind: string; label?: string; ref?: string } }) {
  // Grading: chim first (8đ a grading); a small job: chib first (under 1đ a call there, 8đ on chim).
  const custom = !!(e.VILAO_MODELS || e.VILAO_MODEL);
  const order = custom || grading ? vilaoModels(e) : [...vilaoModels(e)].reverse();
  const until = Date.now() + o.timeoutMs;
  return firstOfTwo(async (n) => {
    if (n) console.log('ai_second_try', o.track?.kind || 'assist');
    const r = await callVilao(e, { ...o, timeoutMs: Math.max(until - Date.now(), 1000), model: order[n] || order[0] });
    if (hasCjk(r.text)) throw new Error('vilao_cjk');
    return r;
  }, grading ? SLOW_MS : SMALL_SLOW_MS);
}
