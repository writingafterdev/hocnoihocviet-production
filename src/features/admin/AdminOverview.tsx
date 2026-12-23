'use client';

import { VND_PER_USD } from '@/lib/ai/config';
import { useEffect, useState } from 'react';
import { fmt, Segmented } from './AdminKit';
import { vnd } from './money';

const ERROR_NAME: Record<string, string> = { upstream: 'Nhà cung cấp AI báo lỗi', timeout: 'AI trả lời quá lâu', bad_output: 'AI trả về kết quả lỗi', refused: 'AI từ chối nội dung', not_configured: 'AI chưa được cài khoá' };

export interface OverviewData {
  students: { total: number; newThisWeek: number; active7d: number };
  today: { essays: number; essayAtLimit: number; uses: number; activeStudents: number };
  series: ({ day: string; total: number } & Record<string, number | string>)[];
  errors: { total24h: number; byCode: Record<string, number>; recent: { code: string; route: string | null; n: number; last: number; detail: string | null }[] };
}
interface Money { users: { pro: number; orders: number; revenue: number }; ai: { usd: number } }

const dm = (day: string) => { const [, m, d] = day.split('-'); return Number(d) + '/' + Number(m); };
const card: React.CSSProperties = { borderRadius: 14, boxShadow: '0 0 0 1px #E3E8F0', background: '#fff', padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 18, minWidth: 0 };

/** Admin "Tổng quan": what needs a look, the four numbers that matter, the daily AI use, and the to-do list. */
export function AdminOverview({ ov, days, setDays, go }: { ov: OverviewData; days: number; setDays: (d: number) => void; go: (tab: 'students' | 'ai') => void }) {
  const [m, setM] = useState<Money | null>(null);
  useEffect(() => { fetch('/api/admin/summary?days=30', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then(setM).catch(() => {}); }, []);
  const codes = Object.entries(ov.errors.byCode).sort((a, b) => b[1] - a[1]);
  const top = ov.errors.recent[0];
  const share = m && m.users.revenue > 0 ? (m.ai.usd * VND_PER_USD * 100) / m.users.revenue : null;
  const stats = [
    { label: 'Học viên', value: fmt(ov.students.total), note: m ? `${fmt(m.users.pro)} đang dùng Pro` : ov.students.newThisWeek ? `+${ov.students.newThisWeek} tuần này` : '' },
    { label: 'Doanh thu', value: m ? m.users.revenue.toLocaleString('vi-VN') + ' đ' : '…', note: m ? `${fmt(m.users.orders)} đơn đã trả` : '' },
    { label: 'Chi AI · 30 ngày', value: m ? vnd(m.ai.usd) : '…', note: share != null ? `${share.toFixed(1).replace('.', ',')}% doanh thu` : '' },
    { label: 'Lượt dùng AI hôm nay', value: fmt(ov.today.uses), note: `từ ${fmt(ov.today.activeStudents)} người` },
  ];
  const peak = Math.max(1, ...ov.series.map((x) => x.total));
  const todo = [
    { text: 'Lỗi AI trong 24 giờ', n: ov.errors.total24h, bad: true, go: () => go('ai') },
    { text: 'Học viên hết lượt chấm hôm nay', n: ov.today.essayAtLimit, bad: false, go: () => go('students') },
  ];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {ov.errors.total24h > 0 && (
        <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', padding: '16px 20px', borderRadius: 12, background: '#FFF1ED', boxShadow: 'inset 0 0 0 1px #FADAD4' }}>
          <span aria-hidden="true" style={{ flex: 'none', width: 10, height: 10, borderRadius: '50%', background: '#D2401B' }} />
          <span style={{ flex: '1 1 360px', fontSize: 15, lineHeight: 1.5, color: '#7A2A12' }}>
            <b>Cần xem:</b> {fmt(ov.errors.total24h)} lượt AI lỗi trong 24 giờ{codes.length ? ' (' + codes.slice(0, 2).map(([c, n]) => (ERROR_NAME[c] || c) + ' ' + n).join(', ') + ')' : ''}{top && top.detail ? '. Gần nhất: ' + top.detail.slice(0, 120) : ''}.
          </span>
          <button type="button" className="adm-btn sm" onClick={() => go('ai')}>Xem ở trang AI</button>
        </div>
      )}

      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        {stats.map((s) => (
          <div key={s.label} style={{ flex: '1 1 230px', padding: '20px 22px', borderRadius: 14, background: '#F7F9FD', boxShadow: 'inset 0 0 0 1px #DCE7F7', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 14, fontWeight: 600, color: '#525C69' }}>{s.label}</span>
            <span className="adm-num" style={{ fontSize: 30, fontWeight: 700, letterSpacing: '-.02em', lineHeight: 1.1 }}>{s.value}</span>
            <span style={{ fontSize: 13.5, lineHeight: 1.45, color: '#525C69', minHeight: 20 }}>{s.note}</span>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <section style={{ ...card, flex: '999 1 560px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, letterSpacing: '-.02em' }}>Lượt dùng AI mỗi ngày</h2>
            <Segmented<number> label="Khoảng thời gian" value={days} onChange={setDays} options={[{ v: 7, t: '7 ngày' }, { v: 14, t: '14 ngày' }, { v: 30, t: '30 ngày' }]} />
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: ov.series.length > 14 ? 4 : 10, height: 190 }}>
            {ov.series.map((x, i) => (
              <div key={x.day} title={dm(x.day) + ': ' + x.total + ' lượt'} style={{ flex: 1, minWidth: 0, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', gap: 6 }}>
                {ov.series.length <= 14 && <span className="adm-num" style={{ fontSize: 13, fontWeight: 600 }}>{x.total}</span>}
                <span style={{ display: 'block', width: '100%', maxWidth: 56, height: Math.max(4, Math.round((x.total / peak) * 140)), borderRadius: '6px 6px 0 0', background: i === ov.series.length - 1 ? '#2F62C4' : '#B8CCEE' }} />
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: ov.series.length > 14 ? 4 : 10 }}>
            {ov.series.map((x, i) => <span key={x.day} className="adm-num" style={{ flex: 1, minWidth: 0, textAlign: 'center', fontSize: 12.5, color: '#525C69', overflow: 'hidden', whiteSpace: 'nowrap' }}>{ov.series.length > 14 && i % 3 !== 0 ? '' : dm(x.day)}</span>)}
          </div>
        </section>

        <section style={{ ...card, flex: '1 1 320px', gap: 6 }}>
          <h2 style={{ margin: '0 0 8px', fontSize: 20, fontWeight: 700, letterSpacing: '-.02em' }}>Việc cần làm</h2>
          {todo.map((d) => (
            <button key={d.text} type="button" onClick={d.go} style={{ display: 'flex', alignItems: 'center', gap: 16, width: '100%', padding: '12px 0', border: 0, borderTop: '1px solid #EEF1F6', background: 'transparent', textAlign: 'left', cursor: 'pointer', font: 'inherit' }}>
              <span style={{ flex: 1, fontSize: 15 }}>{d.text}</span>
              <span className="adm-num" style={{ flex: 'none', minWidth: 28, textAlign: 'center', borderRadius: 8, padding: '3px 8px', fontSize: 13.5, fontWeight: 700, background: d.n ? (d.bad ? '#FADAD4' : '#2F62C4') : '#EEF1F6', color: d.n ? (d.bad ? '#B33A1A' : '#fff') : '#525C69' }}>{d.n}</span>
            </button>
          ))}
        </section>
      </div>
    </div>
  );
}
