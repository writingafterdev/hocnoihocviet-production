'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { PageHeader } from '@/components/shell/BrandHeader';
import './admin.css';
import { AdminBuyers } from './AdminBuyers';
import { AdminChallenge } from './AdminChallenge';
import { AdminSummary } from './AdminSummary';
import { AiCompare } from './AiCompare';
import { AiModels } from './AiModels';
import { KIND_COLOR, KIND_NAME } from './kinds';
import { AdminBoard } from '@/features/chat/AdminBoard';
import { vnd } from './money';
import { fmt, HeatGrid, Panel, Rings, Segmented, StackedArea, TabBars, Tiles, TrackBars } from './AdminKit';

const KIND_ORDER = ['essay', 'task1', 'guided', 'chain', 'fix', 'hint', 'assist', 'translate', 'vocab'];
const ERROR_NAME: Record<string, string> = { upstream: 'Nhà cung cấp AI báo lỗi', timeout: 'AI trả lời quá lâu', bad_output: 'AI trả về kết quả lỗi', refused: 'AI từ chối nội dung', not_configured: 'AI chưa được bật' };

interface Overview {
  generatedAt: number;
  students: { total: number; newThisWeek: number; active7d: number };
  today: { essays: number; essayAtLimit: number; uses: number; tokens: number; activeStudents: number };
  series: ({ day: string; total: number } & Record<string, number | string>)[];
  features: { kind: string; limit: number; uses: number; students: number; atLimit: number; tokensIn: number; tokensOut: number }[];
  errors: { total24h: number; byCode: Record<string, number>; recent: { code: string; route: string | null; n: number; last: number; detail: string | null }[] };
  health: { apiKey: boolean; model: string; endpoint: string; decisionModel: boolean; migrations: number | null };
  content: { samplesHave: number; promptsTotal: number; byCategory: { category: string; total: number; have: number }[] };
  loop: { resubmitted: number; avgBandChange: number | null };
  savedTopics: { topic: string; n: number }[];
}
interface Student { id: string; name: string; email: string; lastActive: number | null; essays: number; chains: number; vocab: number; usedToday: number; aiUsd: number }
interface StudentPage { total: number; limit: number; items: Student[] }

const VN = 7 * 3600_000;
const dayOf = (ms: number) => Math.floor((ms + VN) / 86_400_000);
const hhmm = (ms: number) => new Date(ms + VN).toISOString().slice(11, 16);
const dm = (ms: number) => { const d = new Date(ms + VN); return d.getUTCDate() + '/' + (d.getUTCMonth() + 1); };
/** "Hôm nay, 14:20" · "Hôm qua" · "3 ngày trước" · "5/10". */
const since = (ms: number | null) => {
  if (!ms) return 'Chưa có';
  const diff = dayOf(Date.now()) - dayOf(ms);
  return diff <= 0 ? 'Hôm nay, ' + hhmm(ms) : diff === 1 ? 'Hôm qua' : diff < 7 ? diff + ' ngày trước' : dm(ms);
};
const WEEKDAY = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const dateLine = (ms: number) => { const d = new Date(ms + VN); return WEEKDAY[d.getUTCDay()] + ', ' + d.getUTCDate() + ' tháng ' + (d.getUTCMonth() + 1); };

const Icon = ({ children }: { children: ReactNode }) => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;

export function AdminPage() {
  const router = useRouter();
  const [ov, setOv] = useState<Overview | null>(null);
  const [days, setDays] = useState(14);
  const [tab, setTab] = useState<'overview' | 'board' | 'challenge' | 'buyers'>('overview');
  // /admin?tab=board opens a tab straight away (Trò chiện links to the board).
  useEffect(() => { const t = new URLSearchParams(window.location.search).get('tab'); if (t === 'board' || t === 'challenge' || t === 'buyers') setTab(t); }, []);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [sp, setSp] = useState<StudentPage | null>(null);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [offset, setOffset] = useState(0);
  const PAGE = 10;
  const reqId = useRef(0);

  const loadOverview = useCallback(async (d: number) => {
    try {
      const r = await fetch('/api/admin/overview?days=' + d, { credentials: 'same-origin' });
      if (r.status === 401) return router.replace('/login?next=/admin');
      if (r.status === 404) return setState('missing');
      if (!r.ok) return setState('error');
      setOv(await r.json()); setState('ready');
    } catch { setState('error'); }
  }, [router]);
  const loadStudents = useCallback(async (query: string, f: string, off: number) => {
    const id = ++reqId.current;
    try {
      const r = await fetch('/api/admin/students?' + new URLSearchParams({ q: query, filter: f, offset: String(off), limit: String(PAGE) }), { credentials: 'same-origin' });
      if (r.ok && id === reqId.current) setSp(await r.json());
    } catch { /* keep the previous page */ }
  }, []);

  useEffect(() => { loadOverview(days); }, [days, loadOverview]);
  // Search waits a moment after typing; filters and paging load at once.
  useEffect(() => { const t = setTimeout(() => loadStudents(q, filter, offset), q ? 250 : 0); return () => clearTimeout(t); }, [q, filter, offset, loadStudents]);
  const refresh = () => { loadOverview(days); loadStudents(q, filter, offset); };

  const exportCsv = async () => {
    const rows: string[][] = [['Tên', 'Email', 'Hoạt động gần nhất', 'Bài đã chấm', 'Soát mạch', 'Từ đã lưu']];
    for (let off = 0; off < 1000; off += 50) {
      const r = await fetch('/api/admin/students?' + new URLSearchParams({ q, filter, offset: String(off), limit: '50' }), { credentials: 'same-origin' });
      if (!r.ok) break;
      const page: StudentPage = await r.json();
      page.items.forEach((s) => rows.push([s.name, s.email, s.lastActive ? new Date(s.lastActive).toISOString() : '', String(s.essays), String(s.chains), String(s.vocab)]));
      if (off + 50 >= page.total) break;
    }
    const csv = rows.map((r) => r.map((c) => '"' + c.replace(/"/g, '""') + '"').join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'hoc-vien.csv'; a.click(); URL.revokeObjectURL(a.href);
  };

  if (state === 'missing') {
    return <div style={{ minHeight: '100%', background: '#fff', display: 'grid', placeItems: 'center', fontFamily: 'var(--font-sans)', color: '#737373' }}>Không tìm thấy trang này.</div>;
  }
  const head = <PageHeader />;
  if (state !== 'ready' || !ov) {
    return <div className="adm" style={{ minHeight: '100%', background: '#fff' }}>{head}<p style={{ maxWidth: 1200, margin: '0 auto', padding: '8px 40px', fontSize: 14, color: state === 'error' ? '#B33A1A' : '#737373' }} role={state === 'error' ? 'alert' : undefined}>{state === 'error' ? 'Không tải được số liệu. Thử tải lại trang.' : 'Đang tải…'}</p></div>;
  }

  const errCodes = Object.entries(ov.errors.byCode).sort((a, b) => b[1] - a[1]);
  const totalPages = sp ? Math.max(1, Math.ceil(sp.total / PAGE)) : 1;
  const th = (t: string, extra?: React.CSSProperties) => <div role="columnheader" className="adm-th" style={{ padding: '12px 16px', ...extra }}>{t}</div>;
  const COLS = 'minmax(240px, 2.2fr) minmax(150px, 1.3fr) 96px 96px 96px 130px minmax(180px, 1.4fr)';

  return (
    <div className="adm" style={{ minHeight: '100%', background: '#fff' }}>
      {head}
      <main style={{ maxWidth: 1560, margin: '0 auto', padding: '20px 32px 32px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, marginBottom: 4 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 30, fontWeight: 700, letterSpacing: '-0.025em' }}>{({ overview: 'Tổng quan', board: 'Góp ý', challenge: 'Thử thách', buyers: 'Người mua cũ' } as const)[tab]}</h1>
            <p style={{ margin: '4px 0 0', fontSize: 14, color: '#6E7686' }}>{dateLine(ov.generatedAt)} · cập nhật lúc <span className="adm-num">{hhmm(ov.generatedAt)}</span></p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Segmented<'overview' | 'board' | 'challenge' | 'buyers'> label="Chọn trang" value={tab} onChange={setTab} options={[{ v: 'overview', t: 'Tổng quan' }, { v: 'board', t: 'Góp ý' }, { v: 'challenge', t: 'Thử thách' }, { v: 'buyers', t: 'Người mua cũ' }]} />
            {tab === 'overview' && <>
              <Segmented<number> label="Khoảng thời gian" value={days} onChange={setDays} options={[{ v: 7, t: '7 ngày' }, { v: 14, t: '14 ngày' }, { v: 30, t: '30 ngày' }]} />
            <button type="button" className="adm-btn icon sm" aria-label="Tải lại số liệu" onClick={refresh}><Icon><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" /><path d="M8 16H3v5" /></Icon></button>
            </>}
          </div>
        </div>

        {tab === 'challenge' ? <AdminChallenge /> : tab === 'buyers' ? <AdminBuyers /> : tab === 'board' ? <AdminBoard /> : <>
        <AdminSummary days={days} />

        <AiCompare />

        <h2 style={{ margin: '28px 0 -4px', fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em' }}>Số liệu khác</h2>
        <div className="adm-row3">
          <Panel label="Học viên" value={fmt(ov.students.total)} chip={ov.students.newThisWeek ? `+${ov.students.newThisWeek} tuần này` : undefined}>
            <Tiles items={[{ label: 'Hoạt động 7 ngày', value: fmt(ov.students.active7d), color: '#2F62C4' }, { label: 'Hôm nay', value: fmt(ov.today.activeStudents), color: '#2D881A' }]} />
          </Panel>
          <Panel label="Lượt dùng AI hôm nay" value={fmt(ov.today.uses)}>
            <Tiles items={[{ label: 'Bài đã chấm', value: fmt(ov.today.essays), color: KIND_COLOR.essay }, { label: 'Hết lượt chấm', value: fmt(ov.today.essayAtLimit), color: '#FF5C33' }, { label: 'Token', value: fmt(ov.today.tokens) }]} />
          </Panel>
          <Panel label="Lỗi AI trong 24 giờ" value={fmt(ov.errors.total24h)} chip={ov.errors.total24h ? 'Cần xem' : 'Ổn'} chipTone={ov.errors.total24h ? 'down' : 'up'}>
            <Tiles items={errCodes.length ? errCodes.slice(0, 3).map(([c, n]) => ({ label: ERROR_NAME[c] || c, value: fmt(n), color: '#D2401B' })) : [{ label: 'Không có lỗi', value: '0', color: '#2D881A' }]} />
          </Panel>
        </div>

        <div className="adm-row2">
          <Panel label="Lượt dùng AI theo ngày" value={fmt(ov.series.reduce((s, x) => s + x.total, 0))} chip={`${days} ngày`} chipTone="flat">
            <StackedArea labels={ov.series.map((x) => dm(new Date(x.day + 'T00:00:00+07:00').getTime()))} series={KIND_ORDER.slice().reverse().map((k) => ({ key: k, name: KIND_NAME[k], color: KIND_COLOR[k], values: ov.series.map((x) => Number(x[k]) || 0) }))} />
            <Tiles items={KIND_ORDER.map((k) => ({ label: KIND_NAME[k], value: fmt(ov.series.reduce((s, x) => s + (Number(x[k]) || 0), 0)), color: KIND_COLOR[k] }))} />
          </Panel>
          <Panel label="Nội dung và học viên">
            <Tiles items={[
              { label: 'Bài mẫu', value: `${ov.content.samplesHave}/${ov.content.promptsTotal}`, color: '#2D881A' },
              { label: 'Hoạt động 7 ngày', value: `${ov.students.active7d}/${ov.students.total}`, color: '#2F62C4' },
              { label: 'Dùng hôm nay', value: `${ov.today.activeStudents}/${ov.students.total}`, color: '#E8709A' },
            ]} />
            <div style={{ flex: 1, display: 'grid', placeItems: 'center', padding: '8px 0' }}>
              <Rings rings={[
                { label: 'Bài mẫu', value: ov.content.samplesHave, max: ov.content.promptsTotal, color: '#2D881A' },
                { label: 'Hoạt động 7 ngày', value: ov.students.active7d, max: Math.max(1, ov.students.total), color: '#2F62C4' },
                { label: 'Dùng hôm nay', value: ov.today.activeStudents, max: Math.max(1, ov.students.total), color: '#E8709A' },
              ]} />
            </div>
          </Panel>
        </div>

        <div className="adm-row2">
          <Panel label="Bài chấm theo ngày" value={fmt(ov.series.reduce((s, x) => s + (Number(x.essay) || 0), 0))} chip={ov.loop.avgBandChange != null ? `Sửa bài ${ov.loop.avgBandChange > 0 ? '+' : ''}${String(ov.loop.avgBandChange).replace('.', ',')} band` : undefined} chipTone={ov.loop.avgBandChange != null && ov.loop.avgBandChange < 0 ? 'down' : 'up'}>
            <TrackBars labels={ov.series.map((x) => dm(new Date(x.day + 'T00:00:00+07:00').getTime()))} values={ov.series.map((x) => Number(x.essay) || 0)} color="#2F62C4" unit="Bài đã chấm" />
            <Tiles items={[{ label: 'Nộp lại sau khi sửa', value: fmt(ov.loop.resubmitted), color: '#2D881A' }, { label: 'Band thay đổi TB', value: ov.loop.avgBandChange == null ? '—' : (ov.loop.avgBandChange > 0 ? '+' : '') + String(ov.loop.avgBandChange).replace('.', ','), color: '#2F62C4' }]} />
          </Panel>
          <TabBars aside="Hôm nay · 24 giờ" tabs={[
            { key: 'kind', label: 'Tính năng', items: ov.features.filter((f) => f.uses > 0).sort((a, b) => b.uses - a.uses).map((f) => ({ label: KIND_NAME[f.kind] || f.kind, value: f.uses, text: `${fmt(f.uses)} · ${f.atLimit}/${f.students} hết lượt`, color: KIND_COLOR[f.kind] + '33' })), empty: 'Hôm nay chưa ai dùng AI.' },
            { key: 'err', label: 'Lỗi', items: errCodes.map(([c, n]) => ({ label: ERROR_NAME[c] || c, value: n, color: '#FFE1D7' })), empty: 'Không có lỗi trong 24 giờ.' },
            { key: 'cat', label: 'Bài mẫu theo dạng', items: ov.content.byCategory.map((c) => ({ label: c.category, value: c.total ? c.have / c.total : 0, text: `${c.have}/${c.total}`, color: '#DDEFD8' })) },
            { key: 'topic', label: 'Từ đã lưu', items: ov.savedTopics.map((t) => ({ label: t.topic, value: t.n, color: '#FDE3EC' })), empty: 'Chưa ai lưu từ nào.' },
          ]} />
        </div>

        <div className="adm-row2">
          <Panel label="Tính năng theo ngày" value={fmt(ov.today.uses)} chip="hôm nay" chipTone="flat">
            <HeatGrid rows={KIND_ORDER.map((k) => KIND_NAME[k])} cols={ov.series.map((x) => dm(new Date(x.day + 'T00:00:00+07:00').getTime()))} cell={(r, c) => Number(ov.series[c][KIND_ORDER[r]]) || 0} />
          </Panel>
          <Panel label="Sức khoẻ hệ thống" value={ov.health.apiKey && ov.health.migrations != null ? 'Ổn' : 'Kiểm tra'} chip={ov.errors.recent.length ? `${ov.errors.recent.length} nhóm lỗi 7 ngày` : undefined} chipTone="down">
            <ul className="ak-list">
              <li><span>Khoá API<div className="adm-sub">{ov.health.apiKey ? 'Đã đặt trong Cloudflare' : 'Chưa đặt: AI đang tắt'}</div></span><span className={'adm-pill ' + (ov.health.apiKey ? 'ok' : 'bad')}>{ov.health.apiKey ? 'Ổn' : 'Thiếu'}</span></li>
              <li><span>Mô hình<div className="adm-sub" style={{ overflowWrap: 'anywhere' }}>{ov.health.model} · {ov.health.endpoint}</div></span></li>
              <li><span>Phân nhóm từ vựng<div className="adm-sub">{ov.health.decisionModel ? 'Đã cấu hình' : 'Dùng nhóm có sẵn'}</div></span><span className={'adm-pill ' + (ov.health.decisionModel ? 'ok' : 'idle')}>{ov.health.decisionModel ? 'Bật' : 'Tắt'}</span></li>
              <li><span>Cơ sở dữ liệu<div className="adm-sub">{ov.health.migrations != null ? <><span className="adm-num">{ov.health.migrations}</span> bản cập nhật cấu trúc</> : 'Không đọc được'}</div></span><span className={'adm-pill ' + (ov.health.migrations != null ? 'ok' : 'warn')}>{ov.health.migrations != null ? 'Ổn' : 'Kiểm tra'}</span></li>
              {ov.errors.recent.slice(0, 4).map((e) => (
                <li key={e.code + (e.route || '')}><span>{ERROR_NAME[e.code] || e.code}<div className="adm-sub" style={{ overflowWrap: 'anywhere' }}>{(dayOf(e.last) === dayOf(Date.now()) ? hhmm(e.last) : dm(e.last)) + ' · ' + (e.route || 'không rõ') + (e.detail ? ' · ' + e.detail : '')}</div></span><span className={'adm-pill ' + (e.code === 'bad_output' ? 'warn' : 'bad')}>×{e.n}</span></li>
              ))}
            </ul>
          </Panel>
        </div>

        <AiModels />

        <EarlyAccess />

        <SharedDevices />

        <section id="hoc-vien">
          <div className="adm-card" style={{ overflow: 'hidden', borderRadius: 18 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 16px', padding: '20px 24px' }}>
              <h2 className="adm-h2" style={{ flexGrow: 1 }}>Học viên</h2>
              <label style={{ position: 'relative', flex: '0 1 280px', minWidth: 200, display: 'block' }}>
                <span className="adm-sr">Tìm học viên</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#737373" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ position: 'absolute', left: 12, top: 12 }}><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
                <input className="adm-field" type="search" placeholder="Tìm theo tên hoặc email" value={q} onChange={(e) => { setQ(e.target.value); setOffset(0); }} style={{ width: '100%', paddingLeft: 36 }} />
              </label>
              <label style={{ display: 'block', flex: '0 0 190px' }}>
                <span className="adm-sr">Lọc học viên</span>
                <select className="adm-field" value={filter} onChange={(e) => { setFilter(e.target.value); setOffset(0); }} style={{ width: '100%' }}>
                  <option value="all">Tất cả học viên</option><option value="active">Hoạt động 7 ngày</option><option value="limit">Đã chạm giới hạn</option><option value="idle">Chưa dùng AI</option>
                </select>
              </label>
              <button type="button" className="adm-btn" onClick={exportCsv}><Icon><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></Icon>Xuất CSV</button>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <div role="table" aria-label="Danh sách học viên" style={{ minWidth: 820, fontSize: 14 }}>
                <div role="row" style={{ display: 'grid', gridTemplateColumns: COLS, alignItems: 'center', background: '#F5F5F5' }}>
                  {th('Học viên', { paddingLeft: 24 })}{th('Hoạt động gần nhất')}{th('Bài đã chấm', { textAlign: 'right' })}{th('Soát mạch', { textAlign: 'right' })}{th('Từ đã lưu', { textAlign: 'right' })}{th('Chi phí AI tháng này', { textAlign: 'right' })}{th('Lượt chấm hôm nay', { paddingRight: 24 })}
                </div>
                {sp && sp.items.map((s) => (
                  <div key={s.id} role="row" className="adm-row" style={{ display: 'grid', gridTemplateColumns: COLS, alignItems: 'center', borderTop: '1px solid #F0F0F0' }}>
                    <div role="rowheader" style={{ padding: '14px 16px 14px 24px', display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                      <span aria-hidden="true" style={{ flexShrink: 0, width: 36, height: 36, borderRadius: 999, background: '#F5F5F5', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 600, color: '#404040' }}>{s.name.trim().split(/\s+/).slice(-2).map((w) => w[0]).join('').toUpperCase()}</span>
                      <span style={{ minWidth: 0 }}><span style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{s.name}</span><div className="adm-sub">{s.email}</div></span>
                    </div>
                    <div role="cell" style={{ padding: '14px 16px', color: '#525252' }}>{since(s.lastActive)}</div>
                    <div role="cell" className="adm-num" style={{ padding: '14px 16px', textAlign: 'right' }}>{s.essays}</div>
                    <div role="cell" className="adm-num" style={{ padding: '14px 16px', textAlign: 'right' }}>{s.chains}</div>
                    <div role="cell" className="adm-num" style={{ padding: '14px 16px', textAlign: 'right' }}>{s.vocab}</div>
                    <div role="cell" className="adm-num" title={'$' + s.aiUsd.toFixed(4)} style={{ padding: '14px 16px', textAlign: 'right', color: s.aiUsd * 28_500 >= 60_000 ? '#B33A1A' : '#171717', fontWeight: s.aiUsd * 28_500 >= 60_000 ? 600 : 400 }}>{vnd(s.aiUsd)}</div>
                    <div role="cell" style={{ padding: '14px 24px 14px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div className={'adm-bar' + (s.usedToday >= (sp.limit || 5) ? ' red' : '')} style={{ flexGrow: 1 }}><i style={{ width: Math.min(100, (s.usedToday / (sp.limit || 5)) * 100) + '%' }} /></div>
                      <span className="adm-num" style={{ fontSize: 12, color: '#737373' }}>{s.usedToday}/{sp.limit || 5}</span>
                    </div>
                  </div>
                ))}
                {sp && !sp.items.length && <div style={{ padding: '28px 24px', borderTop: '1px solid #F0F0F0', fontSize: 14, color: '#737373' }}>Không có học viên nào khớp.</div>}
                {!sp && <div style={{ padding: '28px 24px', borderTop: '1px solid #F0F0F0', fontSize: 14, color: '#737373' }}>Đang tải…</div>}
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '14px 24px', borderTop: '1px solid #F0F0F0', fontSize: 13, color: '#737373' }}>
              <span>{sp && sp.total ? <>Hiện <span className="adm-num">{offset + 1}–{offset + sp.items.length}</span> trên <span className="adm-num">{sp.total}</span> học viên</> : 'Không có học viên'}</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button type="button" className="adm-btn sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>Trang trước</button>
                <span className="adm-num">{Math.floor(offset / PAGE) + 1} / {totalPages}</span>
                <button type="button" className="adm-btn sm" disabled={!sp || offset + PAGE >= sp.total} onClick={() => setOffset(offset + PAGE)}>Trang sau</button>
              </span>
            </div>
          </div>
        </section>
        </>}

      </main>
    </div>
  );
}

type DeviceGroup = { device: string; today: number; lastSeen: number; accounts: { id: string; name: string; email: string; joined: string; firstSeen: number; lastSeen: number }[] };

/** Browsers that two or more accounts used in the last 30 days. They already share one free daily allowance. */
function SharedDevices() {
  const [data, setData] = useState<{ total: number; items: DeviceGroup[] } | null>(null);
  useEffect(() => { fetch('/api/admin/devices', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then(setData).catch(() => {}); }, []);
  if (!data) return null;
  const when = (ms: number) => (dayOf(ms) === dayOf(Date.now()) ? hhmm(ms) : dm(ms));
  return (
    <Panel label="Tài khoản dùng chung thiết bị" value={data.total} chip="30 ngày" chipTone={data.total ? 'down' : 'flat'}>
      {data.items.length ? (
        <ul className="ak-list">
          {data.items.map((g) => (
            <li key={g.device} style={{ alignItems: 'flex-start' }}>
              <span>
                {g.accounts.length} tài khoản<div className="adm-sub">Thiết bị {g.device} · dùng gần nhất {when(g.lastSeen)}</div>
                <div className="adm-dev-accts">
                  {g.accounts.map((a) => <div key={a.id}><b>{a.name}</b> <span className="adm-sub">{a.email} · từ {dm(a.firstSeen)}</span></div>)}
                </div>
              </span>
              <span className="adm-num">{g.today} lượt hôm nay</span>
            </li>
          ))}
        </ul>
      ) : <p className="adm-sub">Chưa có thiết bị nào dùng nhiều tài khoản.</p>}
    </Panel>
  );
}

type Early = { email: string; addedAt: number; joined: string | null };

/** Emails let in before launch: each can create its account with Google while the countdown is on. */
function EarlyAccess() {
  const [items, setItems] = useState<Early[] | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { fetch('/api/admin/early-access', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((d) => d && setItems(d.items)).catch(() => {}); }, []);
  const send = async (method: 'POST' | 'DELETE', body: object) => {
    setBusy(true); setErr('');
    try {
      const r = await fetch('/api/admin/early-access', { method, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!r.ok) { setErr(r.status === 400 ? 'Có email chưa đúng, kiểm tra lại nha.' : 'Chưa lưu được. Thử lại nhé.'); return; }
      setItems((await r.json()).items);
      if (method === 'POST') setText('');
    } finally { setBusy(false); }
  };
  if (!items) return null;
  const joined = items.filter((i) => i.joined).length;
  return (
    <Panel label="Mở sớm" value={items.length} chip={joined + ' đã vào'} chipTone="flat">
      <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) send('POST', { emails: text }); }} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        <label style={{ flex: '1 1 260px', display: 'block' }}>
          <span className="adm-sr">Email Google</span>
          <input className="adm-field" type="text" placeholder="email@gmail.com, có thể dán nhiều email" value={text} onChange={(e) => setText(e.target.value)} style={{ width: '100%' }} />
        </label>
        <button type="submit" className="adm-btn" disabled={busy || !text.trim()}>Thêm</button>
      </form>
      {err && <p role="alert" className="adm-sub" style={{ color: '#D2401B', marginBottom: 8 }}>{err}</p>}
      {items.length ? (
        <ul className="ak-list">
          {items.map((i) => (
            <li key={i.email}>
              <span style={{ overflowWrap: 'anywhere' }}>{i.email}<div className="adm-sub">{i.joined ? 'Đã vào app' : 'Chưa đăng nhập'} · thêm {dm(i.addedAt)}</div></span>
              <button type="button" className="adm-btn sm" disabled={busy} onClick={() => send('DELETE', { email: i.email })}>Bỏ</button>
            </li>
          ))}
        </ul>
      ) : <p className="adm-sub">Chưa có ai trong danh sách.</p>}
    </Panel>
  );
}
