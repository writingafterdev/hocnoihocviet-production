/** Client side of the AI routes (/api/ai/*). */
import { SignedOutError } from '../../attempts/store';
import { guest, guestBlocked } from '../../guest/guest';
import { markOut } from '../../pro/allowance';
import { isCardKind, LIMIT_LINE } from '../../pro/LimitCard';
import { track } from '@/lib/track';

export type AiErrorCode = 'not_configured' | 'limit' | 'refused' | 'bad_output' | 'upstream' | 'network' | 'invalid' | 'timeout' | 'guest' | 'rate' | 'locked';

export class AiRequestError extends Error {
  /** `kind`: for "limit", which allowance ran out (chain, essay, translate…). */
  constructor(public code: AiErrorCode, public kind?: string) { super(code); }
}

/** Builds the error for a failed response, and marks a used-up allowance so its card shows. */
function failed(data: { error?: string; detail?: string } | null) {
  const code = ((data && data.error) || 'upstream') as AiErrorCode;
  const kind = code === 'limit' ? data?.detail : undefined;
  if (kind) markOut(kind);
  return new AiRequestError(code, kind);
}

/**
 * What to show for a failed call. A used-up weekly or monthly allowance gives '' (its card shows instead, see
 * LimitCard); a daily one gives its own line.
 */
export function aiErrorText(e: unknown): string {
  if (!(e instanceof AiRequestError)) return AI_ERROR_TEXT.network;
  if (e.code === 'limit' && e.kind) return isCardKind(e.kind) ? '' : LIMIT_LINE[e.kind as keyof typeof LIMIT_LINE] || AI_ERROR_TEXT.limit;
  // A code without a line of its own still says something, so a button never fails in silence.
  return AI_ERROR_TEXT[e.code] || AI_ERROR_TEXT.upstream;
}

/** What to tell the student when a call fails. */
export const AI_ERROR_TEXT: Record<AiErrorCode, string> = {
  not_configured: 'Phần chấm bằng AI chưa được bật.',
  limit: 'Phần này bạn dùng hết lượt rồi nè, lên Pro thì dùng thả ga luôn.',
  refused: 'AI không xử lý được nội dung này. Thử sửa lại rồi gửi lại.',
  bad_output: 'AI trả về kết quả lỗi. Thử lại sau ít phút.',
  upstream: 'Máy chủ AI đang bận. Thử lại sau ít phút.',
  network: 'Mạng đang chập chờn. Thử lại nhé.',
  invalid: 'Dữ liệu gửi đi chưa hợp lệ. Tải lại trang rồi thử lại.',
  timeout: 'AI mất quá lâu để trả lời. Thử lại nhé (lượt này không bị tính).',
  rate: 'Bạn bấm nhanh quá, đợi một chút rồi thử lại nhé.',
  locked: 'Câu này chỉ mở cho bạn đã mua tài liệu hoặc đã mua Pro nha.',
  guest: 'Phần này cần AI nên bạn đăng nhập để dùng nhé.',
};

/** How long the browser waits per route before giving up (ms): a bit more than the server's two attempts. */
const WAIT_MS: Record<string, number> = { 'chain-check': 200_000, 'chain-hint': 150_000, 'vocab-bank': 150_000, 'step-vocab': 150_000, 'end-hint': 120_000, 'step-scan': 150_000, 'essay-review': 320_000, 'essay-fix': 260_000, 'guided-plan': 300_000, 'task1-plan': 300_000, 'task1-hint': 90_000, 'task1-arrange': 90_000, 'task1-review': 320_000, 'task1-fix': 260_000, 'paragraph-review': 150_000, translate: 100_000, 'vocab-paragraph': 200_000, 'vocab-groups': 30_000 };

/** Tells Analytics how a call to an AI route went (route and result only), so features that fail or run out show up. */
async function watched<T>(path: string, run: () => Promise<T>): Promise<T> {
  try {
    const out = await run();
    track('ai_ok', { route: path });
    return out;
  } catch (e) {
    if (e instanceof AiRequestError) {
      if (e.code === 'limit') track('ai_limit', { route: path, kind: e.kind || '' });
      else if (e.code !== 'guest') track('ai_error', { route: path, code: e.code });
    }
    throw e;
  }
}

export const postAi = <T>(path: string, body: unknown): Promise<T> => watched(path, () => postAiRaw<T>(path, body));
export const postAiStream = (path: string, body: unknown, signal?: AbortSignal): Promise<{ text: string; stop: string }> => watched(path, () => postAiStreamRaw(path, body, signal));

async function postAiRaw<T>(path: string, body: unknown): Promise<T> {
  if (guest.on) { guestBlocked(); throw new AiRequestError('guest'); }
  let res: Response;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), WAIT_MS[path] || 120_000);
  try {
    res = await fetch('/api/ai/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(body), signal: ctl.signal });
  } catch {
    throw new AiRequestError(ctl.signal.aborted ? 'timeout' : 'network');
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 401) throw new SignedOutError();
  const data = await res.json().catch(() => null);
  if (!res.ok) throw failed(data);
  return data as T;
}

/**
 * A route that streams the AI's reply (Messages API events) straight through. Returns the reply text and
 * why it stopped; a stream that ends early counts as cut off ("max_tokens"), so a mostly complete reply
 * can still be used.
 */
async function postAiStreamRaw(path: string, body: unknown, signal?: AbortSignal): Promise<{ text: string; stop: string }> {
  if (guest.on) { guestBlocked(); throw new AiRequestError('guest'); }
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), WAIT_MS[path] || 120_000);
  // A caller that stops waiting (the grading no longer needs this part) aborts the request too.
  if (signal) { if (signal.aborted) ctl.abort(); else signal.addEventListener('abort', () => ctl.abort(), { once: true }); }
  try {
    let res: Response;
    try {
      res = await fetch('/api/ai/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(body), signal: ctl.signal });
    } catch {
      throw new AiRequestError(ctl.signal.aborted ? 'timeout' : 'network');
    }
    if (res.status === 401) throw new SignedOutError();
    if (!res.ok || !res.body) {
      const data = await res.json().catch(() => null);
      throw failed(data);
    }
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '', text = '', stop = '';
    const handle = (block: string) => {
      const data = block.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('');
      if (!data) return;
      let ev: { type?: string; delta?: { type?: string; text?: string; stop_reason?: string } };
      try { ev = JSON.parse(data); } catch { return; }
      if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta') text += ev.delta.text || '';
      else if (ev.type === 'message_delta' && ev.delta?.stop_reason) stop = ev.delta.stop_reason;
      else if (ev.type === 'error') throw new AiRequestError('upstream');
    };
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i: number;
        while ((i = buf.indexOf('\n\n')) >= 0) { handle(buf.slice(0, i)); buf = buf.slice(i + 2); }
      }
      if (buf.trim()) handle(buf);
    } catch (e) {
      if (e instanceof AiRequestError) throw e;
      if (!text) throw new AiRequestError(ctl.signal.aborted ? 'timeout' : 'network');
      stop = 'max_tokens'; // broke off mid-reply: keep what arrived if it is complete enough
    }
    if (!text) throw new AiRequestError('upstream');
    if (stop === 'refusal') throw new AiRequestError('refused');
    return { text, stop: stop || 'max_tokens' };
  } finally {
    clearTimeout(timer);
  }
}
