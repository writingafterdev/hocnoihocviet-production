import { getCloudflareContext } from '@opennextjs/cloudflare';
import { chatSecret, signPush } from './ticket';

const LOCAL_WORKER = 'http://localhost:8799';

/** Public address browsers connect to. CHAT_URL (a variable) overrides it, e.g. when the worker gets its own domain. */
export const chatUrl = (env: { CHAT_URL?: string }) => env.CHAT_URL || (process.env.NODE_ENV === 'production' ? 'wss://hocnoihocviet-chat.writingafterx.workers.dev' : 'ws://localhost:8799');

/** Tells the chat worker to send an event to everyone connected to a room. Best effort: messages are already in D1, and open pages also poll. */
export async function pushToRooms(rooms: string[], event: unknown) {
  try {
    const { env } = await getCloudflareContext({ async: true });
    const secret = chatSecret(env);
    if (!secret) return;
    const body = JSON.stringify(event);
    await Promise.all(rooms.map(async (room) => {
      const init = { method: 'POST', body, headers: { 'x-sig': await signPush(secret, room, body) } };
      const path = '/push/' + encodeURIComponent(room);
      if (process.env.NODE_ENV !== 'production') return fetch(LOCAL_WORKER + path, init).catch(() => null);
      return env.CHAT?.fetch('https://chat.internal' + path, init).catch(() => null);
    }));
  } catch { /* nobody is listening: fine */ }
}
