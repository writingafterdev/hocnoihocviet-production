/**
 * Vilao (api.vilao.ai, an OpenAI-compatible gateway): DeepSeek for Task 2 grading (free accounts and Pro: Vilao alone since 23/12/2026) and for
 * the small jobs (see askStream and callVilaoChain). Secrets: VILAO_API_KEY (required), VILAO_BASE_URL and VILAO_MODEL (optional). Each call is logged to
 * ai_trial (the admin's "So sánh model") with provider 'vilao', and its price counts in the student cost tables (ai_cost, ai_spend).
 */
import { hasCjk } from '../cjk-check';
import { VND_PER_USD } from '../config';
import { recordCost, recordTrial } from './cost';
import { readStream, StreamError } from './sse';

export const VILAO_BASE = 'https://api.vilao.ai/v1';
/** The owner's combo on Vilao (Combo gốc "deepsek": chim, then chib, then creq): one name, and Vilao itself goes on to the next model when one is down. */
export const VILAO_COMBO = 'deepsek';
/** The small jobs ask chib by name: it bills tokens from 3 đ a call, while the combo starts at chim, which takes at least 8 đ. */
export const VILAO_DEFAULT_MODEL = 'chib/deepseek-v4.1-flash';
// The model thinks before it answers and the thinking counts against max_tokens: at 16000 one part (TR/CC comments) used all of it and was cut off, so it gets far more room.
const VILAO_MAX_TOKENS = 64_000;
const VND_PER_REQUEST = 12;
/**
 * What a call costs in đồng (Vilao's price list, 23/12/2026): creq 12 đ a request; chim 40.5 / 162 đ per 1M tokens in / out, at least 8 đ; chib 303.75 / 1,215 đ
 * (121.5 for cached input), at least 3 đ. The combo's reply doesn't say whether chim or chib wrote it, so it counts as chim, its first model.
 */
export const vilaoVnd = (model: string, u: { input?: number; cached?: number; output?: number }) => {
  const input = u.input || 0, output = u.output || 0, cached = Math.min(u.cached || 0, input);
  if (!input && !output) return model.startsWith('creq/') ? VND_PER_REQUEST : 0;
  if (model.endsWith('-req')) return VND_PER_REQUEST;
  if (model.startsWith('chib/')) return Math.max(3, ((input - cached) * 303.75 + cached * 121.5 + output * 1215) / 1_000_000);
  return Math.max(8, (input * 40.5 + output * 162) / 1_000_000);
};

/**
 * Added to the system prompt of the scores and ideas/flow parts when Vilao grades (never to the shared grading prompt):
 * the DeepSeek models tended to judge Task Response from the first body point only.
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
/**
 * The second try, for what Vilao can't see: a reply that came back broken, or one still being written after two minutes. It names another group because
 * Vilao keeps replies: the same request to the combo, chim or chib gets the same stored (broken) reply back (tried 23/12/2026).
 */
export const VILAO_SECOND_MODEL = 'creq/deepseek-v4.1-flash-req';
/** First and second try of a call. VILAO_MODELS (comma-separated) or VILAO_MODEL replace both, e.g. when the combo is renamed on Vilao. */
export const vilaoModels = (e: CloudflareEnv, grading: boolean) => {
  const list = (e.VILAO_MODELS || e.VILAO_MODEL || '').split(',').map((x) => x.trim()).filter(Boolean);
  return list.length ? list : [grading ? VILAO_COMBO : VILAO_DEFAULT_MODEL, VILAO_SECOND_MODEL];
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

/** How long the model may write nothing at all before the call counts as stuck. The combo can lose about 50 s on a model that is down before the next one starts. */
const SILENT_MS = 75_000;
const isTimeout = (err: unknown) => err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');

/**
 * One call. The reply is streamed and collected here: asked for in one piece, nothing is sent until it is finished, and Cloudflare drops a request
 * that has had no bytes for two minutes (524 at 125 s: 10 of 16 combo calls on 24/12/2026, with the reply thrown away).
 */
export async function callVilao(e: CloudflareEnv, { system, input, maxTokens, timeoutMs, model, track, onWriting }: { system: string; input: string; maxTokens: number; timeoutMs: number; model: string; onWriting?: () => void; track?: { userId: string; kind: string; label?: string; ref?: string } }) {
  const started = Date.now();
  // The combo is logged with the model Vilao picked: "deepsek/deepseek-v4.1-flash".
  let name = model;
  const log = async (ok: boolean, status: string, u: { input?: number; cached?: number; output?: number } = {}, stop = '') => {
    if (!track) return;
    const usd = vilaoVnd(name, u) / VND_PER_USD;
    await recordTrial(e.DB, { userId: track.userId, kind: track.kind, model: name, ms: Date.now() - started, ok, status, usd, input: u.input || 0, cached: u.cached || 0, output: u.output || 0, stop, label: track.label, ref: track.ref, provider: 'vilao' });
    // What Vilao charged goes on the money meter (ai_spend): a free account's grading is limited by it. A reply that came back (even one that was cut or unreadable) was paid for.
    if (ok || status === 'cut' || status === 'bad_json') await recordCost(e.DB, track.userId, track.kind, { usd, input: u.input || 0, cached: u.cached || 0, output: u.output || 0 });
  };
  const cutOff = new AbortController();
  // The same limit while waiting for the reply to begin.
  const begun = setTimeout(() => cutOff.abort(), SILENT_MS);
  let res: Response;
  try {
    res = await fetch((e.VILAO_BASE_URL || VILAO_BASE).replace(/\/$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + e.VILAO_API_KEY, 'content-type': 'application/json' },
      signal: AbortSignal.any([AbortSignal.timeout(timeoutMs), cutOff.signal]),
      body: JSON.stringify({ model, stream: true, stream_options: { include_usage: true }, max_tokens: Math.max(maxTokens, VILAO_MAX_TOKENS), messages: [{ role: 'system', content: system }, { role: 'user', content: input }] }),
    });
  } catch (err) { await log(false, isTimeout(err) ? 'timeout' : 'network'); throw err; } finally { clearTimeout(begun); }
  let text = '', finish: string | undefined, answered: string | undefined, used = { input: 0, cached: 0, output: 0 };
  try {
    if (res.ok && res.body && (res.headers.get('content-type') || '').includes('event-stream')) {
      const r = await readStream(res.body, SILENT_MS, () => cutOff.abort(), onWriting);
      text = r.text; finish = r.finish; answered = r.model; used = r.usage;
    } else {
      // An error, or a gateway that ignored `stream`.
      const j = (await res.json().catch((err) => { if (isTimeout(err)) throw err; return {}; })) as { model?: string; choices?: { message?: { content?: string }; finish_reason?: string }[]; usage?: { prompt_tokens?: number; completion_tokens?: number; prompt_tokens_details?: { cached_tokens?: number } } };
      text = j.choices?.[0]?.message?.content || ''; finish = j.choices?.[0]?.finish_reason; answered = j.model;
      used = { input: j.usage?.prompt_tokens || 0, cached: j.usage?.prompt_tokens_details?.cached_tokens || 0, output: j.usage?.completion_tokens || 0 };
    }
  } catch (err) {
    // Our own time limit can end while the reply is still being written: that is a timeout, not an empty reply.
    const why = err instanceof StreamError ? err.status : isTimeout(err) ? 'timeout' : 'dropped';
    await log(false, why, err instanceof StreamError ? err.usage : {});
    throw new Error('vilao_' + why);
  }
  if (model === VILAO_COMBO && answered) name = model + '/' + answered;
  console.log('ai_cost', 'vilao', name, 'in', used.input, 'cached', used.cached, 'out', used.output, (Date.now() - started) + 'ms', res.status);
  const stop = finish === 'length' ? 'max_tokens' : 'end_turn';
  // A reply that ran out of tokens is cut in the middle of its JSON: that part would come back with no comments, so the next step answers instead.
  const cut = res.ok && !!text && stop === 'max_tokens';
  const json = res.ok && !!text && !cut ? closeJson(text) : text;
  const bad = res.ok && !!text && !cut && json === null;
  await log(res.ok && !!text && !cut && !bad, res.ok ? (text ? (cut ? 'cut' : bad ? 'bad_json' : 'ok') : 'empty') : String(res.status), used, stop);
  if (cut) throw new Error('vilao_cut');
  if (bad) throw new Error('vilao_bad_json');
  if (!res.ok || !text) throw new Error('vilao_http_' + res.status + (res.ok ? '_empty' : ''));
  return { text: json || text, stop, input: used.input, output: used.output, model: name };
}

/**
 * A grading often takes 110 to 140 s. The second try used to start beside it at 2 minutes, and the one that lost was still paid for (24/12/2026).
 * A silent or broken call doesn't wait for this: it fails by itself (SILENT_MS) and the second try starts at once.
 */
const SLOW_MS = 180_000;
/**
 * Two tries at most, the first to answer wins. The second starts at once when the first one fails, or beside it when it is still not done after `slowMs`;
 * the first is never cut off, so a slow reply still counts. With `writing`, a first try that has begun writing by then is left alone until `lateMs`:
 * it is alive, only long. `call` runs one try.
 */
export function firstOfTwo<T>(call: (n: 0 | 1) => Promise<T>, slowMs = SLOW_MS, writing?: () => boolean, lateMs = slowMs): Promise<T> {
  return new Promise((done, fail) => {
    let started = 0, failed = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const go = () => {
      if (started > 1) return;
      call(started++ as 0 | 1).then((r) => { clearTimeout(timer); done(r); }, (err) => { failed++; if (started < 2) { clearTimeout(timer); go(); } else if (failed === 2) fail(err); });
    };
    timer = setTimeout(() => { if (writing?.() && lateMs > slowMs) timer = setTimeout(go, lateMs - slowMs); else go(); }, slowMs);
    go();
  });
}

/**
 * A small job normally answers in a few seconds. One that has written nothing after SMALL_SLOW_MS gets the second model beside it; one that is writing
 * gets it only at SMALL_LATE_MS (sooner when the job's own limit is short, so the second still has time to answer). The loser is paid for too.
 */
const SMALL_SLOW_MS = 20_000;
const SMALL_LATE_MS = 60_000;
/**
 * The small jobs (everything but grading) run on Vilao: two models, the first to answer wins (firstOfTwo). A reply with Chinese, Japanese or Korean in it counts
 * as failed. `timeoutMs` is the limit for both together. The first model used to be cut off at 60 s and only then the second one asked (seen live, 23/12/2026).
 */
export async function callVilaoChain(e: CloudflareEnv, grading: boolean, o: { system: string; input: string; maxTokens: number; timeoutMs: number; track?: { userId: string; kind: string; label?: string; ref?: string } }) {
  const order = vilaoModels(e, grading);
  const until = Date.now() + o.timeoutMs;
  let writing = false;
  return firstOfTwo(async (n) => {
    if (n) console.log('ai_second_try', o.track?.kind || 'assist');
    const r = await callVilao(e, { ...o, timeoutMs: Math.max(until - Date.now(), 1000), model: order[n] || order[0], onWriting: n ? undefined : () => { writing = true; } });
    if (hasCjk(r.text)) throw new Error('vilao_cjk');
    return r;
  }, grading ? SLOW_MS : SMALL_SLOW_MS, grading ? undefined : () => writing, grading ? SLOW_MS : Math.min(SMALL_LATE_MS, Math.round(o.timeoutMs * 0.6)));
}
