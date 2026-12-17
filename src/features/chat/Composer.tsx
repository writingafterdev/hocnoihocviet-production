'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUp, CornerUpLeft, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

const MAX_PICS = 4;
const MAX_LEN = 1000;
const MAX_DATA = 440_000;

/** Shrinks a picture in the browser to a JPEG that fits what the server accepts (long side 1280, then smaller until it fits). */
async function shrink(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  for (const [side, q] of [[1280, 0.82], [1280, 0.7], [1000, 0.7], [800, 0.65], [640, 0.6]] as const) {
    const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
    const g = c.getContext('2d'); if (!g) break;
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/jpeg', q);
    if (url.length - 23 <= MAX_DATA) return url;
  }
  throw new Error('too big');
}

interface Pic { key: string; preview: string; id?: string; failed?: boolean; pct?: number }

/**
 * The box at the bottom: a card with room to grow, pictures (button, paste or drop) shown as little tiles,
 * Enter sends and Shift+Enter starts a new line.
 */
export function Composer({ placeholder, onSend, disabled, replying, onCancelReply }: { placeholder: string; onSend: (text: string, images: string[]) => Promise<boolean> | void; disabled?: boolean; replying?: { name: string; body: string } | null; onCancelReply?: () => void }) {
  const area = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  const [text, setText] = useState('');
  const [pics, setPics] = useState<Pic[]>([]);
  const [note, setNote] = useState('');
  const [drag, setDrag] = useState(false);

  useEffect(() => { if (replying) area.current?.focus(); }, [replying]);
  // The box grows with the text, up to about six lines.
  useEffect(() => { const el = area.current; if (!el) return; el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 144) + 'px'; }, [text]);

  const add = useCallback(async (files: File[]) => {
    setNote('');
    const room = MAX_PICS - pics.length;
    const take = files.filter((f) => /^image\//.test(f.type)).slice(0, Math.max(0, room));
    if (files.length && !take.length) { setNote(room <= 0 ? `Tối đa ${MAX_PICS} ảnh một tin nha` : 'Chỉ gửi được ảnh thôi nha'); return; }
    for (const f of take) {
      const key = crypto.randomUUID(), preview = URL.createObjectURL(f);
      setPics((p) => [...p, { key, preview, pct: 8 }]);
      const at = (pct: number) => setPics((p) => p.map((x) => (x.key === key ? { ...x, pct } : x)));
      try {
        const dataUrl = await shrink(f);
        at(55);
        const r = await fetch('/api/chat/image', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dataUrl }) });
        at(90);
        if (!r.ok) throw new Error(String(r.status));
        const { id } = await r.json();
        setPics((p) => p.map((x) => (x.key === key ? { ...x, id } : x)));
      } catch (e) {
        setPics((p) => p.map((x) => (x.key === key ? { ...x, failed: true } : x)));
        setNote(String((e as Error).message) === '429' ? 'Bạn gửi nhiều ảnh quá, chờ một chút nha' : 'Chưa tải được ảnh này, thử ảnh khác nha');
      }
    }
  }, [pics.length]);

  const ready = pics.every((p) => p.id || p.failed);
  const sendable = !disabled && ready && (text.trim().length > 0 || pics.some((p) => p.id));
  const submit = async () => {
    const body = text.trim();
    const images = pics.filter((p) => p.id).map((p) => p.id as string);
    if (!sendable || busy.current || (!body && !images.length)) return;
    busy.current = true;
    // A box that answers at once (the chat) is emptied now, like a messaging app; one that waits for the server (replies) is emptied when it says yes.
    const done = onSend(body, images);
    const clear = () => { setText(''); pics.forEach((p) => URL.revokeObjectURL(p.preview)); setPics([]); setNote(''); };
    if (done === undefined) clear(); else if (await done) clear();
    busy.current = false;
    area.current?.focus();
  };

  return (
    <div className="ch-compose">
      {replying && (
        <div className="ch-replying" role="status">
          <CornerUpLeft className="ch-replying-i" aria-hidden="true" />
          <span><b>{replying.name}</b> {replying.body.length > 80 ? replying.body.slice(0, 80) + '…' : replying.body}</span>
          <Button type="button" variant="ghost" size="icon-xs" aria-label="Bỏ trả lời" onClick={onCancelReply}><X /></Button>
        </div>
      )}
      {note && <p className="ch-note" role="status">{note}</p>}
      <div className={'ch-box' + (drag ? ' drag' : '')}
        onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDrag(true); } }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); add([...e.dataTransfer.files]); }}>
        {pics.length > 0 && (
          <div className="ch-tiles">
            {pics.map((p) => (
              <div key={p.key} className={'ch-tile' + (p.failed ? ' bad' : '')}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.preview} alt="" />
                {!p.id && !p.failed && <span className="ch-prog" style={{ ['--p' as string]: (p.pct ?? 8) + '%' }} role="progressbar" aria-label="Đang tải ảnh" aria-valuenow={p.pct ?? 8}><b>{p.pct ?? 8}%</b></span>}
                <button type="button" className="ch-tile-x" aria-label="Bỏ ảnh này" onClick={() => { URL.revokeObjectURL(p.preview); setPics((l) => l.filter((x) => x.key !== p.key)); }}><X /></button>
              </div>
            ))}
          </div>
        )}
        <textarea ref={area} rows={1} value={text} maxLength={MAX_LEN} disabled={disabled} aria-label="Tin nhắn" placeholder={placeholder} autoComplete="off"
          onChange={(e) => setText(e.target.value)}
          onPaste={(e) => { const f = [...e.clipboardData.files].filter((x) => x.type.startsWith('image/')); if (f.length) { e.preventDefault(); add(f); } }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); }
          }} />
        <div className="ch-bar">
          <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => { add([...(e.target.files ?? [])]); e.target.value = ''; }} />
          <button type="button" className="ch-plus" aria-label="Thêm ảnh" title="Thêm ảnh" disabled={disabled || pics.length >= MAX_PICS} onClick={() => file.current?.click()}><Plus /></button>
          <span className="ch-bar-hint">{text.length > 800 ? `${text.length}/${MAX_LEN}` : ''}</span>
          <button type="button" className="ch-go" aria-label="Gửi" disabled={!sendable} onClick={submit}><ArrowUp /></button>
        </div>
      </div>
    </div>
  );
}
