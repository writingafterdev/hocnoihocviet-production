'use client';

import { useEffect, useState } from 'react';
import { ModelLogo, MODEL_NAME, type ModelId } from './ModelLogos';
import { logoOf, vnd } from './money';
import { KIND_NAME } from './kinds';

interface Person { id: string; email: string; name: string; n: number; ok: number; usd: number; avgMs: number; last: number }
interface PerModel { id: string; model: string; n: number; usd: number }
interface Call { at: number; kind: string; label: string; model: string; ms: number; ok: number; usd: number; output: number }

const sec = (ms: number) => (ms / 1000).toFixed(1) + ' giây';
const ago = (ms: number) => { const m = Math.max(0, Math.round((Date.now() - ms) / 60000)); return m < 1 ? 'vừa xong' : m < 60 ? m + ' phút trước' : m < 1440 ? Math.round(m / 60) + ' giờ trước' : Math.round(m / 1440) + ' ngày trước'; };
const th: React.CSSProperties = { textAlign: 'left', padding: '10px 12px', fontSize: 13, fontWeight: 600, color: '#525252', whiteSpace: 'nowrap' };
/** Calls per model family (all of Vilao's models are one DeepSeek), the busiest first. */
const families = (rows: PerModel[]) => {
  const n = new Map<ModelId, number>();
  rows.forEach((m) => n.set(logoOf(m.model), (n.get(logoOf(m.model)) || 0) + m.n));
  return [...n].sort((a, b) => b[1] - a[1]);
};
const COLS = 'minmax(220px,1.6fr) 70px 110px 100px minmax(160px,1.2fr) 110px';

/** Admin "Theo email": each person's AI calls: how many, which models answered, time and cost. Click a row for their latest calls. `scope="challenge"` lists only people in Thử thách. */
export function AiByEmail({ scope = 'all', days }: { scope?: 'all' | 'challenge'; days?: number }) {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [models, setModels] = useState<PerModel[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [calls, setCalls] = useState<Record<string, Call[]>>({});
  const [q, setQ] = useState('');
  useEffect(() => { fetch('/api/admin/ai-trials?by=email&scope=' + scope + (days ? '&days=' + days : ''), { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((d) => { setPeople(d?.people || []); setModels(d?.models || []); }).catch(() => setPeople([])); }, [scope, days]);
  const toggle = (id: string) => {
    setOpen((o) => (o === id ? null : id));
    if (!calls[id]) fetch('/api/admin/ai-trials?user=' + encodeURIComponent(id), { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((d) => setCalls((c) => ({ ...c, [id]: d?.calls || [] }))).catch(() => {});
  };
  if (!people) return null;
  const shown = people.filter((p) => !q.trim() || (p.name + ' ' + p.email).toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="adm-card" style={{ overflow: 'hidden' }} id={'theo-email-' + scope}>
      <div style={{ padding: '20px 24px 12px', display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <div>
          <h2 className="adm-h2">Chi phí AI theo học viên</h2>
          <p className="adm-sub" style={{ margin: '6px 0 0', lineHeight: 1.5 }}>Người tốn nhiều nhất ở trên cùng. Bấm vào một người để xem các lượt gần nhất.</p>
        </div>
        <input className="adm-field" type="search" placeholder="Tìm theo tên hoặc email" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 240 }} />
      </div>
      <div style={{ overflowX: 'auto' }}>
        <div role="table" aria-label="AI theo email" style={{ minWidth: 860, fontSize: 14 }}>
          <div role="row" style={{ display: 'grid', gridTemplateColumns: COLS, background: '#F5F5F5' }}>
            <span style={{ ...th, paddingLeft: 24 }}>Học viên</span><span style={th}>Lượt</span><span style={th}>Trả lời được</span><span style={th}>Thời gian TB</span><span style={th}>Model</span><span style={{ ...th, paddingRight: 24 }}>Tiền</span>
          </div>
          {shown.map((p) => (
            <div key={p.id} style={{ borderTop: '1px solid #F0F0F0' }}>
              <button type="button" onClick={() => toggle(p.id)} aria-expanded={open === p.id} className="adm-row" style={{ display: 'grid', gridTemplateColumns: COLS, alignItems: 'center', width: '100%', textAlign: 'left', background: 'none', border: 0, padding: 0, font: 'inherit', cursor: 'pointer' }}>
                <span style={{ padding: '12px 12px 12px 24px', minWidth: 0 }}><span style={{ display: 'block', fontWeight: 600, overflowWrap: 'anywhere' }}>{p.name}</span><span className="adm-sub" style={{ overflowWrap: 'anywhere' }}>{p.email} · {ago(p.last)}</span></span>
                <span className="adm-num" style={{ padding: 12 }}>{p.n}</span>
                <span className="adm-num" style={{ padding: 12 }}>{Math.round((100 * p.ok) / p.n)}%</span>
                <span className="adm-num" style={{ padding: 12 }}>{sec(p.avgMs)}</span>
                <span style={{ padding: 12, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {families(models.filter((m) => m.id === p.id)).map(([id, n]) => (
                    <span key={id} title={MODEL_NAME[id]} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 13 }}><ModelLogo id={id} size={16} />{n}</span>
                  ))}
                </span>
                <span className="adm-num" title={'$' + p.usd.toFixed(4)} style={{ padding: '12px 24px 12px 12px' }}>{vnd(p.usd)}</span>
              </button>
              <div className="co-fold" data-open={open === p.id ? '' : undefined}>
                <div style={{ overflow: 'hidden' }}>
                  <div style={{ padding: '4px 24px 14px', background: '#FAFAFA' }}>
                    <a href={'/admin?tab=students&user=' + encodeURIComponent(p.id)} tabIndex={open === p.id ? undefined : -1} style={{ display: 'inline-block', padding: '6px 0 8px', fontSize: 13, fontWeight: 600, color: '#2F62C4', textDecoration: 'none' }}>Xem bài đã nộp</a>
                    {(calls[p.id] || []).map((c, i) => (
                      <div key={i} style={{ display: 'grid', gridTemplateColumns: '130px 140px 160px 80px 130px', gap: 10, padding: '5px 0', fontSize: 13, color: c.ok ? '#171717' : '#B33A1A', minWidth: 700 }}>
                        <span>{new Date(c.at).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
                        <span>{KIND_NAME[c.kind] || c.kind}{c.label ? ' · ' + c.label : ''}</span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><ModelLogo id={logoOf(c.model)} size={15} />{MODEL_NAME[logoOf(c.model)]}</span>
                        <span className="adm-num">{sec(c.ms)}</span>
                        <span className="adm-num">{c.ok ? vnd(c.usd) : 'lỗi'}</span>
                      </div>
                    ))}
                    {calls[p.id] && !calls[p.id].length && <p className="adm-sub" style={{ margin: '8px 0 0' }}>Chưa có lượt nào.</p>}
                    {!calls[p.id] && <p className="adm-sub" style={{ margin: '8px 0 0' }}>Đang tải…</p>}
                  </div>
                </div>
              </div>
            </div>
          ))}
          {!shown.length && <div style={{ padding: '28px 24px', borderTop: '1px solid #F0F0F0', fontSize: 14, color: '#737373' }}>{people.length ? 'Không có ai khớp.' : 'Chưa có lượt AI nào được ghi. Dùng một tính năng AI rồi quay lại đây.'}</div>}
        </div>
      </div>
    </div>
  );
}
