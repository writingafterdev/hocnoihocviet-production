'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Msg } from './shared';

/** The admin's answer to the feedback a buyer left. It lands in their private chat with the admin, like a message written in Trò chiện, with their feedback above it. */
export function ReplyForm({ to, name, onSent }: { to: string; name: string; onSent: (m: Msg) => void }) {
  const [v, setV] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const send = async () => {
    const body = v.trim();
    if (!body || busy) return;
    setBusy(true); setError('');
    try {
      const r = await fetch('/api/chat/send', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ channel: 'dm', to, body, aboutFeedback: true }) });
      if (!r.ok) throw new Error(String(r.status));
      setV(''); onSent((await r.json()).message);
    } catch { setError('Chưa gửi được, bạn bấm Gửi lại nha'); }
    setBusy(false);
  };
  return (
    <form style={{ padding: '10px 2px 4px' }} onSubmit={(e) => { e.preventDefault(); send(); }}>
      <div style={{ display: 'flex', gap: 8 }}>
        <Input type="text" aria-label={`Trả lời ${name}`} placeholder={`Trả lời ${name}…`} value={v} maxLength={1000} onChange={(e) => setV(e.target.value)} autoFocus />
        <Button type="submit" disabled={busy || !v.trim()}>{busy ? 'Đang gửi…' : 'Gửi'}</Button>
      </div>
      {error && <p role="alert" style={{ margin: '6px 0 0', fontSize: 13, color: '#D2401B' }}>{error}</p>}
    </form>
  );
}
