'use client';

import { useEffect, useState } from 'react';

type Seen = { group: number; dm: number };
const KEY = 'chat-seen';
const EVENT = 'chat-seen';

const read = (): Seen | null => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };

/** Remembers, on this device, how far the student has read a channel (the time of its last message they saw). */
export function markSeen(channel: 'group' | 'dm', at: number) {
  if (!at) return;
  const now = read() ?? { group: 0, dm: 0 };
  if (at <= now[channel]) return;
  try { localStorage.setItem(KEY, JSON.stringify({ ...now, [channel]: at })); } catch { /* private mode: no dot memory */ }
  window.dispatchEvent(new Event(EVENT));
}

/**
 * Whether the menu should show a dot on Trò chiện: someone else wrote in the group or to the student after they last looked.
 * Asks the server when the page opens, now and then while it is visible, and when it comes back to the front. On a device that never opened the chat,
 * everything already there counts as read (no dot for old messages).
 */
export function useChatDot(onChat: boolean) {
  const [dot, setDot] = useState(false);
  useEffect(() => {
    let stop = false;
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const r = await fetch('/api/chat/latest', { credentials: 'same-origin', cache: 'no-store' });
        if (!r.ok || stop) return;
        const d: Seen = await r.json();
        let seen = read();
        if (!seen) { seen = { group: d.group, dm: d.dm }; try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch { /* ignore */ } }
        setDot(d.group > seen.group || d.dm > seen.dm);
      } catch { /* offline: keep what we show */ }
    };
    check();
    const t = setInterval(check, 45_000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener(EVENT, check);
    return () => { stop = true; clearInterval(t); document.removeEventListener('visibilitychange', check); window.removeEventListener(EVENT, check); };
  }, [onChat]);
  return dot && !onChat;
}
