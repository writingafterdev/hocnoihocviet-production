import { env } from './env';

export type AiErrorCode = 'not_configured' | 'limit' | 'refused' | 'bad_output' | 'upstream' | 'timeout';
export class AiError extends Error {
  constructor(public code: AiErrorCode, message?: string) { super(message || code); }
}

const STATUS: Record<AiErrorCode, number> = { not_configured: 503, limit: 429, refused: 422, bad_output: 502, upstream: 502, timeout: 504 };

/** Writes a failed AI request to the admin error log (best effort; "limit" is normal use, not an error). */
async function logAiError(code: AiErrorCode, detail: string | undefined, ctx?: { route?: string; userId?: string }) {
  if (code === 'limit') return;
  try {
    const { DB } = await env();
    await DB.batch([
      DB.prepare('delete from ai_error where at < ?').bind(Date.now() - 30 * 86_400_000),
      DB.prepare('insert into ai_error (at, userId, route, code, detail) values (?, ?, ?, ?, ?)').bind(Date.now(), ctx?.userId ?? null, ctx?.route ?? null, code, detail ? detail.slice(0, 120) : null),
    ]);
  } catch { /* logging must never break the response */ }
}

/** JSON error response for a failed AI route (logged to the admin error log). */
export async function aiErrorResponse(err: unknown, ctx?: { route?: string; userId?: string }) {
  const code: AiErrorCode = err instanceof AiError ? err.code : 'upstream';
  if (!(err instanceof AiError)) console.error('ai_route_failed', err);
  // `detail` (e.g. max_tokens, invalid_json) shows up in the browser's network tab, for debugging.
  const detail = err instanceof AiError && err.message !== code ? err.message : undefined;
  await logAiError(code, detail, ctx);
  return Response.json({ error: code, ...(detail ? { detail } : {}) }, { status: STATUS[code], headers: { 'Cache-Control': 'no-store' } });
}
