'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminBuyers } from './AdminBuyers';
import { Segmented } from './AdminKit';
import { StudentWork } from './StudentWork';
import { vnd } from './money';

interface Student { id: string; name: string; email: string; lastActive: number | null; essays: number; aiUsd: number; plan: 'pro' | 'macro' | 'free'; proSource: string | null; proUntil: number | null }
interface Page { total: number; items: Student[] }

const VN = 7 * 3600_000;
const dayOf = (ms: number) => Math.floor((ms + VN) / 86_400_000);
const dm = (ms: number) => { const d = new Date(ms + VN); return d.getUTCDate() + '/' + (d.getUTCMonth() + 1); };
const since = (ms: number | null) => {
  if (!ms) return 'Chưa có';
  const diff = dayOf(Date.now()) - dayOf(ms);
  return diff <= 0 ? 'Hôm nay, ' + new Date(ms + VN).toISOString().slice(11, 16) : diff === 1 ? 'Hôm qua' : diff < 7 ? diff + ' ngày trước' : dm(ms);
};
const PAGE = 10;
const COLS = 'minmax(220px, 2fr) 140px 160px 90px 140px 190px';
const chip = (p: Student['plan']): React.CSSProperties => ({ borderRadius: 6, padding: '2px 8px', fontSize: 12, fontWeight: 700, background: p === 'pro' ? '#2F62C4' : p === 'macro' ? '#DDF2E3' : '#EEF1F6', color: p === 'pro' ? '#fff' : p === 'macro' ? '#276B3E' : '#525C69' });

/** Admin "Học viên": search, filter by plan, each person's last activity, graded essays and AI cost, one click to give or take back 30 days of Pro. A name opens everything that student has written (`user`, also in the address as ?tab=students&user=<id>). Old macro buyers sit below. */
export function AdminStudents({ user, setUser }: { user: string | null; setUser: (id: string | null) => void }) {
  const [sp, setSp] = useState<Page | null>(null);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [offset, setOffset] = useState(0);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const reqId = useRef(0);

  const load = useCallback(async (query: string, f: string, off: number) => {
    const id = ++reqId.current;
    try {
      const r = await fetch('/api/admin/students?' + new URLSearchParams({ q: query, filter: f, offset: String(off), limit: String(PAGE) }), { credentials: 'same-origin' });
      if (r.ok && id === reqId.current) setSp(await r.json());
    } catch { /* keep the previous page */ }
  }, []);
  useEffect(() => { const t = setTimeout(() => load(q, filter, offset), q ? 250 : 0); return () => clearTimeout(t); }, [q, filter, offset, load]);

  const act = async (s: Student, action: 'grant' | 'revoke') => {
    setBusy(s.id); setErr('');
    try {
      const r = await fetch('/api/admin/pro', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: s.id, action }) });
      if (!r.ok) setErr('Chưa lưu được. Thử lại nhé.'); else await load(q, filter, offset);
    } catch { setErr('Chưa lưu được. Thử lại nhé.'); } finally { setBusy(''); }
  };

  const exportCsv = async () => {
    const rows: string[][] = [['Tên', 'Email', 'Gói', 'Hoạt động gần nhất', 'Bài đã chấm']];
    for (let off = 0; off < 1000; off += 50) {
      const r = await fetch('/api/admin/students?' + new URLSearchParams({ q, filter, offset: String(off), limit: '50' }), { credentials: 'same-origin' });
      if (!r.ok) break;
      const page: Page = await r.json();
      page.items.forEach((s) => rows.push([s.name, s.email, s.plan, s.lastActive ? new Date(s.lastActive).toISOString() : '', String(s.essays)]));
      if (off + 50 >= page.total) break;
    }
    const csv = rows.map((r) => r.map((c) => '"' + c.replace(/"/g, '""') + '"').join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'hoc-vien.csv'; a.click(); URL.revokeObjectURL(a.href);
  };

  const th = (t: string, extra?: React.CSSProperties) => <div role="columnheader" className="adm-th" style={{ padding: '12px 16px', color: '#525C69', ...extra }}>{t}</div>;
  const pages = sp ? Math.max(1, Math.ceil(sp.total / PAGE)) : 1;
  if (user) return <StudentWork key={user} user={user} onBack={() => setUser(null)} />;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <label style={{ flex: '1 1 280px', maxWidth: 420, display: 'block' }}>
          <span className="adm-sr">Tìm học viên</span>
          <input className="adm-field" type="search" placeholder="Tìm theo tên hoặc email" value={q} onChange={(e) => { setQ(e.target.value); setOffset(0); }} style={{ width: '100%' }} />
        </label>
        <Segmented<string> label="Lọc theo gói" value={filter} onChange={(v) => { setFilter(v); setOffset(0); }} options={[{ v: 'all', t: 'Tất cả' }, { v: 'pro', t: 'Pro' }, { v: 'macro', t: 'MACRO' }, { v: 'free', t: 'Miễn phí' }]} />
        <span style={{ flex: 1 }} />
        <button type="button" className="adm-btn" onClick={exportCsv}>Tải danh sách (CSV)</button>
      </div>
      {err && <p role="alert" className="adm-sub" style={{ color: '#D2401B', margin: 0 }}>{err}</p>}

      <div className="adm-card" style={{ overflow: 'hidden', borderRadius: 14 }}>
        <div style={{ overflowX: 'auto' }}>
          <div role="table" aria-label="Danh sách học viên" style={{ minWidth: 940, fontSize: 14 }}>
            <div role="row" style={{ display: 'grid', gridTemplateColumns: COLS, alignItems: 'center', background: '#F7F9FD' }}>
              {th('Học viên', { paddingLeft: 24 })}{th('Gói')}{th('Hoạt động gần nhất')}{th('Bài chấm', { textAlign: 'right' })}{th('Chi AI tháng này', { textAlign: 'right' })}{th('Pro', { textAlign: 'right', paddingRight: 24 })}
            </div>
            {sp && sp.items.map((s) => (
              <div key={s.id} role="row" className="adm-row" style={{ display: 'grid', gridTemplateColumns: COLS, alignItems: 'center', borderTop: '1px solid #EEF1F6' }}>
                <div role="rowheader" style={{ padding: '14px 16px 14px 24px', minWidth: 0 }}>
                  <button type="button" title="Xem bài đã nộp" onClick={() => setUser(s.id)} style={{ all: 'unset', cursor: 'pointer', fontWeight: 600, overflowWrap: 'anywhere', color: '#2F62C4' }}>{s.name}</button><div className="adm-sub">{s.email}</div>
                </div>
                <div role="cell" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 3, alignItems: 'flex-start' }}>
                  <span style={chip(s.plan)}>{s.plan === 'pro' ? 'PRO' : s.plan === 'macro' ? 'MACRO' : 'Miễn phí'}</span>
                  {s.plan === 'pro' && <span className="adm-sub">{s.proSource === 'paid' ? 'đã trả' : s.proUntil ? 'tặng đến ' + dm(s.proUntil) : 'dùng thử'}</span>}
                </div>
                <div role="cell" style={{ padding: '14px 16px', color: '#2B3440' }}>{since(s.lastActive)}</div>
                <div role="cell" className="adm-num" style={{ padding: '14px 16px', textAlign: 'right' }}>{s.essays}</div>
                <div role="cell" className="adm-num" title={'$' + s.aiUsd.toFixed(4)} style={{ padding: '14px 16px', textAlign: 'right' }}>{s.aiUsd > 0 ? vnd(s.aiUsd) : '—'}</div>
                <div role="cell" style={{ padding: '14px 24px 14px 16px', display: 'flex', justifyContent: 'flex-end' }}>
                  {s.proSource === 'paid' ? null : s.proSource ? (
                    <button type="button" className="adm-btn sm" disabled={busy === s.id} onClick={() => act(s, 'revoke')}>Thu hồi</button>
                  ) : (
                    <button type="button" className="adm-btn sm" disabled={busy === s.id} onClick={() => act(s, 'grant')}>Tặng Pro 30 ngày</button>
                  )}
                </div>
              </div>
            ))}
            {sp && !sp.items.length && <div style={{ padding: '28px 24px', borderTop: '1px solid #EEF1F6', color: '#737373' }}>Không có học viên nào khớp.</div>}
            {!sp && <div style={{ padding: '28px 24px', borderTop: '1px solid #EEF1F6', color: '#737373' }}>Đang tải…</div>}
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '14px 24px', borderTop: '1px solid #EEF1F6', fontSize: 13, color: '#525C69' }}>
          <span>{sp && sp.total ? <>Hiện <span className="adm-num">{offset + 1}–{offset + sp.items.length}</span> trên <span className="adm-num">{sp.total}</span> học viên</> : 'Không có học viên'}</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button type="button" className="adm-btn sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>Trang trước</button>
            <span className="adm-num">{Math.floor(offset / PAGE) + 1} / {pages}</span>
            <button type="button" className="adm-btn sm" disabled={!sp || offset + PAGE >= sp.total} onClick={() => setOffset(offset + PAGE)}>Trang sau</button>
          </span>
        </div>
      </div>

      <h2 style={{ margin: '8px 0 -8px', fontSize: 22, fontWeight: 700, letterSpacing: '-.02em' }}>Người mua tài liệu MACRO</h2>
      <AdminBuyers />
    </div>
  );
}
