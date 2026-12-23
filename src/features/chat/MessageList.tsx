'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react'; 
import { CornerUpLeft, Tag as TagIcon, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Pictures, useZoom } from './Rich';
import { ChatAvatar, ChatName, clock, TAG_INFO, type Authors, type Msg, type Tag } from './shared';
import { ProfileCard } from './ProfileCard';
import { FeedbackQuote } from './FeedbackQuote';

/** `onTag` (the admin, in a student's private chat): marks a student's message as a suggestion, a bug or a thank-you; the first two become cards on the board (`onBoard` opens it). */
/** Messages in groups: the name above the first of someone's run, the picture beside the last, the time under it. Mine on the right in blue. Sticks to the bottom as new ones come. */
export function MessageList({ messages, authors, meId, onDelete, ownOnly, onReply, onRetry, onDiscard, onTag, onBoard, loading, empty }: { messages: Msg[]; authors: Authors; meId: string; onDelete?: (id: string) => void; ownOnly?: boolean; onReply?: (m: Msg) => void; onRetry?: (id: string) => void; onDiscard?: (id: string) => void; onTag?: (m: Msg, t: Tag | null) => void; onBoard?: () => void; loading?: boolean; empty?: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [zoom, openZoom] = useZoom();
  const stick = useRef(true);
  // Whose profile is open (their picture or name was pressed).
  const [profile, setProfile] = useState<string | null>(null);
  // The message whose ✕ was pressed: deleting asks once more, right under it, before anything goes.
  const [asking, setAsking] = useState<string | null>(null);
  // The message whose tags are open.
  const [tagging, setTagging] = useState<string | null>(null);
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
      {profile && <ProfileCard id={profile} onClose={() => setProfile(null)} />}
      {loading && !messages.length && <Skeleton />}
      {!messages.length && empty}
      {runs.map((run) => {
        const mine = run[0].userId === meId, a = authors[run[0].userId];
        return (
          <div key={run[0].id} className="ch-run">
            {run.map((m, i) => {
              const first = i === 0, last = i === run.length - 1;
              return (
                <div key={m.id} className={'ch-row' + (mine ? ' mine' : '') + (first ? ' first' : '') + (m.pending ? ' ' + m.pending : '')}>
                  {!mine && (last ? <button type="button" className="ch-who" aria-label={`Xem trang của ${a?.name ?? 'bạn này'}`} onClick={() => setProfile(m.userId)}><ChatAvatar id={m.userId} a={a} live /></button> : <ChatAvatar id={m.userId} a={a} hide />)}
                  <div className="ch-col">
                    {first && !mine && <div className="ch-head"><button type="button" className="ch-who ch-who-name" onClick={() => setProfile(m.userId)}><ChatName a={a} /></button></div>}
                    {m.feedback && <FeedbackQuote f={m.feedback} title={m.threadId === meId ? 'Góp ý của bạn' : `Góp ý của ${(m.threadId && authors[m.threadId]?.name) || 'học viên'}`} />}
                    {m.replyTo && (
                      <div className="ch-quote" aria-label="Trả lời tin nhắn">
                        <b>{m.reply ? (m.reply.userId === meId ? 'Bạn' : authors[m.reply.userId]?.name ?? 'Học viên') : ''}</b>
                        <span>{m.reply ? m.reply.body : 'Tin nhắn đã bị xoá'}</span>
                      </div>
                    )}
                    <div className="ch-bubble-wrap">
                      <div className="ch-msg">
                        {m.images?.length ? <Pictures ids={m.images} onOpen={openZoom} /> : null}
                        {m.body && <div className="ch-bubble">{m.body}</div>}
                      </div>
                      {onTag && !mine && m.tag && <Badge variant={TAG_INFO[m.tag].variant}>{TAG_INFO[m.tag].label}</Badge>}
                      {onTag && !m.pending && m.userId === m.threadId && <Button type="button" variant="ghost" size="icon-xs" className="ch-act" aria-label="Gắn thẻ tin này" title="Gắn thẻ" aria-expanded={tagging === m.id} onClick={() => setTagging(tagging === m.id ? null : m.id)}><TagIcon /></Button>}
                      {onReply && !m.pending && <Button type="button" variant="ghost" size="icon-xs" className="ch-act" aria-label="Trả lời tin nhắn này" title="Trả lời" onClick={() => onReply(m)}><CornerUpLeft /></Button>}
                      {onDelete && !m.pending && asking !== m.id && (!ownOnly || m.userId === meId) && <Button type="button" variant="ghost" size="icon-xs" className="ch-act" aria-label="Xoá tin nhắn" title="Xoá tin nhắn" onClick={() => setAsking(m.id)}><X /></Button>}
                    </div>
                    {onTag && m.userId === m.threadId && (
                      <div className="co-fold" data-open={tagging === m.id ? '' : undefined} aria-hidden={tagging !== m.id} inert={tagging !== m.id}>
                        <div style={{ minHeight: 0, overflow: 'hidden' }}>
                          <div className="ch-tags">
                            {(Object.keys(TAG_INFO) as Tag[]).map((t) => <button key={t} type="button" className="ch-filter" aria-pressed={m.tag === t} onClick={() => onTag(m, m.tag === t ? null : t)}>{TAG_INFO[t].label}</button>)}
                            {(m.tag === 'idea' || m.tag === 'bug') && <button type="button" className="ch-link" onClick={onBoard}>Xem bảng góp ý</button>}
                          </div>
                        </div>
                      </div>
                    )}
                    {asking === m.id && onDelete && (
                      <div className="ch-foot ch-fail" role="alert">
                        <span>{m.userId === meId ? 'Xoá tin này?' : `Xoá tin của ${a?.name ?? 'bạn này'}?`} Không khôi phục được.</span>
                        <button type="button" onClick={() => { setAsking(null); onDelete(m.id); }}>Xoá</button>
                        <button type="button" onClick={() => setAsking(null)}>Giữ lại</button>
                      </div>
                    )}
                    {m.pending === 'failed' ? (
                      <div className="ch-foot ch-fail" role="alert">
                        <span>{m.error}</span>
                        <button type="button" onClick={() => onRetry?.(m.id)}>Gửi lại</button>
                        <button type="button" onClick={() => onDiscard?.(m.id)}>Bỏ</button>
                      </div>
                    ) : m.pending ? <div className="ch-foot ch-sending">Đang gửi<i aria-hidden="true" /></div>
                      : last && <div className="ch-foot">{clock(m.at)}</div>}
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}
      {zoom}
    </div>
  );
}

/** Grey bubbles while the first messages come, so the page does not look empty. */
function Skeleton() {
  const rows: [boolean, number][] = [[false, 58], [false, 36], [true, 44], [false, 70], [true, 30]];
  return (
    <div className="ch-skel" aria-hidden="true">
      {rows.map(([mine, w], i) => <div key={i} className={'ch-skel-row' + (mine ? ' mine' : '')}>{!mine && <span className="ch-skel-av" />}<span className="ch-skel-b" style={{ width: w + '%', maxWidth: 360 }} /></div>)}
    </div>
  );
}
