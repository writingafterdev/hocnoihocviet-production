'use client';

import { useEffect, useRef, useState } from 'react';
import { useLive, type LiveEvent } from './shared';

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

/** The newest message, from the group or private, that has been neither read nor closed. */
export interface ChatNote { at: number; text: string; from: string; channel: 'group' | 'dm' }
type Newest = { at: number; text: string; name: string | null } | null;
const CLOSED = 'chat-note-closed';
const closedAt = () => { try { return Number(localStorage.getItem(CLOSED)) || 0; } catch { return 0; } };

/**
 * Whether the menu should show a dot on Trò chiện: someone else wrote in the group or to the student after they last looked.
 * Asks the server when the page opens, now and then while it is visible, and when it comes back to the front. On a device that never opened the chat,
 * everything already there counts as read (no dot for old messages).
 */
export function useChatDot(onChat: boolean) {
  const [dot, setDot] = useState(false);
  const [note, setNote] = useState<ChatNote | null>(null);
  /** Known after the first answer, so only signed-in visitors open a live connection. */
  const [who, setWho] = useState<{ id: string; admin: boolean } | null>(null);
  const checkRef = useRef(() => {});
  useEffect(() => {
    let stop = false;
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const r = await fetch('/api/chat/latest', { credentials: 'same-origin', cache: 'no-store' });
        if (!r.ok || stop) return;
        const d: Seen & { me: string; admin?: boolean; newest?: { group: Newest; dm: Newest } } = await r.json();
        setWho((w) => (w?.id === d.me ? w : { id: d.me, admin: !!d.admin }));
        let seen = read();
        if (!seen) { seen = { group: d.group, dm: d.dm }; try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch { /* ignore */ } }
        setDot(d.group > seen.group || d.dm > seen.dm);
        // The admin's chat page reads students' threads one by one, so being on it counts as having seen them.
        if (onChat && d.admin) markSeen('dm', d.dm);
        const fresh = (['group', 'dm'] as const).flatMap((channel) => {
          const m = d.newest?.[channel];
          if (!m || m.at <= seen![channel] || m.at <= closedAt()) return [];
          // To a student, a private message is always from the admin.
          return [{ at: m.at, text: m.text, channel, from: channel === 'dm' && !d.admin ? 'Admin' : m.name || 'Một bạn' }];
        }).sort((a, b) => b.at - a.at)[0];
        // What arrives while the chat is open is not announced again after leaving it.
        if (onChat && fresh) try { localStorage.setItem(CLOSED, String(fresh.at)); } catch { /* ignore */ }
        setNote(fresh ?? null);
      } catch { /* offline: keep what we show */ }
    };
    checkRef.current = check;
    check();
    // The live connection below announces at once; this catches what it missed.
    const t = setInterval(check, 45_000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener(EVENT, check);
    return () => { stop = true; clearInterval(t); document.removeEventListener('visibilitychange', check); window.removeEventListener(EVENT, check); };
  }, [onChat]);
  // A new message arrives over the same connection Trò chiện uses, and is shown from what it carries (no extra request from everyone online).
  // The chat page holds these connections itself.
  const heard = (e: LiveEvent) => {
    if (e.type !== 'msg' || !who || e.msg.userId === who.id) return;
    const channel = e.msg.channel === 'group' ? 'group' : 'dm';
    setDot(true);
    setNote({ at: e.msg.at, channel, text: e.msg.body.slice(0, 120), from: channel === 'dm' && !who.admin ? 'Admin' : e.authors[e.msg.userId]?.name || 'Một bạn' });
  };
  const on = !onChat && !!who, again = () => checkRef.current();
  useLive('group', heard, again, on, true);
  useLive('dm', heard, again, on && !who?.admin, true);
  useLive('admin', heard, again, on && !!who?.admin, true);
  useLive('staff', heard, again, on && !!who?.admin, true);

  const close = () => {
    if (note) try { localStorage.setItem(CLOSED, String(note.at)); } catch { /* private mode: it comes back on the next page */ }
    setNote(null);
  };
  return { dot: dot && !onChat, note: onChat ? null : note, close };
}
