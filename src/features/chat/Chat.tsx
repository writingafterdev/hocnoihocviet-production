'use client';

import { useRouter } from 'next/navigation';
import { AdminChat } from './AdminChat';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Composer } from './Composer';
import { MessageList } from './MessageList';
import { markSeen } from './unread';
import { merge, useLive, type Authors, type LiveEvent, type Msg } from './shared';
import './chat.css';

type Ch = 'group' | 'dm';
const CH = {
  group: { name: 'Nhóm Tổng', icon: '/icons/chat-group.png', hero: '/illustrations/two-colleagues-teammates-work-friends.svg', title: 'Nhóm Tổng', placeholder: 'Nhắn cho cả nhóm…', empty: 'Chưa có tin nào. Bạn nhắn đầu tiên nhaaa' },
  dm: { name: 'Admin', icon: '/icons/chat-admin.png', hero: '/illustrations/customer-service-with-female-support-operator.svg', title: 'Nhắn cho admin', placeholder: 'Góp ý, báo lỗi hay nhắn gì cũng được…', empty: 'Chỉ bạn và admin thấy tin ở đây. Có góp ý, báo lỗi hay lời cảm ơn, cứ nhắn nha' },
} as const;

/** Trò chiện: the group everyone writes in, and a private channel to the admin. */
export function Chat() {
  const router = useRouter();
  const [ch, setCh] = useState<Ch>('group');
  const [msgs, setMsgs] = useState<Record<Ch, Msg[]>>({ group: [], dm: [] });
  const [authors, setAuthors] = useState<Authors>({});
  const [me, setMe] = useState('');
  // null until the first answer. The admin gets their own view (the group and everything students sent them) instead of a channel to themselves.
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [unread, setUnread] = useState<Record<Ch, number>>({ group: 0, dm: 0 });
  const [note, setNote] = useState('');
  const [replyTo, setReplyTo] = useState<Msg | null>(null);
  const chRef = useRef(ch); chRef.current = ch;
  const msgsRef = useRef(msgs); msgsRef.current = msgs;

  const take = useCallback((c: Ch, list: Msg[], a: Authors, counts = false) => {
    setAuthors((p) => ({ ...p, ...a }));
    setMsgs((p) => { const next = merge(p[c], list); return next === p[c] ? p : { ...p, [c]: next }; });
    if (counts && c !== chRef.current) setUnread((u) => ({ ...u, [c]: u[c] + list.length }));
  }, []);

  const load = useCallback(async (c: Ch) => {
    const list = msgsRef.current[c];
    const after = list.length ? list[list.length - 1].at : 0;
    try {
      const r = await fetch(`/api/chat/messages?channel=${c}&after=${after}`, { credentials: 'same-origin', cache: 'no-store' });
      if (!r.ok) return;
      const d = await r.json();
      setMe(d.me.id);
      setAdmin(!!d.me.admin);
      take(c, d.messages, d.authors, after > 0);
      setLoaded(true);
    } catch { /* offline: the next refresh tries again */ }
  }, [take]);

  const apply = useCallback((c: Ch) => (e: LiveEvent) => {
    if (e.type === 'msg' && e.msg.channel === c) take(c, [e.msg], e.authors, true);
    else if (e.type === 'del') setMsgs((p) => ({ ...p, [c]: p[c].filter((m) => m.id !== e.id) }));
  }, [take]);

  useLive('group', apply('group'), () => load('group'), admin !== true);
  useLive('dm', apply('dm'), () => load('dm'), admin === false);
  useEffect(() => { load('group'); }, [load]);
  useEffect(() => { if (admin === false) load('dm'); }, [admin, load]);

  // Whatever is on screen counts as read: the menu's dot goes out and stays out.
  useEffect(() => { const l = msgs[ch]; if (l.length) markSeen(ch, l[l.length - 1].at); }, [msgs, ch]);

  const pick = (c: Ch) => { setCh(c); setUnread((u) => ({ ...u, [c]: 0 })); setNote(''); setReplyTo(null); };

  const send = async (text: string, images: string[]) => {
    setNote('');
    const r = await fetch('/api/chat/send', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ channel: ch, body: text, replyTo: replyTo?.id, images }) });
    if (r.ok) { const d = await r.json(); take(ch, [d.message], d.authors); setReplyTo(null); return true; }
    setNote(r.status === 429 ? 'Bạn nhắn nhanh quá, chờ một chút nha' : 'Chưa gửi được, bạn thử lại nha');
    return false;
  };

  const cur = CH[ch];
  if (admin) return <AdminChat full onBoard={() => router.push('/admin?tab=board')} />;
  return (
    <div className="ch">
      <aside className="ch-side" aria-label="Các kênh">
        {(['group', 'dm'] as const).map((c) => (
          <button key={c} type="button" className="ch-chan" aria-pressed={ch === c} onClick={() => pick(c)}>
            <span className="ch-chan-l">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={CH[c].icon} alt="" width={20} height={20} /><span>{CH[c].name}</span></span>
            {unread[c] > 0 && <span className="ch-count">{unread[c]}</span>}
          </button>
        ))}
      </aside>
      <section className="ch-main" aria-label={cur.title}>
        <div className="ch-top">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cur.hero} alt="" />
          <h1>{cur.title}</h1>
        </div>
        <MessageList messages={msgs[ch]} authors={authors} meId={me} onReply={setReplyTo} empty={loaded ? <p className="ch-empty">{cur.empty}</p> : null} />
        {note && <p className="ch-note" role="status">{note}</p>}
        <Composer placeholder={cur.placeholder} onSend={send} replying={replyTo && { name: replyTo.userId === me ? 'Bạn' : authors[replyTo.userId]?.name ?? 'bạn', body: replyTo.body }} onCancelReply={() => setReplyTo(null)} />
      </section>
    </div>
  );
}
