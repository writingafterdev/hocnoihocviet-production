'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { VerifiedBadge } from '@/components/ui/verified-badge';
import { FrostCloud } from '@/components/brand/FrostCloud';
import { isCloudColor } from '@/lib/cloud-colors';

/** What the chat API sends (see src/lib/db/chat.ts). */
export type Tag = 'idea' | 'bug' | 'thanks';
export type Status = 'new' | 'review' | 'doing' | 'done';
export interface Quote { id: string; userId: string; body: string }
export interface Feedback { good: string; stuck: string; want: string }
export interface Msg { id: string; channel: 'group' | 'dm' | 'staff'; threadId: string | null; userId: string; body: string; at: number; tag: Tag | null; status: Status; replyTo?: string | null; reply?: Quote | null; images?: string[] | null; /** The buyer's feedback this message (an admin's) answers. */ feedback?: Feedback | null; /** Only on this screen: a message on its way ('sending') or one that did not go ('failed', with `error`). */ pending?: 'sending' | 'failed'; error?: string }
export interface Author { name: string; username: string; pro: boolean; buyer: boolean; cloud: string | null; pic: boolean; admin: boolean }
export type Authors = Record<string, Author>;
export type LiveEvent = { type: 'msg'; msg: Msg; authors: Authors } | { type: 'del'; id: string } | { type: 'tag'; id: string; tag: Tag | null };

export const TAG_INFO: Record<Tag, { label: string; variant: 'blue' | 'tomato' | 'leaf' }> = {
  idea: { label: 'Góp ý', variant: 'blue' },
  bug: { label: 'Lỗi', variant: 'tomato' },
  thanks: { label: 'Cảm ơn', variant: 'leaf' },
};

/** "09:35" today, "14/12 09:35" before. */
export function clock(at: number) {
  const d = new Date(at), now = new Date();
  const hm = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false });
  return d.toDateString() === now.toDateString() ? hm : `${d.getDate()}/${d.getMonth() + 1} ${hm}`;
}

/** The sky and eye colours of the cloud avatars (the profile's five colours). */
const SKY: Record<string, [string, string, string]> = {
  brand: ['#2F62C4', '#77A1DD', '#1E4A9E'],
  tomato: ['#E5532A', '#FF9A7A', '#B83A1A'],
  sun: ['#E9A21E', '#FFE08A', '#B07A0A'],
  leaf: ['#2D881A', '#8FD67A', '#1F6A10'],
  blush: ['#EE6C9C', '#FFC9DD', '#B24470'],
};

/** A still copy of the profile's cloud (the moving one is too heavy to repeat in a long list). */
function Cloud({ color }: { color: string | null }) {
  const id = useId();
  const [a, b, eye] = SKY[color ?? 'brand'] ?? SKY.brand;
  return (
    <svg viewBox="36 36 168 168" width="100%" height="100%" aria-hidden="true" style={{ display: 'block' }}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient></defs>
      <rect x="0" y="0" width="240" height="240" fill={`url(#${id})`} />
      <g fill="#fff" fillOpacity=".94">
        <circle cx="115" cy="93" r="43" /><circle cx="163" cy="111" r="39" /><circle cx="156" cy="155" r="31" /><circle cx="107" cy="155" r="35" /><circle cx="72" cy="126" r="34" /><rect x="80" y="100" width="80" height="65" />
      </g>
      <rect x="96.5" y="106" width="18" height="31" rx="9" fill={eye} /><rect x="127.5" y="106" width="18" height="31" rx="9" fill={eye} />
    </svg>
  );
}

/** The admin's badge: a glossy gold tick (gold that shifts from cream to amber, a soft highlight on the top and a light that sweeps across now and then). */
function GoldTick({ px }: { px: number }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="-1.5 -1.5 25 25" width={px} height={px} aria-hidden="true" style={{ display: 'block', overflow: 'visible', filter: 'drop-shadow(0 1px 1.5px rgba(70,38,0,.5))' }}>
      <defs>
        <linearGradient id={id + 'g'} x1=".1" y1="0" x2=".9" y2="1"><stop offset="0" stopColor="#FFF3C2" /><stop offset=".28" stopColor="#F9D24E" /><stop offset=".58" stopColor="#DE9410" /><stop offset=".82" stopColor="#F6C443" /><stop offset="1" stopColor="#FFE9A0" /></linearGradient>
        <linearGradient id={id + 'l'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".75" /><stop offset=".5" stopColor="#fff" stopOpacity=".08" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <linearGradient id={id + 's'} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".9" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <clipPath id={id + 'c'}><path d="M20.396 11c-.018-.646-.215-1.275-.57-1.816-.354-.54-.852-.972-1.438-1.246.223-.607.27-1.264.14-1.897-.131-.634-.437-1.218-.882-1.687-.47-.445-1.053-.75-1.687-.882-.633-.13-1.29-.083-1.897.14-.273-.587-.704-1.086-1.245-1.44S11.647 1.62 11 1.604c-.646.017-1.273.213-1.813.568s-.969.854-1.24 1.44c-.608-.223-1.267-.272-1.902-.14-.635.13-1.22.436-1.69.882-.445.47-.749 1.055-.878 1.688-.13.633-.08 1.29.144 1.896-.587.274-1.087.705-1.443 1.245-.356.54-.555 1.17-.574 1.817.02.647.218 1.276.574 1.817.356.54.856.972 1.443 1.245-.224.606-.274 1.263-.144 1.896.13.634.433 1.218.877 1.688.47.443 1.054.747 1.687.878.633.132 1.29.084 1.897-.136.274.586.705 1.084 1.246 1.439.54.354 1.17.551 1.816.569.647-.016 1.276-.213 1.817-.567s.972-.854 1.245-1.44c.604.239 1.266.296 1.903.164.636-.132 1.22-.447 1.68-.907.46-.46.776-1.044.908-1.681s.075-1.299-.165-1.903c.586-.274 1.084-.705 1.439-1.246.354-.54.551-1.17.569-1.816z" /></clipPath>
      </defs>
      <path d="M20.396 11c-.018-.646-.215-1.275-.57-1.816-.354-.54-.852-.972-1.438-1.246.223-.607.27-1.264.14-1.897-.131-.634-.437-1.218-.882-1.687-.47-.445-1.053-.75-1.687-.882-.633-.13-1.29-.083-1.897.14-.273-.587-.704-1.086-1.245-1.44S11.647 1.62 11 1.604c-.646.017-1.273.213-1.813.568s-.969.854-1.24 1.44c-.608-.223-1.267-.272-1.902-.14-.635.13-1.22.436-1.69.882-.445.47-.749 1.055-.878 1.688-.13.633-.08 1.29.144 1.896-.587.274-1.087.705-1.443 1.245-.356.54-.555 1.17-.574 1.817.02.647.218 1.276.574 1.817.356.54.856.972 1.443 1.245-.224.606-.274 1.263-.144 1.896.13.634.433 1.218.877 1.688.47.443 1.054.747 1.687.878.633.132 1.29.084 1.897-.136.274.586.705 1.084 1.246 1.439.54.354 1.17.551 1.816.569.647-.016 1.276-.213 1.817-.567s.972-.854 1.245-1.44c.604.239 1.266.296 1.903.164.636-.132 1.22-.447 1.68-.907.46-.46.776-1.044.908-1.681s.075-1.299-.165-1.903c.586-.274 1.084-.705 1.439-1.246.354-.54.551-1.17.569-1.816z" fill={`url(#${id}g)`} stroke="#fff" strokeWidth="4" paintOrder="stroke" />
      <g clipPath={`url(#${id}c)`}>
        <ellipse cx="9" cy="4.2" rx="8.5" ry="5.2" fill={`url(#${id}l)`} />
        <path d="M-3 20 L9 -2" stroke="#fff" strokeOpacity=".28" strokeWidth="1.1" fill="none" />
        <rect x="-14" y="-4" width="8" height="32" fill={`url(#${id}s)`} transform="rotate(20 12 12)"><animateTransform attributeName="transform" type="translate" additive="sum" values="0 0;0 0;40 0;40 0" keyTimes="0;.55;.8;1" dur="4.2s" repeatCount="indefinite" /></rect>
      </g>
      <svg x="5.5" y="5.8" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#7A4600" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><polyline points="5 12.5 10 17.5 19 7.5" /></svg>
    </svg>
  );
}

/** Someone's picture as in their profile: their photo or cloud, a moving gradient ring and the Pro badge for Pro accounts. `hide` keeps the space but draws nothing (all but the last message of a group). */
export function ChatAvatar({ id, a, px = 32, hide = false, live = false }: { id: string; a?: Author; px?: number; hide?: boolean; live?: boolean }) {
  const admin = !!a?.admin;
  const pro = !!a?.pro && !admin;
  const buyer = !!a?.buyer && !admin;
  const slot = px + 8;
  // The badge sits half inside, half outside the circle, on its lower right edge (the 45° point).
  const bs = px >= 64 ? 26 : px >= 32 ? 16 : 12;
  const edge = (slot / 2) * (1 - Math.SQRT1_2) - bs / 2;
  return (
    <span aria-hidden="true" className="ch-av" style={{ width: slot, height: slot, flex: `0 0 ${slot}px`, visibility: hide ? 'hidden' : undefined }}>
      <span className={pro ? 'pro-ring' : buyer ? 'by-ring' : admin ? 'ch-admin-ring' : undefined} style={{ display: 'inline-flex', ['--pro-r' as string]: '50%', padding: pro || buyer || admin ? 2 : 0 }}>
        <span className={pro ? 'pro-ring-in' : buyer ? 'by-in' : undefined} style={{ display: 'inline-flex', padding: pro || buyer || admin ? 2 : 0, borderRadius: '50%', background: admin ? '#fff' : undefined }}>
          <span className="ch-av-pic" style={{ width: px, height: px }}>
            {a?.pic
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={`/api/chat/avatar/${id}`} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : live ? <FrostCloud crop background followPointer={false} color={isCloudColor(a?.cloud) ? a!.cloud as never : 'brand'} label="" /> : <Cloud color={a?.cloud ?? null} />}
          </span>
        </span>
      </span>
      {(pro || buyer) && (
        <span className="ch-av-badge" style={{ right: edge, bottom: edge }}>
          <VerifiedBadge decorative tone={pro ? 'pro' : 'buyer'} variant="shimmer" size={bs} />
        </span>
      )}
      {admin && <span className="ch-av-badge" style={{ width: bs - 2, height: bs - 2, right: edge + 1, bottom: edge + 1 }}><GoldTick px={bs - 2} /></span>}
    </span>
  );
}

/** The name with the PRO label for Pro accounts and an "Admin" label for the admin. */
export function ChatName({ a }: { a?: Author }) {
  return (
    <span className="ch-name">
      <span>{a?.name ?? 'Học viên'}</span>
      {a?.pro && !a.admin && <span className="ch-pro">PRO</span>}
      {a?.buyer && !a.admin && <span className="lab-buy">MACRO</span>}
      {a?.admin && <span className="ch-admin"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" /><path d="M9 12l2 2 4-4" /></svg><span>Admin</span></span>}
    </span>
  );
}

/**
 * Keeps a page live. Opens the room on the chat worker (a signed pass from /api/chat/ticket) and hands every event to `onEvent`; reconnects by itself.
 * While the connection is down (or chat has no live connection yet) `poll` runs every few seconds instead, and once a half minute while it is up, as a safety net.
 * `quiet`: only the connection, no timed `poll` (for a caller that has its own timer).
 */
export function useLive(room: 'group' | 'dm' | 'admin' | 'staff', onEvent: (e: LiveEvent) => void, poll: () => void, enabled = true, quiet = false) {
  const ev = useRef(onEvent), pl = useRef(poll);
  ev.current = onEvent; pl.current = poll;
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let ws: WebSocket | null = null, timer: ReturnType<typeof setTimeout> | undefined, stopped = false, wait = 2000;
    const connect = async () => {
      try {
        const r = await fetch(`/api/chat/ticket?room=${room}`, { credentials: 'same-origin', cache: 'no-store' });
        if (!r.ok) throw new Error('ticket');
        const { url, ticket } = await r.json();
        if (stopped) return;
        ws = new WebSocket(`${url}?t=${encodeURIComponent(ticket)}`);
        ws.onopen = () => { wait = 2000; setLive(true); pl.current(); };
        ws.onmessage = (m) => { try { ev.current(JSON.parse(String(m.data))); } catch { /* not ours */ } };
        ws.onclose = () => { setLive(false); if (!stopped) { timer = setTimeout(connect, wait); wait = Math.min(wait * 2, 30000); } };
        ws.onerror = () => ws?.close();
      } catch {
        setLive(false);
        if (!stopped) { timer = setTimeout(connect, wait); wait = Math.min(wait * 2, 30000); }
      }
    };
    connect();
    return () => { stopped = true; clearTimeout(timer); ws?.close(); };
  }, [room, enabled]);

  useEffect(() => {
    if (!enabled || quiet) return;
    const t = setInterval(() => { if (document.visibilityState === 'visible') pl.current(); }, live ? 30000 : 4000);
    const vis = () => { if (document.visibilityState === 'visible') pl.current(); };
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', vis); };
  }, [live, enabled, quiet]);

  return live;
}

/** Adds messages to a list without repeating any (the same message can come from the live connection and from the refresh), oldest first. */
export const merge = (list: Msg[], add: Msg[]) => {
  const seen = new Set(list.map((m) => m.id));
  const fresh = add.filter((m) => !seen.has(m.id));
  return fresh.length ? [...list, ...fresh].sort((x, y) => x.at - y.at) : list;
};
