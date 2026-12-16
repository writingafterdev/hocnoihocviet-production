'use client';

import { useCallback, useEffect, useState } from 'react';

interface Row { model: string; kind: string; n: number; ok: number; avgMs: number; maxMs: number; usd: number; avgIn: number; avgOut: number; last: number }

interface Recent { at: number; kind: string; label: string; ref: string; model: string; ms: number; ok: number; status: string; usd: number; output: number }
const sec = (ms: number) => (ms / 1000).toFixed(1) + ' giây';
/** 1 USD = 28.500 VND (the middle of 28–29 nghìn). */
const VND_RATE = 28_500;
const vnd = (x: number) => { const v = x * VND_RATE; return (v < 10 ? v.toFixed(1).replace('.', ',') : Math.round(v).toLocaleString('vi-VN')) + ' ₫'; };
const usd = (x: number) => '$' + (x >= 1 ? x.toFixed(2) : x.toFixed(4)) + ' · ' + vnd(x);
const th: React.CSSProperties = { textAlign: 'left', padding: '10px 12px', fontSize: 13, fontWeight: 600, color: '#525252', whiteSpace: 'nowrap' };
const td: React.CSSProperties = { padding: '12px', fontSize: 14, whiteSpace: 'nowrap' };

/** Admin "So sánh model": every OpenRouter call (Muse…) by model and kind of work: answered, time, cost, tokens. */
export function AiCompare() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [recent, setRecent] = useState<Recent[]>([]);
  const [loading, setLoading] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/admin/ai-trials', { credentials: 'same-origin', cache: 'no-store' });
      const d = r.ok ? await r.json() : null;
      setRows(d?.rows || []); setRecent(d?.recent || []);
    } catch { setRows((x) => x || []); }
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);
  if (!rows) return null;
  return (
    <div className="adm-card" style={{ overflow: 'hidden' }} id="so-sanh-model">
      <div style={{ padding: '20px 24px 16px', display: 'flex', alignItems: 'flex-start', gap: 12 }}>
        <div style={{ flexGrow: 1, minWidth: 0 }}>
        <h2 className="adm-h2">So sánh model</h2>
        <p className="adm-sub" style={{ margin: '6px 0 0', lineHeight: 1.5 }}>Mỗi lượt gọi OpenRouter (Muse…) tính theo model và loại việc: bao nhiêu lượt trả lời được, thời gian, tiền (đô la và đồng, 1$ = 28.500 ₫), token.</p>
        </div>
        <button type="button" className="adm-btn icon sm" aria-label="Tải lại" disabled={loading} onClick={load}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={loading ? { opacity: 0.5 } : undefined}><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" /><path d="M8 16H3v5" /></svg>
        </button>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 900 }}>
          <thead><tr style={{ background: '#F5F5F5' }}>
            <th style={{ ...th, paddingLeft: 24 }}>Model</th><th style={th}>Việc</th><th style={th}>Lượt</th><th style={th}>Trả lời được</th><th style={th}>TB</th><th style={th}>Lâu nhất</th><th style={th}>Tiền / lượt</th><th style={th}>Tổng tiền</th><th style={{ ...th, paddingRight: 24 }}>Token vào / ra</th>
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.model + r.kind} style={{ borderTop: '1px solid #F0F0F0' }}>
                <td style={{ ...td, paddingLeft: 24, fontWeight: 600 }}>{r.model.replace(/^[^/]+\//, '')}</td>
                <td style={td}>{r.kind}</td>
                <td style={td} className="adm-num">{r.n}</td>
                <td style={td} className="adm-num">{Math.round((100 * r.ok) / r.n)}%</td>
                <td style={td} className="adm-num">{sec(r.avgMs)}</td>
                <td style={td} className="adm-num">{sec(r.maxMs)}</td>
                <td style={td} className="adm-num">{usd(r.usd / r.n)}</td>
                <td style={td} className="adm-num">{usd(r.usd)}</td>
                <td style={{ ...td, paddingRight: 24 }} className="adm-num">{Math.round(r.avgIn)} / {Math.round(r.avgOut)}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={9} style={{ padding: '28px 24px', fontSize: 14, color: '#737373', borderTop: '1px solid #F0F0F0' }}>Chưa có lượt nào. Dùng một tính năng AI rồi quay lại đây.</td></tr>}
          </tbody>
        </table>
      </div>
      {recent.length > 0 && (
        <div style={{ borderTop: '1px solid #F0F0F0', padding: '16px 24px 20px' }}>
          <h3 style={{ margin: '0 0 8px', fontSize: 15, fontWeight: 600 }}>Các lượt gần nhất</h3>
          <p className="adm-sub" style={{ margin: '0 0 10px' }}>Phần nào của bài chấm do model nào viết: cùng mã chấm là cùng một bài.</p>
          <div style={{ overflowX: 'auto' }}>
            {recent.map((x, i) => (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: '84px 150px 90px 70px 130px 1fr', gap: 10, padding: '6px 0', fontSize: 13, color: x.ok ? '#171717' : '#B33A1A', minWidth: 720 }}>
                <span>{new Date(x.at).toLocaleTimeString('vi-VN')}</span>
                <span style={{ fontWeight: 600 }}>{x.model.replace(/^[^/]+\//, '')}</span>
                <span>{x.label || x.kind}</span>
                <span className="adm-num">{sec(x.ms)}</span>
                <span className="adm-num">{usd(x.usd)}</span>
                <span>{x.ok ? '' : x.status === 'empty' ? 'trả rỗng' : 'lỗi ' + x.status}{x.ref ? ' · ' + x.ref.slice(0, 6) : ''}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
