'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { fmt, Panel, Tiles } from './AdminKit';

type Item = { email: string; addedAt: number; joined: string | null };
type Data = { total: number; joined: number; match: number; offset: number; pageSize: number; items: Item[] };
const VN = 7 * 3600_000;
const dm = (ms: number) => { const d = new Date(ms + VN); return d.getUTCDate() + '/' + (d.getUTCMonth() + 1); };

/** The admin's "Người mua cũ" tab: the people who bought the macro document. Their emails get the bigger AI pool (see BUYER_POOL_LIMIT). */
export function AdminBuyers() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState(false);
  const [q, setQ] = useState('');
  const [offset, setOffset] = useState(0);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const file = useRef<HTMLInputElement>(null);

  const load = useCallback(async (query: string, off: number) => {
    try {
      const r = await fetch('/api/admin/buyers?' + new URLSearchParams({ q: query, offset: String(off) }), { credentials: 'same-origin' });
      if (!r.ok) return setError(true);
      setData(await r.json()); setError(false);
    } catch { setError(true); }
  }, []);
  useEffect(() => { const t = setTimeout(() => load(q, offset), q ? 250 : 0); return () => clearTimeout(t); }, [q, offset, load]);

  const send = async (method: 'POST' | 'DELETE', body: object) => {
    setBusy(true); setMsg('');
    try {
      const r = await fetch('/api/admin/buyers', { method, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!r.ok) { setMsg(r.status === 400 ? 'Chưa thấy email nào đúng, bạn kiểm tra lại nha.' : 'Chưa lưu được. Bạn thử lại nhé.'); return; }
      const d = await r.json();
      if (method === 'POST') { setText(''); setMsg('Đã thêm ' + fmt(d.added) + ' email' + (d.skipped ? ', bỏ qua ' + fmt(d.skipped) + ' dòng không phải email' : '') + '.'); }
      setQ(''); setOffset(0); setData(d);
    } finally { setBusy(false); }
  };
  const readFile = async (f: File | undefined) => { if (f) setText(await f.text()); if (file.current) file.current.value = ''; };

  if (error) return <p role="alert" style={{ fontSize: 14, color: '#B33A1A' }}>Chưa tải được danh sách. Bạn tải lại trang giúp mình nhé.</p>;
  if (!data) return <p style={{ fontSize: 14, color: '#737373' }}>Đang tải…</p>;
  const last = Math.max(1, Math.ceil(data.match / data.pageSize)), cur = Math.floor(offset / data.pageSize) + 1;
  return (
    <>
      <div className="adm-row3">
        <Panel label="Danh sách" value={fmt(data.total)}>
          <Tiles items={[{ label: 'Đã đăng nhập', value: fmt(data.joined), color: '#2D881A' }, { label: 'Chưa đăng nhập', value: fmt(data.total - data.joined), color: '#A3A3A3' }]} />
        </Panel>
      </div>
      <Panel label="Thêm người mua">
        <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) send('POST', { emails: text }); }} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <label style={{ flex: '1 1 320px', display: 'block' }}>
            <span className="adm-sr">Email</span>
            <textarea className="adm-field" placeholder="email@gmail.com, có thể dán nhiều email hoặc cả file CSV" value={text} onChange={(e) => setText(e.target.value)} rows={text.length > 60 ? 4 : 1} style={{ width: '100%', resize: 'vertical' }} />
          </label>
          <button type="submit" className="adm-btn" disabled={busy || !text.trim()}>Thêm</button>
          <button type="button" className="adm-btn" disabled={busy} onClick={() => file.current?.click()}>Nạp từ file CSV</button>
          <input ref={file} type="file" accept=".csv,.txt,text/csv,text/plain" hidden onChange={(e) => readFile(e.target.files?.[0])} />
        </form>
        {msg && <p role="status" className="adm-sub" style={{ marginTop: 8 }}>{msg}</p>}
      </Panel>
      <Panel label="Danh sách">
        <label style={{ display: 'block', margin: '4px 0 10px' }}>
          <span className="adm-sr">Tìm theo email</span>
          <input className="adm-field" type="search" placeholder="Tìm theo email" value={q} onChange={(e) => { setOffset(0); setQ(e.target.value); }} style={{ width: 320, maxWidth: '100%' }} />
        </label>
        {data.items.length ? (
          <ul className="ak-list">
            {data.items.map((i) => (
              <li key={i.email}>
                <span style={{ overflowWrap: 'anywhere' }}>{i.email}<div className="adm-sub">{i.joined ? 'Đã đăng nhập' : 'Chưa đăng nhập'} · thêm {dm(i.addedAt)}</div></span>
                <button type="button" className="adm-btn sm" disabled={busy} onClick={() => send('DELETE', { email: i.email })}>Bỏ khỏi danh sách</button>
              </li>
            ))}
          </ul>
        ) : <p className="adm-sub">{data.total ? 'Không có email nào khớp.' : 'Chưa có ai trong danh sách.'}</p>}
        {data.match > data.pageSize && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10, marginTop: 12 }}>
            <button type="button" className="adm-btn sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - data.pageSize))}>Trang trước</button>
            <span className="adm-num">{cur} / {last}</span>
            <button type="button" className="adm-btn sm" disabled={cur >= last} onClick={() => setOffset(offset + data.pageSize)}>Trang sau</button>
          </div>
        )}
      </Panel>
    </>
  );
}
