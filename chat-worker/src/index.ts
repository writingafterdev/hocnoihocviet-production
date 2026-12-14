import { DurableObject } from 'cloudflare:workers';

export interface Env {
  CHAT_ROOM: DurableObjectNamespace<ChatRoom>;
  /** Shared with the app (same name there): signs the room tickets and the pushes. */
  CHAT_SECRET: string;
}

const enc = new TextEncoder();
const b64url = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function hmac(secret: string, data: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
}

/** Same length, same bytes: compared without stopping at the first difference. */
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** A ticket from the app is `<body>.<signature>`; body holds the room it opens and when it expires. */
async function ticketOpens(secret: string, ticket: string, room: string) {
  const [body, sig] = ticket.split('.');
  if (!body || !sig || !same(await hmac(secret, body), sig)) return false;
  try {
    const t = JSON.parse(atob(body.replace(/-/g, '+').replace(/_/g, '/')));
    return t.r === room && typeof t.exp === 'number' && t.exp > Date.now();
  } catch { return false; }
}

/**
 * One chat room: holds the open WebSocket connections (they sleep while nobody talks) and sends every event the app pushes to everyone in it.
 * Browsers only listen: what they send is ignored, so nobody can write a message without going through the app (which checks who they are and saves it).
 */
export class ChatRoom extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade') === 'websocket') {
      const [client, server] = Object.values(new WebSocketPair());
      this.ctx.acceptWebSocket(server);
      return new Response(null, { status: 101, webSocket: client });
    }
    const body = await request.text();
    for (const peer of this.ctx.getWebSockets()) { try { peer.send(body); } catch { /* closing */ } }
    return new Response('ok');
  }

  async webSocketMessage() { /* listen only */ }

  async webSocketClose(ws: WebSocket, code: number) {
    if (code >= 1000 && code < 5000 && ![1004, 1005, 1006, 1015].includes(code)) ws.close(code);
    else ws.close();
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const m = /^\/(room|push)\/([A-Za-z0-9_-]{1,80})$/.exec(url.pathname);
    if (!m || !env.CHAT_SECRET) return new Response('Not found', { status: 404 });
    const [, kind, room] = m;
    const stub = env.CHAT_ROOM.getByName(room);

    if (kind === 'room') {
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
      const ticket = url.searchParams.get('t') || '';
      if (!(await ticketOpens(env.CHAT_SECRET, ticket, room))) return new Response('Forbidden', { status: 403 });
      return stub.fetch(request);
    }

    // The app tells the room about a new message (and tag changes, deletions): the signature covers the room and the body.
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
    const body = await request.text();
    if (body.length > 20_000) return new Response('Too large', { status: 413 });
    if (!same(await hmac(env.CHAT_SECRET, 'push\n' + room + '\n' + body), request.headers.get('x-sig') || '')) return new Response('Forbidden', { status: 403 });
    return stub.fetch(new Request('https://room/push', { method: 'POST', body }));
  },
} satisfies ExportedHandler<Env>;
