/**
 * A save that may still be running while the tab closes. Browsers refuse a `keepalive` request once the bodies in flight pass 64 KB, counted in bytes:
 * a Vietnamese letter with its marks takes 2 or 3, so 30,000 characters can already be too much (23/12/2026: long essays stopped saving).
 */
const KEEPALIVE_BYTES = 60_000;
export const fitsKeepalive = (body: string) => body.length < KEEPALIVE_BYTES && new TextEncoder().encode(body).length < KEEPALIVE_BYTES;

/** PUTs `body`; when the browser refuses the keepalive request (other saves are still in flight), it is sent again as a normal one. */
export async function saveFetch(url: string, init: RequestInit & { body: string }, send: typeof fetch = (u, o) => fetch(u, o)): Promise<Response> {
  if (!fitsKeepalive(init.body)) return send(url, init);
  try { return await send(url, { ...init, keepalive: true }); } catch { return send(url, init); }
}
