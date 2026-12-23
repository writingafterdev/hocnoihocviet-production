'use client';

import { useCallback, useRef, useState } from 'react';
import type { Authors, Msg, Quote } from './shared';

interface Out { id: string; channel: 'group' | 'dm' | 'staff'; /** The admin writing to a student: whose private chat it goes in. */ to?: string; body: string; images: string[]; replyTo?: string; quote?: Quote | null; at: number; state: 'sending' | 'failed'; error?: string }

/**
 * Messages on their way. A message shows in the list the moment it is sent (a little faded, "Đang gửi…") and turns into the
 * real one when the server answers; if it does not go, it stays with "Gửi lại" and "Bỏ" so nothing typed is lost.
 * `me` is the sender's id; a real message of theirs with the same words hides the waiting copy (the live push can come before the answer).
 */
export function useOutbox(me: string, onSent: (m: Msg, a: Authors) => void) {
  const [out, setOut] = useState<Out[]>([]);
  const sent = useRef(onSent); sent.current = onSent;

  const run = useCallback(async (o: Out) => {
    setOut((l) => l.map((x) => (x.id === o.id ? { ...x, state: 'sending', error: undefined } : x)));
    let err = 'Chưa gửi được';
    try {
      const r = await fetch('/api/chat/send', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ channel: o.channel, to: o.to, body: o.body, replyTo: o.replyTo, images: o.images }) });
      if (r.ok) {
        const d = await r.json();
        sent.current(d.message, d.authors);
        setOut((l) => l.filter((x) => x.id !== o.id));
        return;
      }
      if (r.status === 429) err = 'Bạn nhắn nhanh quá, chờ một chút rồi gửi lại nha';
    } catch { err = 'Mất mạng rồi, bật lại rồi gửi lại nha'; }
    setOut((l) => l.map((x) => (x.id === o.id ? { ...x, state: 'failed', error: err } : x)));
  }, []);

  const send = useCallback((channel: 'group' | 'dm' | 'staff', body: string, images: string[], reply?: Msg | null, to?: string) => {
    const o: Out = { id: 'tmp-' + crypto.randomUUID(), channel, to, body, images, replyTo: reply?.id, quote: reply ? { id: reply.id, userId: reply.userId, body: reply.body } : null, at: Date.now(), state: 'sending' };
    setOut((l) => [...l, o]);
    run(o);
  }, [run]);

  const retry = useCallback((id: string) => { const o = out.find((x) => x.id === id); if (o) run(o); }, [out, run]);
  const drop = useCallback((id: string) => setOut((l) => l.filter((x) => x.id !== id)), []);

  /** The waiting ones of this channel as messages, for the end of the list. */
  const waiting = useCallback((channel: 'group' | 'dm' | 'staff', real: Msg[], to?: string): Msg[] =>
    out.filter((o) => o.channel === channel && o.to === to && !real.some((m) => m.userId === me && m.body === o.body && m.at >= o.at - 60_000 && (m.images?.length ?? 0) === o.images.length))
      .map((o) => ({ id: o.id, channel: o.channel, threadId: o.to ?? null, userId: me, body: o.body, at: o.at, tag: null, status: 'new' as const, replyTo: o.replyTo ?? null, reply: o.quote ?? null, images: o.images.length ? o.images : null, pending: o.state, error: o.error })), [out, me]);

  return { send, retry, drop, waiting };
}
