'use client';

import { useEffect, useState } from 'react';
import { AiByEmail } from './AiByEmail';
import { AiOrder } from './AiOrder';
import { fmt, Panel, StackedArea, Tiles } from './AdminKit';
import { KIND_COLOR, KIND_NAME } from './kinds';
import { MODEL_NAME, ModelLogo } from './ModelLogos';
import { logoOf, vnd } from './money';

const KIND_ORDER = ['essay', 'task1', 'guided', 'chain', 'fix', 'hint', 'assist', 'translate', 'vocab'];
const ERROR_NAME: Record<string, string> = { upstream: 'Nhà cung cấp AI báo lỗi', timeout: 'AI trả lời quá lâu', bad_output: 'AI trả về kết quả lỗi', refused: 'AI từ chối nội dung', not_configured: 'AI chưa được bật' };

interface Model { model: string; requests: number; errors: number; paid: number; usd: number; avgMs: number | null }
interface Summary {
  generatedAt: number;
  users: { total: number; pro: number; free: number; proBySource: Record<string, number>; converted: number; orders: number; revenue: number };
  ai: { usd: number; usdToday: number; requests: number; paidRequests: number; errors: number; models: Model[]; errorsByCode: { code: string; n: number }[]; errorsRecent: { at: number; route: string | null; code: string; detail: string | null }[]; errorsTotal: number };
  features: { kind: string; uses: number; students: number }[];
  series: ({ day: string } & Record<string, number | string>)[];
}

const VN = 7 * 3600_000;
const when = (ms: number) => { const d = new Date(ms + VN), t = d.toISOString(); return t.slice(11, 16) + ' · ' + d.getUTCDate() + '/' + (d.getUTCMonth() + 1); };
const dm = (day: string) => { const [, m, d] = day.split('-'); return Number(d) + '/' + Number(m); };
const sec = (ms: number | null) => (ms == null ? '—' : (ms / 1000).toFixed(1) + ' giây');
const th: React.CSSProperties = { textAlign: 'left', padding: '10px 12px', fontSize: 13, fontWeight: 600, color: '#525252', whiteSpace: 'nowrap' };
const td: React.CSSProperties = { padding: '12px', fontSize: 14, whiteSpace: 'nowrap' };

/**
 * The admin's first screen. Everything that decides what to do next, in the order it matters:
 * who the students are (free, Pro, converted) → what AI costs and fails → which models do the work and in what order →
 * what students use → what each student costs.
 */
export function AdminSummary({ days }: { days: number }) {
  const [d, setD] = useState<Summary | null>(null);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    let live = true;
    fetch('/api/admin/summary?days=' + days, { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : Promise.reject())).then((x) => live && (setD(x), setBad(false))).catch(() => live && setBad(true));
    return () => { live = false; };
  }, [days]);
  if (bad) return <p role="alert" className="adm-sub" style={{ color: '#B33A1A' }}>Không tải được số liệu AI. Thử tải lại trang.</p>;
  if (!d) return <p className="adm-sub">Đang tải…</p>;

  const { users, ai } = d;
  const maxUses = Math.max(1, ...d.features.map((f) => f.uses));
  const totalUses = d.features.reduce((s, f) => s + f.uses, 0);
  const rate = users.total ? Math.round((100 * users.converted) / users.total * 10) / 10 : 0;

  return (
    <>
      <div className="adm-row4">
        <Panel label="Học viên" value={fmt(users.total)}>
          <Tiles items={[{ label: 'Miễn phí', value: fmt(users.free), color: '#A3A3A3' }, { label: 'Pro', value: fmt(users.pro), color: '#2F62C4' }, { label: 'Đã chuyển đổi', value: fmt(users.converted), color: '#2D881A' }]} />
          <p className="adm-sub" style={{ margin: '4px 0 0' }}>Chuyển đổi = người đã trả tiền thật: <b className="adm-num">{String(rate).replace('.', ',')}%</b> học viên · {fmt(users.orders)} đơn · {users.revenue.toLocaleString('vi-VN')} ₫</p>
        </Panel>
        <Panel label={`Chi phí AI · ${days} ngày`} value={vnd(ai.usd)}>
          <Tiles items={[{ label: 'Hôm nay', value: vnd(ai.usdToday), color: '#FF5C33' }, { label: 'Mỗi lượt trả phí', value: ai.paidRequests ? vnd(ai.usd / ai.paidRequests) : '—', color: '#FFC73C' }]} />
        </Panel>
        <Panel label="Lượt AI trả phí" value={fmt(ai.paidRequests)}>
          <Tiles items={[{ label: 'Tất cả lượt AI', value: fmt(ai.requests), color: '#77A1DD' }, { label: 'Miễn phí', value: fmt(Math.max(0, ai.requests - ai.paidRequests)), color: '#A3A3A3' }]} />
        </Panel>
        <Panel label="Lỗi AI" value={fmt(ai.errorsTotal)} chip={ai.errorsTotal ? 'Cần xem' : 'Ổn'} chipTone={ai.errorsTotal ? 'down' : 'up'}>
          <Tiles items={ai.errorsByCode.length ? ai.errorsByCode.slice(0, 3).map((e) => ({ label: ERROR_NAME[e.code] || e.code, value: fmt(e.n), color: '#D2401B' })) : [{ label: 'Không có lỗi', value: '0', color: '#2D881A' }]} />
        </Panel>
      </div>

      <div className="adm-card" style={{ overflow: 'hidden' }} id="model-chi-phi">
        <div style={{ padding: '20px 24px 12px' }}><h2 className="adm-h2">Chi phí và lỗi theo model</h2></div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 720 }}>
            <thead><tr style={{ background: '#F5F5F5' }}>
              <th style={{ ...th, paddingLeft: 24 }}>Model</th><th style={th}>Lượt</th><th style={th}>Trả phí</th><th style={th} title="Số lần model này trả lỗi hoặc không trả lời. Lỗi của một lần thử thường được model kế bên cứu.">Lỗi</th><th style={th}>Thời gian TB</th><th style={{ ...th, paddingRight: 24, textAlign: 'right' }}>Chi phí</th>
            </tr></thead>
            <tbody>
              {ai.models.map((m) => (
                <tr key={m.model} style={{ borderTop: '1px solid #F0F0F0' }}>
                  <td style={{ ...td, paddingLeft: 24 }}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 600 }}><ModelLogo id={logoOf(m.model)} size={18} />{MODEL_NAME[logoOf(m.model)]}<span className="adm-sub" style={{ fontWeight: 400 }}>{m.model.replace(/^[^/]+\//, '')}</span></span></td>
                  <td style={td} className="adm-num">{fmt(m.requests)}</td>
                  <td style={td} className="adm-num">{fmt(m.paid)}</td>
                  <td style={{ ...td, color: m.errors ? '#B33A1A' : undefined, fontWeight: m.errors ? 600 : 400 }} className="adm-num">{fmt(m.errors)}{m.errors ? <span className="adm-sub"> · {Math.round((100 * m.errors) / Math.max(1, m.requests))}%</span> : null}</td>
                  <td style={td} className="adm-num">{sec(m.avgMs)}</td>
                  <td style={{ ...td, paddingRight: 24, textAlign: 'right' }} className="adm-num" title={'$' + m.usd.toFixed(4)}>{m.usd > 0 ? vnd(m.usd) : 'Miễn phí'}</td>
                </tr>
              ))}
              {!ai.models.length && <tr><td colSpan={6} style={{ padding: '28px 24px', fontSize: 14, color: '#737373', borderTop: '1px solid #F0F0F0' }}>Chưa có lượt AI nào trong khoảng này.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <AiOrder />

      <div className="adm-row2">
        <Panel label="Lượt dùng theo tính năng" value={fmt(totalUses)} chip={`${days} ngày`} chipTone="flat">
          <ul className="ak-list">
            {d.features.slice().sort((a, b) => b.uses - a.uses).map((f) => (
              <li key={f.kind} style={{ display: 'grid', gridTemplateColumns: '170px minmax(0, 1fr) 120px', gap: 12, alignItems: 'center' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 500 }}><i style={{ width: 10, height: 10, borderRadius: 3, background: KIND_COLOR[f.kind] }} />{KIND_NAME[f.kind] || f.kind}</span>
                <span className="adm-bar" style={{ height: 8 }}><i style={{ width: (100 * f.uses) / maxUses + '%', background: KIND_COLOR[f.kind] }} /></span>
                <span className="adm-num" style={{ textAlign: 'right' }}>{fmt(f.uses)}<span className="adm-sub"> · {fmt(f.students)} người</span></span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel label="Lượt dùng theo ngày" value={fmt(totalUses)}>
          <StackedArea labels={d.series.map((x) => dm(x.day))} series={KIND_ORDER.slice().reverse().map((k) => ({ key: k, name: KIND_NAME[k], color: KIND_COLOR[k], values: d.series.map((x) => Number(x[k]) || 0) }))} />
        </Panel>
      </div>

      <AiByEmail days={days} />

      <Panel label="Lỗi AI gần đây">
        {!ai.errorsRecent.length && <p className="adm-sub">Chưa có lỗi nào được ghi.</p>}
        {ai.errorsRecent.length > 0 && (
          <ul className="ak-list">
            {ai.errorsRecent.map((e, i) => (
              <li key={i}><span>{ERROR_NAME[e.code] || e.code}<div className="adm-sub" style={{ overflowWrap: 'anywhere' }}>{when(e.at)} · {e.route || 'không rõ'}{e.detail ? ' · ' + e.detail : ''}</div></span></li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
