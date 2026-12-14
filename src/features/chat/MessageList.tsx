'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import { CornerUpLeft, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ChatAvatar, ChatName, clock, type Authors, type Msg } from './shared';

/** Messages in groups: the name above the first of someone's run, the picture beside the last, the time under it. Mine on the right in blue. Sticks to the bottom as new ones come. */
export function MessageList({ messages, authors, meId, onDelete, onReply, empty }: { messages: Msg[]; authors: Authors; meId: string; onDelete?: (id: string) => void; onReply?: (m: Msg) => void; empty?: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const on = () => { stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; };
    el.addEventListener('scroll', on, { passive: true });
    return () => el.removeEventListener('scroll', on);
  }, []);
  useLayoutEffect(() => {
    const el = box.current;
    if (el && (stick.current || messages[messages.length - 1]?.userId === meId)) el.scrollTop = el.scrollHeight;
  }, [messages, meId]);

  const runs: Msg[][] = [];
  for (const m of messages) {
    const last = runs[runs.length - 1];
    if (last && last[0].userId === m.userId && m.at - last[last.length - 1].at < 5 * 60_000) last.push(m); else runs.push([m]);
  }

  return (
    <div ref={box} className="ch-list">
      {!messages.length && empty}
      {runs.map((run) => {
        const mine = run[0].userId === meId, a = authors[run[0].userId];
        return (
          <div key={run[0].id} className="ch-run">
            {run.map((m, i) => {
              const first = i === 0, last = i === run.length - 1;
              return (
                <div key={m.id} className={'ch-row' + (mine ? ' mine' : '') + (first ? ' first' : '')}>
                  {!mine && <ChatAvatar id={m.userId} a={a} hide={!last} />}
                  <div className="ch-col">
                    {first && !mine && <div className="ch-head"><ChatName a={a} /></div>}
                    {m.replyTo && (
                      <div className="ch-quote" aria-label="Trả lời tin nhắn">
                        <b>{m.reply ? (m.reply.userId === meId ? 'Bạn' : authors[m.reply.userId]?.name ?? 'Học viên') : ''}</b>
                        <span>{m.reply ? m.reply.body : 'Tin nhắn đã bị xoá'}</span>
                      </div>
                    )}
                    <div className="ch-bubble-wrap">
                      <div className="ch-bubble">{m.body}</div>
                      {onReply && <Button type="button" variant="ghost" size="icon-xs" className="ch-act" aria-label="Trả lời tin nhắn này" title="Trả lời" onClick={() => onReply(m)}><CornerUpLeft /></Button>}
                      {onDelete && <Button type="button" variant="ghost" size="icon-xs" className="ch-act" aria-label="Xoá tin nhắn" title="Xoá tin nhắn" onClick={() => onDelete(m.id)}><X /></Button>}
                    </div>
                    {last && <div className="ch-foot">{clock(m.at)}</div>}
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

/** The box at the bottom: one line, Enter or Gửi sends. */
export function Composer({ placeholder, onSend, disabled, replying, onCancelReply }: { placeholder: string; onSend: (text: string) => Promise<boolean>; disabled?: boolean; replying?: { name: string; body: string } | null; onCancelReply?: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  useEffect(() => { if (replying) ref.current?.focus(); }, [replying]);
  return (
    <>
    {replying && (
      <div className="ch-replying" role="status">
        <CornerUpLeft className="ch-replying-i" aria-hidden="true" />
        <span><b>{replying.name}</b> {replying.body.length > 80 ? replying.body.slice(0, 80) + '…' : replying.body}</span>
        <Button type="button" variant="ghost" size="icon-xs" aria-label="Bỏ trả lời" onClick={onCancelReply}><X /></Button>
      </div>
    )}
    <form className="ch-form" onSubmit={async (e) => {
      e.preventDefault();
      const el = ref.current; const text = el?.value.trim();
      if (!el || !text || busy.current) return;
      busy.current = true;
      if (await onSend(text)) el.value = '';
      busy.current = false;
      el.focus();
    }}>
      <Input ref={ref} type="text" aria-label="Tin nhắn" placeholder={placeholder} maxLength={1000} autoComplete="off" disabled={disabled} />
      <Button type="submit" disabled={disabled}>Gửi</Button>
    </form>
    </>
  );
}
