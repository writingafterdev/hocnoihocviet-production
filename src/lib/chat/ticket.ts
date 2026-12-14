/** Chat tickets: a short signed pass the app hands a signed-in browser so it can open a room on the chat worker (hocnoihocviet-chat). The worker checks the same signature. */

const enc = new TextEncoder();
const b64url = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function hmac(secret: string, data: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
}

/** A pass for one room, good for two minutes (the browser opens the connection right away). */
export async function signTicket(secret: string, room: string, ttlMs = 120_000) {
  const body = b64url(enc.encode(JSON.stringify({ r: room, exp: Date.now() + ttlMs })));
  return body + '.' + (await hmac(secret, body));
}

/** The signature the app puts on a push to the worker: it covers the room and the body. */
export const signPush = (secret: string, room: string, body: string) => hmac(secret, 'push\n' + room + '\n' + body);

/** The secret shared with the chat worker (Cloudflare secret CHAT_SECRET on both). In local development a fixed one is used; in production, none = chat stays on the slow path. */
export const chatSecret = (env: { CHAT_SECRET?: string }) => env.CHAT_SECRET || (process.env.NODE_ENV === 'production' ? null : 'dev-chat-secret');
