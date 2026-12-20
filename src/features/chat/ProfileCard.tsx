'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { ChatAvatar, ChatName, type Author } from './shared';

type Profile = Author & { cover: boolean; since: number | null };

/** Someone else's profile, opened from their picture or name in the chat: picture, cover, name, @username, badges and when they joined. Nothing else of theirs is shown. */
export function ProfileCard({ id, onClose }: { id: string; onClose: () => void }) {
  const [p, setP] = useState<Profile | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    fetch(`/api/chat/profile/${id}`, { credentials: 'same-origin' })
      .then((r) => (r.ok ? (r.json() as Promise<Profile>) : Promise.reject()))
      .then((x) => { if (live) setP(x); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [id]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); document.body.style.overflow = prev; };
  }, [onClose]);
  const since = p?.since ? new Date(p.since) : null;
  return (
    <div className="ch-pf-back" role="dialog" aria-modal="true" aria-label="Trang cá nhân" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ch-pf">
        <button type="button" className="ch-pf-x" onClick={onClose} aria-label="Đóng"><X size={18} /></button>
        <div className="ch-pf-cover" style={p?.cover ? { backgroundImage: `url(/api/chat/cover/${id})` } : undefined} />
        <div className="ch-pf-in">
          <div className="ch-pf-av"><ChatAvatar id={id} a={p ?? undefined} px={88} live /></div>
          {failed ? <p className="ch-pf-none">Chưa mở được trang này. Thử lại nhé.</p> : !p ? <p className="ch-pf-none">Đang mở…</p> : (
            <>
              <h2 className="ch-pf-name"><ChatName a={p} /></h2>
              {p.username && <p className="ch-pf-handle">@{p.username}</p>}
              {since && <p className="ch-pf-since">Tham gia từ tháng {since.getMonth() + 1}/{since.getFullYear()}</p>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
