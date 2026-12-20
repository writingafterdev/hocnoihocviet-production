'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Composer } from './Composer';
import { useOutbox } from './outbox';
import { MessageList } from './MessageList';
import { Pictures, useZoom } from './Rich';
import { ChatAvatar, ChatName, clock, merge, TAG_INFO, useLive, type Authors, type LiveEvent, type Msg, type Tag } from './shared';
import './chat.css';

type View = 'group' | 'inbox' | 'staff';
type Filter = 'all' | 'none' | Tag;
const FILTERS: { v: Filter; t: string }[] = [{ v: 'all', t: 'Tất cả' }, { v: 'none', t: 'Chưa gắn thẻ' }, { v: 'idea', t: 'Góp ý' }, { v: 'bug', t: 'Lỗi' }, { v: 'thanks', t: 'Cảm ơn' }];

const post = (body: object) => fetch('/api/admin/chat', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

/** The admin's chat: the group, and one inbox with every private message students sent, each taggable as a suggestion, a bug or a thank-you. */
/** `full`: fills the page like the student chat (Trò chiện); otherwise a card inside the admin page. */
export function AdminChat({ onBoard, full }: { onBoard: () => void; full?: boolean }) {
  const [view, setView] = useState<View>('group');
  const [group, setGroup] = useState<Msg[]>([]);
  const [inbox, setInbox] = useState<Msg[]>([]);
  const [staff, setStaff] = useState<Msg[]>([]);
  const [authors, setAuthors] = useState<Authors>({});
  const [me, setMe] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<string | null>(null);
  const [quote, setQuote] = useState<Msg | null>(null);
  const [zoom, openZoom] = useZoom();
  const groupRef = useRef(group); groupRef.current = group;
  const staffRef = useRef(staff); staffRef.current = staff;

  const loadGroup = useCallback(async () => {
    const after = groupRef.current.length ? groupRef.current[groupRef.current.length - 1].at : 0;
    try {
      const r = await fetch(`/api/chat/messages?channel=group&after=${after}`, { credentials: 'same-origin', cache: 'no-store' });
      if (!r.ok) return;
      const d = await r.json();
      setMe(d.me.id); setAuthors((p) => ({ ...p, ...d.authors })); setGroup((p) => merge(p, d.messages));
    } catch { /* next refresh */ }
  }, []);
  const loadStaff = useCallback(async () => {
    const after = staffRef.current.length ? staffRef.current[staffRef.current.length - 1].at : 0;
    try {
      const r = await fetch(`/api/chat/messages?channel=staff&after=${after}`, { credentials: 'same-origin', cache: 'no-store' });
      if (!r.ok) return;
      const d = await r.json();
      setMe(d.me.id); setAuthors((p) => ({ ...p, ...d.authors })); setStaff((p) => merge(p, d.messages));
    } catch { /* next refresh */ }
  }, []);
  const loadInbox = useCallback(async () => {
    try {
      const r = await fetch('/api/admin/chat?view=inbox', { credentials: 'same-origin', cache: 'no-store' });
      if (!r.ok) return;
      const d = await r.json();
      setAuthors((p) => ({ ...p, ...d.authors }));
      setInbox((p) => { const byId = new Map(p.map((m) => [m.id, m])); for (const m of d.messages as Msg[]) byId.set(m.id, m); return [...byId.values()].sort((a, b) => a.at - b.at); });
    } catch { /* next refresh */ }
  }, []);

  useEffect(() => { loadGroup(); loadInbox(); loadStaff(); }, [loadGroup, loadInbox, loadStaff]);

  useLive('group', (e: LiveEvent) => {
    if (e.type === 'msg' && e.msg.channel === 'group') { setAuthors((p) => ({ ...p, ...e.authors })); setGroup((p) => merge(p, [e.msg])); }
    else if (e.type === 'del') setGroup((p) => p.filter((m) => m.id !== e.id));
  }, loadGroup);
  useLive('staff', (e: LiveEvent) => {
    if (e.type === 'msg' && e.msg.channel === 'staff') { setAuthors((p) => ({ ...p, ...e.authors })); setStaff((p) => merge(p, [e.msg])); }
    else if (e.type === 'del') setStaff((p) => p.filter((m) => m.id !== e.id));
  }, loadStaff);
  useLive('admin', (e: LiveEvent) => {
    if (e.type === 'msg' && e.msg.channel === 'dm') { setAuthors((p) => ({ ...p, ...e.authors })); setInbox((p) => merge(p, [e.msg])); }
    else if (e.type === 'del') setInbox((p) => p.filter((m) => m.id !== e.id));
    else if (e.type === 'tag') setInbox((p) => p.map((m) => (m.id === e.id ? { ...m, tag: e.tag, status: 'new' } : m)));
  }, loadInbox);

  const box = useOutbox(me, (m, au) => { setAuthors((p) => ({ ...p, ...au })); (m.channel === 'staff' ? setStaff : setGroup)((p) => merge(p, [m])); });
  const sendGroup = (text: string, images: string[]) => { box.send('group', text, images, quote); setQuote(null); };
  const sendStaff = (text: string, images: string[]) => { box.send('staff', text, images, quote); setQuote(null); };
  const removeGroup = async (id: string) => { setGroup((p) => p.filter((m) => m.id !== id)); await post({ action: 'delete', id }); };
  const removeStaff = async (id: string) => { setStaff((p) => p.filter((m) => m.id !== id)); await post({ action: 'delete', id }); };

  const tag = async (m: Msg, t: Tag) => {
    const next = m.tag === t ? null : t;
    setInbox((p) => p.map((x) => (x.id === m.id ? { ...x, tag: next, status: 'new' } : x)));
    await post({ action: 'tag', id: m.id, tag: next });
  };
  const reply = async (m: Msg, text: string) => {
    const r = await post({ action: 'reply', threadId: m.threadId, body: text });
    if (!r.ok) return false;
    const d = await r.json(); setAuthors((p) => ({ ...p, ...d.authors })); setInbox((p) => merge(p, [d.message])); setOpen(null); return true;
  };

  // The student's messages, newest first; each carries the admin's replies that follow it in the same thread.
  const mine = inbox.filter((m) => m.userId === m.threadId);
  const items = mine.map((m, i) => {
    const next = mine.slice(i + 1).find((x) => x.threadId === m.threadId)?.at ?? Infinity;
    return { m, replies: inbox.filter((r) => r.threadId === m.threadId && r.userId !== r.threadId && r.at > m.at && r.at < next) };
  }).reverse();
  const count = (f: Filter) => items.filter(({ m }) => (f === 'all' ? true : f === 'none' ? !m.tag : m.tag === f)).length;
  const shown = items.filter(({ m }) => (filter === 'all' ? true : filter === 'none' ? !m.tag : m.tag === filter));
  const untagged = count('none');

  return (
    <div className={full ? 'ch ch-adm ch-full' : 'ch ch-adm'}>
      <aside className="ch-side" aria-label="Các kênh">
        <button type="button" className="ch-chan" aria-pressed={view === 'group'} onClick={() => { setView('group'); setQuote(null); }}>
          <span className="ch-chan-l">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/icons/chat-group.png" alt="" width={20} height={20} /><span>Nhóm Tổng</span></span>
        </button>
        <button type="button" className="ch-chan" aria-pressed={view === 'staff'} onClick={() => { setView('staff'); setQuote(null); }}>
          <span className="ch-chan-l"><Lock className="ch-chan-i" aria-hidden="true" /><span>Kênh admin</span></span>
        </button>
        <button type="button" className="ch-chan" aria-pressed={view === 'inbox'} onClick={() => setView('inbox')}>
          <span className="ch-chan-l">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/icons/chat-admin.png" alt="" width={20} height={20} /><span>Tất cả tin nhắn</span></span>
          {untagged > 0 && <span className="ch-count">{untagged}</span>}
        </button>
      </aside>

      {view === 'staff' ? (
        <section className="ch-main" aria-label="Kênh admin">
          <div className="ch-top">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/illustrations/guard-with-shield-and-key-protecting-private-information.svg" alt="" />
            <h1>Kênh admin</h1>
          </div>
          <MessageList messages={[...staff, ...box.waiting('staff', staff)]} authors={authors} meId={me} onDelete={removeStaff} onReply={setQuote} onRetry={box.retry} onDiscard={box.drop} />
          <Composer placeholder="Nhắn trong kênh admin…" onSend={sendStaff} replying={quote && { name: quote.userId === me ? 'Bạn' : authors[quote.userId]?.name ?? 'bạn', body: quote.body }} onCancelReply={() => setQuote(null)} />
        </section>
      ) : view === 'group' ? (
        <section className="ch-main" aria-label="Nhóm Tổng">
          <div className="ch-top"><h1>Nhóm Tổng</h1></div>
          <MessageList messages={[...group, ...box.waiting('group', group)]} authors={authors} meId={me} onDelete={removeGroup} onReply={setQuote} onRetry={box.retry} onDiscard={box.drop} />
          <Composer placeholder="Nhắn cho cả nhóm…" onSend={sendGroup} replying={quote && { name: quote.userId === me ? 'Bạn' : authors[quote.userId]?.name ?? 'bạn', body: quote.body }} onCancelReply={() => setQuote(null)} />
        </section>
      ) : (
        <section className="ch-main" aria-label="Tất cả tin nhắn gửi admin">
          <div className="ch-top ch-filters">
            <h1>Tất cả tin nhắn gửi admin</h1>
            {FILTERS.map((f) => (
              <button key={f.v} type="button" className="ch-filter" aria-pressed={filter === f.v} onClick={() => setFilter(f.v)}>{f.t}<span>{count(f.v)}</span></button>
            ))}
            <Button variant="outline" size="sm" onClick={onBoard}>Xem bảng góp ý</Button>
          </div>
          <div className="ch-inbox">
            {!shown.length && <p className="ch-empty">Chưa có tin nào ở đây</p>}
            {shown.map(({ m, replies }) => {
              const a = authors[m.userId];
              return (
                <div key={m.id} className="ch-item">
                  <div className="ch-item-row">
                    <ChatAvatar id={m.userId} a={a} />
                    <div className="ch-col">
                      <div className="ch-head"><ChatName a={a} />{m.tag && <Badge variant={TAG_INFO[m.tag].variant}>{TAG_INFO[m.tag].label}</Badge>}</div>
                      <div className="ch-msg">{m.images?.length ? <Pictures ids={m.images} onOpen={openZoom} /> : null}{m.body && <div className="ch-bubble">{m.body}</div>}</div>
                      <div className="ch-acts">
                        <span className="ch-foot">{clock(m.at)}</span>
                        {(Object.keys(TAG_INFO) as Tag[]).map((t) => (
                          <button key={t} type="button" className={'ch-tagbtn ' + TAG_INFO[t].variant} aria-pressed={m.tag === t} onClick={() => tag(m, t)}>{TAG_INFO[t].label}</button>
                        ))}
                        <Button variant="ghost" size="xs" aria-expanded={open === m.id} onClick={() => setOpen(open === m.id ? null : m.id)}>Trả lời</Button>
                        {(m.tag === 'idea' || m.tag === 'bug') && <button type="button" className="ch-link" onClick={onBoard}>Đã lên bảng góp ý</button>}
                      </div>
                    </div>
                  </div>
                  {replies.map((r) => (
                    <div key={r.id} className="ch-reply"><div className="ch-bubble">{r.body}</div><div className="ch-foot">Đã gửi cho {a?.name ?? 'học viên'} · {clock(r.at)}</div></div>
                  ))}
                  <div className="co-fold" data-open={open === m.id ? '' : undefined} aria-hidden={open !== m.id}>
                    <div style={{ minHeight: 0, overflow: 'hidden' }}>
                      {open === m.id && <ReplyForm name={a?.name ?? 'học viên'} onSend={(t) => reply(m, t)} />}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
      {zoom}
    </div>
  );
}

function ReplyForm({ name, onSend }: { name: string; onSend: (t: string) => Promise<boolean> }) {
  const [v, setV] = useState('');
  return (
    <form className="ch-replyform" onSubmit={async (e) => { e.preventDefault(); const t = v.trim(); if (t && (await onSend(t))) setV(''); }}>
      <Input type="text" aria-label="Trả lời" placeholder={`Trả lời ${name}…`} value={v} maxLength={1000} onChange={(e) => setV(e.target.value)} autoFocus />
      <Button type="submit">Gửi</Button>
    </form>
  );
}
