'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { Composer } from './Composer';
import { useOutbox } from './outbox';
import { MessageList } from './MessageList';
import { ChatAvatar, ChatName, merge, useLive, type Authors, type LiveEvent, type Msg, type Tag } from './shared';
import './chat.css';

/** 'group', 'staff', or the id of the student whose private chat is open. */
type View = string;

const post = (body: object) => fetch('/api/admin/chat', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

/** How far this admin has read each student's chat, on this device. A chat never opened here counts as unread while the student wrote last. */
const READ_KEY = 'chat-admin-read';
const readSeen = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(READ_KEY) || '{}') || {}; } catch { return {}; } };

/** The admin's Trò chiện: the group, the admins' room, and one private chat per student who wrote to the admin, the newest on top. */
export function AdminChat({ onBoard }: { onBoard: () => void }) {
  const [view, setView] = useState<View>('group');
  const [group, setGroup] = useState<Msg[]>([]);
  const [staff, setStaff] = useState<Msg[]>([]);
  /** The last message of each private chat, and the chats opened so far, both by student id. */
  const [last, setLast] = useState<Record<string, Msg>>({});
  const [chats, setChats] = useState<Record<string, Msg[]>>({});
  const [authors, setAuthors] = useState<Authors>({});
  const [me, setMe] = useState('');
  const [quote, setQuote] = useState<Msg | null>(null);
  const [seen, setSeen] = useState<Record<string, number>>({});
  const groupRef = useRef(group); groupRef.current = group;
  const staffRef = useRef(staff); staffRef.current = staff;
  const chatsRef = useRef(chats); chatsRef.current = chats;
  const viewRef = useRef(view); viewRef.current = view;

  const loadRoom = useCallback(async (channel: 'group' | 'staff') => {
    const list = (channel === 'group' ? groupRef : staffRef).current;
    try {
      const r = await fetch(`/api/chat/messages?channel=${channel}&after=${list.length ? list[list.length - 1].at : 0}`, { credentials: 'same-origin', cache: 'no-store' });
      if (!r.ok) return;
      const d = await r.json();
      setMe(d.me.id); setAuthors((p) => ({ ...p, ...d.authors })); (channel === 'group' ? setGroup : setStaff)((p) => merge(p, d.messages));
    } catch { /* next refresh */ }
  }, []);
  const loadThreads = useCallback(async () => {
    try {
      const r = await fetch('/api/admin/chat?view=threads', { credentials: 'same-origin', cache: 'no-store' });
      if (!r.ok) return;
      const d = await r.json();
      setAuthors((p) => ({ ...p, ...d.authors }));
      setLast(Object.fromEntries((d.messages as Msg[]).map((m) => [m.threadId!, m])));
    } catch { /* next refresh */ }
  }, []);
  const loadChat = useCallback(async (id: string) => {
    const list = chatsRef.current[id] ?? [];
    try {
      const r = await fetch(`/api/admin/chat?view=thread&id=${encodeURIComponent(id)}&after=${list.length ? list[list.length - 1].at : 0}`, { credentials: 'same-origin', cache: 'no-store' });
      if (!r.ok) return;
      const d = await r.json();
      setAuthors((p) => ({ ...p, ...d.authors }));
      setChats((p) => ({ ...p, [id]: merge(p[id] ?? [], d.messages) }));
    } catch { /* next refresh */ }
  }, []);

  useEffect(() => { loadRoom('group'); loadRoom('staff'); loadThreads(); }, [loadRoom, loadThreads]);
  // /tro-chien?voi=<student> opens that private chat (the link under a buyer's feedback), also when nothing was written in it yet.
  useEffect(() => { setSeen(readSeen()); const id = new URLSearchParams(window.location.search).get('voi'); if (id) setView(id); }, []);
  const student = view === 'group' || view === 'staff' ? null : view;
  useEffect(() => { if (student) loadChat(student); }, [student, loadChat]);

  /** A private message that arrived or was sent: into its chat when that one is open, and on top of the list. */
  const takeDm = (m: Msg, a: Authors) => {
    const id = m.threadId; if (!id) return;
    setAuthors((p) => ({ ...p, ...a }));
    setChats((p) => (p[id] ? { ...p, [id]: merge(p[id], [m]) } : p));
    setLast((p) => (p[id] && p[id].at > m.at ? p : { ...p, [id]: m }));
  };
  const room = (channel: 'group' | 'staff') => (e: LiveEvent) => {
    const set = channel === 'group' ? setGroup : setStaff;
    if (e.type === 'msg' && e.msg.channel === channel) { setAuthors((p) => ({ ...p, ...e.authors })); set((p) => merge(p, [e.msg])); }
    else if (e.type === 'del') set((p) => p.filter((m) => m.id !== e.id));
  };
  const inChats = (fn: (l: Msg[]) => Msg[]) => setChats((p) => Object.fromEntries(Object.entries(p).map(([id, l]) => [id, fn(l)])));
  useLive('group', room('group'), () => loadRoom('group'));
  useLive('staff', room('staff'), () => loadRoom('staff'));
  useLive('admin', (e: LiveEvent) => {
    if (e.type === 'msg' && e.msg.channel === 'dm') takeDm(e.msg, e.authors);
    else if (e.type === 'del') { inChats((l) => l.filter((m) => m.id !== e.id)); loadThreads(); }
    else if (e.type === 'tag') inChats((l) => l.map((m) => (m.id === e.id ? { ...m, tag: e.tag, status: 'new' } : m)));
  }, () => { loadThreads(); const v = viewRef.current; if (v !== 'group' && v !== 'staff') loadChat(v); });

  // The chat on screen counts as read up to its last message.
  const top = student ? Math.max(last[student]?.at ?? 0, chats[student]?.at(-1)?.at ?? 0) : 0;
  useEffect(() => {
    if (!student || !top) return;
    setSeen((p) => {
      if ((p[student] ?? 0) >= top) return p;
      const next = { ...readSeen(), ...p, [student]: top };
      try { localStorage.setItem(READ_KEY, JSON.stringify(next)); } catch { /* private mode: the dot comes back next time */ }
      return next;
    });
  }, [student, top]);

  const box = useOutbox(me, (m, a) => {
    if (m.channel === 'dm') return takeDm(m, a);
    setAuthors((p) => ({ ...p, ...a })); (m.channel === 'staff' ? setStaff : setGroup)((p) => merge(p, [m]));
  });
  const channel = student ? 'dm' : (view as 'group' | 'staff');
  const send = (text: string, images: string[]) => { box.send(channel, text, images, quote, student ?? undefined); setQuote(null); };
  const list = student ? chats[student] ?? [] : view === 'staff' ? staff : group;
  const remove = async (id: string) => {
    const keep = (l: Msg[]) => l.filter((m) => m.id !== id);
    if (student) inChats(keep); else (view === 'staff' ? setStaff : setGroup)(keep);
    await post({ action: 'delete', id });
    if (student) loadThreads();
  };
  const tag = async (m: Msg, t: Tag | null) => {
    inChats((l) => l.map((x) => (x.id === m.id ? { ...x, tag: t, status: 'new' } : x)));
    await post({ action: 'tag', id: m.id, tag: t });
  };

  const pick = (v: View) => { setView(v); setQuote(null); };
  const rows = Object.entries(last).sort((a, b) => b[1].at - a[1].at);
  // Opened from a link before anyone wrote: the student still gets a row, so it is clear whose chat this is.
  const people: [string, Msg | null][] = student && !last[student] ? [[student, null], ...rows] : rows;
  const name = student ? authors[student]?.name ?? 'Học viên' : view === 'staff' ? 'Kênh admin' : 'Nhóm Tổng';

  return (
    <div className="ch ch-adm">
      <aside className="ch-side" aria-label="Các cuộc trò chuyện">
        <button type="button" className="ch-chan" aria-pressed={view === 'group'} onClick={() => pick('group')}>
          <span className="ch-chan-l">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/icons/chat-group.png" alt="" width={20} height={20} /><span>Nhóm Tổng</span></span>
        </button>
        <button type="button" className="ch-chan" aria-pressed={view === 'staff'} onClick={() => pick('staff')}>
          <span className="ch-chan-l"><Lock className="ch-chan-i" aria-hidden="true" /><span>Kênh admin</span></span>
        </button>
        <div className="ch-people">
          {people.map(([id, m]) => {
            const a = authors[id], fresh = !!m && m.userId === id && id !== student && m.at > (seen[id] ?? 0);
            return (
              <button key={id} type="button" className={'ch-person' + (fresh ? ' fresh' : '')} aria-pressed={student === id} onClick={() => pick(id)}>
                <ChatAvatar id={id} a={a} px={28} />
                <span className="ch-person-t">
                  <b>{a?.name ?? 'Học viên'}</b>
                  {m && <span>{m.userId === id ? '' : m.userId === me ? 'Bạn: ' : 'Admin: '}{m.body || 'Đã gửi ảnh'}</span>}
                </span>
                {fresh && <i role="img" aria-label="Có tin chưa đọc" />}
              </button>
            );
          })}
        </div>
      </aside>

      <section className="ch-main" aria-label={name}>
        <div className="ch-top">
          {view === 'staff' && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src="/illustrations/guard-with-shield-and-key-protecting-private-information.svg" alt="" />
          )}
          {student ? <><ChatAvatar id={student} a={authors[student]} px={36} live /><h1><ChatName a={authors[student]} /></h1></> : <h1>{name}</h1>}
        </div>
        <MessageList key={view} messages={[...list, ...box.waiting(channel, list, student ?? undefined)]} authors={authors} meId={me} onDelete={remove} onReply={setQuote} onRetry={box.retry} onDiscard={box.drop}
          onTag={student ? tag : undefined} onBoard={onBoard} loading={!!student && !chats[student]} empty={student && chats[student] ? <p className="ch-empty">Chưa có tin nào với bạn này</p> : null} />
        <Composer key={'box-' + view} placeholder={student ? `Nhắn cho ${name}…` : view === 'staff' ? 'Nhắn trong kênh admin…' : 'Nhắn cho cả nhóm…'} onSend={send}
          replying={quote && { name: quote.userId === me ? 'Bạn' : authors[quote.userId]?.name ?? 'bạn', body: quote.body }} onCancelReply={() => setQuote(null)} />
      </section>
    </div>
  );
}
