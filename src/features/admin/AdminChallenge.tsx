'use client';

import { useCallback, useEffect, useState } from 'react';
import type { ChallengeOverview, ChallengePerson } from '@/lib/db/challenge-admin';
import { fmt, Panel, TabBars, Tiles, TrackBars } from './AdminKit';
import { AiByEmail } from './AiByEmail';
import { AiOrder } from './AiOrder';
import Link from 'next/link';
import { ReplyForm } from '@/features/chat/ReplyForm';
import { KIND_COLOR, KIND_NAME } from './kinds';

const USD_VND = 26_000; // the rate the student table uses too
const vnd = (usd: number) => (usd > 0 ? Math.round(usd * USD_VND).toLocaleString('vi-VN') + 'đ' : '0đ');
const VN = 7 * 3600_000;
const dm = (ms: number) => { const d = new Date(ms + VN); return d.getUTCDate() + '/' + (d.getUTCMonth() + 1); };
const dmDay = (day: string) => dm(new Date(day + 'T00:00:00+07:00').getTime());
const hhmm = (ms: number) => new Date(ms + VN).toISOString().slice(11, 16);
const since = (ms: number | null) => {
  if (!ms) return 'Chưa có';
  const diff = Math.floor((Date.now() + VN) / 86_400_000) - Math.floor((ms + VN) / 86_400_000);
  return diff <= 0 ? 'Hôm nay, ' + hhmm(ms) : diff === 1 ? 'Hôm qua' : diff < 7 ? diff + ' ngày trước' : dm(ms);
};
const PILL: Record<string, [string, string]> = { wait: ['warn', 'Chờ duyệt'], ok: ['ok', 'Đã duyệt'], bad: ['bad', 'Từ chối'], none: ['idle', 'Chưa nộp'] };
const th = (t: string, extra?: React.CSSProperties) => <div role="columnheader" className="adm-th" style={{ padding: '12px 16px', ...extra }}>{t}</div>;
const avatar = (name: string) => <span aria-hidden="true" style={{ flexShrink: 0, width: 36, height: 36, borderRadius: 999, background: '#F5F5F5', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 600, color: '#404040' }}>{name.trim().split(/\s+/).slice(-2).map((w) => w[0]).join('').toUpperCase()}</span>;

/** The admin's "Thử thách" tab: sign-ups, progress, AI cost, the Threads links to review, and every participant. */
export function AdminChallenge() {
  const [data, setData] = useState<ChallengeOverview | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [switching, setSwitching] = useState(false);
  const setOpen = async (open: boolean) => {
    setSwitching(true);
    try { const r = await fetch('/api/admin/challenge', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ open }) }); if (r.ok) setData((d) => (d ? ({ ...d, open, closes: null } as ChallengeOverview) : d)); } finally { setSwitching(false); }
  };
  const [pausing, setPausing] = useState(false);
  const setPause = async (aiPause: boolean) => {
    setPausing(true);
    try { const r = await fetch('/api/admin/challenge', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ aiPause }) }); if (r.ok) setData((d) => (d ? ({ ...d, aiPause } as ChallengeOverview) : d)); } catch { /* stays as it was */ }
    setPausing(false);
  };
  const load = useCallback(async () => {
    try { const r = await fetch('/api/admin/challenge', { credentials: 'same-origin' }); if (!r.ok) return setError(true); setData(await r.json()); setError(false); } catch { setError(true); }
  }, []);
  useEffect(() => { load(); }, [load]);
  // The buyer whose feedback is being answered.
  const [answering, setAnswering] = useState<string | null>(null);
  const answered = (id: string, at: number) => { setAnswering(null); setData((d) => (d ? { ...d, feedback: d.feedback.map((f) => (f.id === id ? { ...f, repliedAt: at } : f)) } : d)); };
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const review = async (id: string, status: 'ok' | 'bad' | 'wait', why = '') => {
    setBusy(id);
    try { await fetch('/api/admin/challenge', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ userId: id, status, reason: why }) }); setRejecting(null); setReason(''); await load(); } finally { setBusy(null); }
  };

  if (error) return <p role="alert" style={{ fontSize: 14, color: '#B33A1A' }}>Chưa tải được số liệu thử thách. Bạn tải lại trang giúp mình nhé.</p>;
  if (!data) return <p style={{ fontSize: 14, color: '#737373' }}>Đang tải…</p>;
  const { totals: t, ai } = data;
  const pct = (n: number) => (t.joined ? Math.round((100 * n) / t.joined) + '%' : '0%');
  const todayStr = new Date(Date.now() + VN).toISOString().slice(0, 10);
  const today = data.signups.find((s) => s.day === todayStr)?.n || 0;
  const links = data.people.filter((p) => p.threadsUrl);
  const waiting = links.filter((p) => p.threads === 'wait').length;
  const people = data.people.filter((p) => !q.trim() || (p.name + ' ' + p.email).toLowerCase().includes(q.trim().toLowerCase()));
  const COLS = 'minmax(240px,2.2fr) 110px minmax(140px,1.4fr) 150px 120px 130px';
  const LC = 'minmax(240px,2fr) minmax(260px,2.4fr) 110px 130px 190px';
  const funnel = [
    { label: 'Đăng ký', value: t.joined, text: fmt(t.joined), color: 'rgba(47,98,196,.2)' },
    { label: 'Xong hộp đầu tiên', value: t.opened, text: fmt(t.opened) + ' · ' + pct(t.opened), color: 'rgba(47,98,196,.2)' },
    { label: 'Xong 4 mạch ý', value: t.half, text: fmt(t.half) + ' · ' + pct(t.half), color: 'rgba(45,136,26,.2)' },
    { label: 'Xong Chép sample', value: t.copied, text: fmt(t.copied) + ' · ' + pct(t.copied), color: 'rgba(45,136,26,.2)' },
    { label: 'Xong 8 mạch ý', value: t.all, text: fmt(t.all) + ' · ' + pct(t.all), color: 'rgba(45,136,26,.2)' },
    { label: 'Xong viết đoạn', value: t.paragraphs, text: fmt(t.paragraphs) + ' · ' + pct(t.paragraphs), color: 'rgba(242,176,30,.28)' },
    { label: 'Nộp link Threads', value: t.threads, text: fmt(t.threads) + ' · ' + pct(t.threads), color: 'rgba(232,112,154,.25)' },
  ];

  const b = data.buyers;
  const ofJoined = (n: number) => fmt(n) + ' · ' + (b.joined ? Math.round((100 * n) / b.joined) : 0) + '%';
  const buyerBars = [
    { label: 'Trong danh sách mua', value: b.listed, color: 'rgba(163,163,163,.25)' },
    { label: 'Đã tạo tài khoản', value: b.accounts, color: 'rgba(47,98,196,.2)' },
    { label: 'Đã vào thử thách', value: b.joined, color: 'rgba(47,98,196,.2)' },
    { label: 'Đã bấm Kiểm tra', value: b.checked, text: ofJoined(b.checked), color: 'rgba(47,98,196,.2)' },
    { label: 'Xong hộp đầu tiên', value: b.box, text: ofJoined(b.box), color: 'rgba(45,136,26,.2)' },
    { label: 'Xong Chép sample', value: b.copied, text: ofJoined(b.copied), color: 'rgba(45,136,26,.2)' },
    { label: 'Xong viết đoạn', value: b.paragraphs, text: ofJoined(b.paragraphs), color: 'rgba(242,176,30,.28)' },
    { label: 'Đã góp ý', value: b.feedback, text: ofJoined(b.feedback), color: 'rgba(232,112,154,.25)' },
    { label: 'Đã mở quà', value: b.gifts, text: ofJoined(b.gifts), color: 'rgba(232,112,154,.25)' },
  ];

  const isOpen = (data as ChallengeOverview & { open?: boolean }).open !== false;
  const closes = (data as ChallengeOverview & { closes?: string | null }).closes;
  const aiPause = !!(data as ChallengeOverview & { aiPause?: boolean }).aiPause;
  return (
    <>
      <div className="adm-card" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 16px', padding: '16px 24px', borderRadius: 18 }}>
        <h2 className="adm-h2" style={{ flexGrow: 1 }}>{isOpen ? 'Thử thách đang mở' + (closes ? ' tới ' + new Date(closes).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'numeric' }) : '') : 'Thử thách đang đóng'}<div className="adm-sub" style={{ fontWeight: 400 }}>{isOpen ? 'Ai cũng vào được, kể cả người mua tài liệu.' + (closes ? ' Tới giờ đó là tự đóng.' : '') : 'Đóng với tất cả mọi người, kể cả bạn đang làm dở và người mua tài liệu. Bài đã làm vẫn được giữ, mở lại là làm tiếp được. Ai đã được quà mà chưa nhận thì vẫn nhận được.'}</div></h2>
        <button type="button" className="adm-btn" disabled={switching} onClick={() => setOpen(!isOpen)}>{isOpen ? 'Đóng thử thách' : 'Mở thử thách'}</button>
      </div>
      <div className="adm-card" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 16px', padding: '16px 24px', borderRadius: 18 }}>
        <h2 className="adm-h2" style={{ flexGrow: 1 }}>{aiPause ? 'AI đang nghỉ ngoài thử thách' : 'AI đang chạy bình thường'}<div className="adm-sub" style={{ fontWeight: 400 }}>{aiPause ? 'Tài khoản miễn phí chưa mua tài liệu không dùng được AI ngoài thử thách. Người mua vẫn dùng trong giới hạn của họ, Pro và admin không bị ảnh hưởng. Trong thử thách thì AI không tính lượt cho ai.' : 'Bật lên để chặn AI ngoài thử thách với tài khoản miễn phí chưa mua tài liệu. Chỉ bật khi thử thách đã mở cho mọi người.'}</div></h2>
        <button type="button" className="adm-btn" disabled={pausing} onClick={() => setPause(!aiPause)}>{aiPause ? 'Cho AI chạy lại' : 'Cho AI nghỉ'}</button>
      </div>
      <div className="adm-row2">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
          <TabBars tabs={[{ key: 'buyers', label: 'Người mua tài liệu', items: buyerBars }]} />
          <p className="adm-sub" style={{ margin: 0, padding: '0 6px' }}>Phần trăm tính trên số bạn đã vào thử thách. Trong {fmt(b.joined - b.box)} bạn đã vào mà chưa xong hộp đầu: {fmt(b.stuck)} bạn đã gõ mạch ý và bấm Kiểm tra, {fmt(b.helped)} bạn mới dùng AI gợi ý, còn {fmt(b.joined - b.box - b.stuck - b.helped)} bạn chưa dùng cả hai. Web chưa ghi lại bạn nào chỉ gõ chữ mà chưa bấm Kiểm tra.</p>
        </div>
        <div className="adm-card" style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '16px 24px', borderRadius: 18, maxHeight: 360, overflow: 'auto' }}>
          <h2 className="adm-h2">Góp ý của người mua</h2>
          {data.feedback.length === 0 && <div className="adm-sub">Chưa có góp ý nào.</div>}
          {data.feedback.map((f, i) => (
            <div key={f.id} style={{ borderTop: i ? '1px solid rgba(0,0,0,.08)' : 'none', paddingTop: i ? 12 : 0, fontSize: 14, lineHeight: 1.5, overflowWrap: 'anywhere' }}>
              <div style={{ fontWeight: 800 }}>{f.name} · {f.rating}/5 <span style={{ fontWeight: 500, color: '#737373' }}>{f.email}</span></div>
              {f.good && <div><b>Hay nhất:</b> {f.good}</div>}
              {f.stuck && <div><b>Vướng:</b> {f.stuck}</div>}
              {f.want && <div><b>Muốn thêm:</b> {f.want}</div>}
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 12px', marginTop: 8 }}>
                <button type="button" className="adm-btn sm" aria-expanded={answering === f.id} onClick={() => setAnswering(answering === f.id ? null : f.id)}>{answering === f.id ? 'Đóng' : f.repliedAt ? 'Nhắn thêm' : 'Trả lời'}</button>
                {f.repliedAt && <Link href={'/tro-chien?voi=' + f.id} style={{ fontSize: 13, fontWeight: 500, color: '#2F62C4' }}>Đã nhắn {since(f.repliedAt).toLowerCase()}, xem tin nhắn</Link>}
              </div>
              <div className="co-fold" data-open={answering === f.id ? '' : undefined} aria-hidden={answering !== f.id}>
                <div style={{ minHeight: 0, overflow: 'hidden' }}>{answering === f.id && <ReplyForm to={f.id} name={f.name} onSent={(m) => answered(f.id, m.at)} />}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="adm-row3">
        <Panel label="Đăng ký tham gia" value={fmt(t.joined)} chip={today ? `+${today} hôm nay` : undefined}>
          <Tiles items={[{ label: 'Xong hộp đầu tiên', value: fmt(t.opened), color: '#2F62C4' }, { label: 'Xong 4/8', value: fmt(t.half), color: '#2D881A' }]} />
        </Panel>
        <Panel label="Hoàn thành" value={fmt(t.all)} chip="xong 8/8">
          <Tiles items={[{ label: 'Xong viết đoạn', value: fmt(t.paragraphs), color: '#F2B01E' }, { label: 'Đã nộp link Threads', value: fmt(t.threads), color: '#E8709A' }, { label: 'Đã duyệt', value: fmt(t.approved), color: '#2D881A' }]} />
        </Panel>
        <Panel label="Chi phí AI (tháng này)" value={vnd(ai.usd)} chip="từ đầu tháng" chipTone="flat">
          <Tiles items={[{ label: 'Mỗi người', value: vnd(t.joined ? ai.usd / t.joined : 0), color: '#2F62C4' }, { label: 'Lượt AI', value: fmt(ai.calls), color: '#FF5C33' }, { label: 'Token', value: fmt(ai.tokensIn + ai.tokensOut), color: '#A3A3A3' }]} />
        </Panel>
      </div>

      <div className="adm-row2">
        <Panel label="Đăng ký theo ngày" value={fmt(t.joined)} chip={data.signups.length + ' ngày'} chipTone="flat">
          {data.signups.length ? <TrackBars labels={data.signups.map((s) => dmDay(s.day))} values={data.signups.map((s) => s.n)} color="#2F62C4" unit="Đăng ký" /> : <p className="adm-sub">Chưa có ai tham gia.</p>}
        </Panel>
        <TabBars aside="Cả thử thách" tabs={[{ key: 'funnel', label: 'Tiến độ', items: funnel }]} />
      </div>

      <div className="adm-row2">
        <Panel label="Lượt AI theo ngày" value={fmt(ai.calls)} chip="từ lúc tham gia" chipTone="flat">
          {ai.byDay.length ? <TrackBars labels={ai.byDay.map((d) => dmDay(d.day))} values={ai.byDay.map((d) => d.calls)} color="#FF5C33" unit="Lượt AI" /> : <p className="adm-sub">Chưa có lượt AI nào.</p>}
          <Tiles items={ai.byKind.map((k) => ({ label: KIND_NAME[k.kind] || k.kind, value: fmt(k.calls) + (k.usd > 0 ? ' · ' + vnd(k.usd) : ''), color: KIND_COLOR[k.kind] || '#A3A3A3' }))} />
        </Panel>
        <Panel label="Chi phí" value={vnd(ai.usd)} chip="tháng này" chipTone="flat">
          <ul className="ak-list">
            <li><span>AI trả phí<div className="adm-sub">Từ 24/12 chỉ còn Vilao, trước đó có cả Muse. Lượt Gemini miễn phí nên không có ở đây</div></span><span className="adm-num">{vnd(ai.usd)}</span></li>
            <li><span>Cloudflare<div className="adm-sub">Chưa theo dõi trong app: xem ở bảng Cloudflare</div></span><span className="adm-pill idle">—</span></li>
          </ul>
        </Panel>
      </div>

      <section>
        <div className="adm-card" style={{ overflow: 'hidden', borderRadius: 18 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 16px', padding: '20px 24px' }}>
            <h2 className="adm-h2" style={{ flexGrow: 1 }}>Duyệt link Threads<div className="adm-sub" style={{ fontWeight: 400 }}>Duyệt xong là học viên mở được hộp quà.</div></h2>
            <span className="adm-pill warn">{waiting} chờ duyệt</span>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <div role="table" aria-label="Link Threads" style={{ minWidth: 820, fontSize: 14 }}>
              <div role="row" style={{ display: 'grid', gridTemplateColumns: LC, alignItems: 'center', background: '#F5F5F5' }}>{th('Học viên', { paddingLeft: 24 })}{th('Link bài đăng')}{th('Nộp lúc')}{th('Trạng thái')}{th('', { paddingRight: 24 })}</div>
              {links.map((p) => {
                const [tone, text] = PILL[p.threads || 'wait'];
                return (
                  <div key={p.id} role="row" className="adm-row" style={{ display: 'grid', gridTemplateColumns: LC, alignItems: 'center', borderTop: '1px solid #F0F0F0' }}>
                    <div role="rowheader" style={{ padding: '14px 16px 14px 24px', display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>{avatar(p.name)}<span style={{ minWidth: 0 }}><span style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{p.name}</span><div className="adm-sub">{p.boxes}/8 mạch ý</div></span></div>
                    <div role="cell" style={{ padding: '14px 16px', overflowWrap: 'anywhere' }}><a href={p.threadsUrl!} target="_blank" rel="noreferrer noopener" style={{ color: '#2F62C4', fontWeight: 500 }}>{p.threadsUrl!.replace(/^https:\/\/(www\.)?/, '')}</a></div>
                    <div role="cell" style={{ padding: '14px 16px', color: '#525252' }}>{since(p.threadsAt)}</div>
                    <div role="cell" style={{ padding: '14px 16px' }}><span className={'adm-pill ' + tone}>{text}</span></div>
                    <div role="cell" style={{ padding: '14px 24px 14px 16px', display: 'flex', gap: 8 }}>
                      {p.threads === 'wait'
                        ? <><button type="button" className="adm-btn sm" aria-pressed="true" disabled={busy === p.id} onClick={() => review(p.id, 'ok')}>Duyệt</button><button type="button" className="adm-btn sm" disabled={busy === p.id} onClick={() => { setRejecting(rejecting === p.id ? null : p.id); setReason(''); }}>Từ chối</button></>
                        : <button type="button" className="adm-btn sm" disabled={busy === p.id} onClick={() => review(p.id, 'wait')}>Đổi lại</button>}
                    </div>
                    {rejecting === p.id && (
                      <div className="co-rise" style={{ gridColumn: '1 / -1', padding: '0 24px 16px', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} placeholder="Lý do không duyệt (học viên sẽ thấy)" aria-label="Lý do không duyệt" style={{ flex: '1 1 280px', height: 36, padding: '0 12px', border: '1px solid #D4D4D4', borderRadius: 8, fontSize: 14, fontFamily: 'inherit' }} />
                        <button type="button" className="adm-btn sm" aria-pressed="true" disabled={busy === p.id} onClick={() => review(p.id, 'bad', reason)}>Gửi lý do</button>
                      </div>
                    )}
                  </div>
                );
              })}
              {!links.length && <div style={{ padding: '28px 24px', borderTop: '1px solid #F0F0F0', fontSize: 14, color: '#737373' }}>Chưa có ai nộp link.</div>}
            </div>
          </div>
        </div>
      </section>

      <section>
        <div className="adm-card" style={{ overflow: 'hidden', borderRadius: 18 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 16px', padding: '20px 24px' }}>
            <h2 className="adm-h2" style={{ flexGrow: 1 }}>Người tham gia</h2>
            <label style={{ position: 'relative', flex: '0 1 280px', minWidth: 200, display: 'block' }}>
              <span className="adm-sr">Tìm người tham gia</span>
              <input className="adm-field" type="search" placeholder="Tìm theo tên hoặc email" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: '100%' }} />
            </label>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <div role="table" aria-label="Người tham gia thử thách" style={{ minWidth: 820, fontSize: 14 }}>
              <div role="row" style={{ display: 'grid', gridTemplateColumns: COLS, alignItems: 'center', background: '#F5F5F5' }}>{th('Học viên', { paddingLeft: 24 })}{th('Mạch ý xong', { textAlign: 'right' })}{th('Tiến độ')}{th('Hoạt động gần nhất')}{th('Chi phí AI', { textAlign: 'right' })}{th('Threads', { paddingRight: 24 })}</div>
              {people.map((p: ChallengePerson) => {
                const [tone, text] = PILL[p.threads || 'none'];
                return (
                  <div key={p.id} role="row" className="adm-row" style={{ display: 'grid', gridTemplateColumns: COLS, alignItems: 'center', borderTop: '1px solid #F0F0F0' }}>
                    <div role="rowheader" style={{ padding: '14px 16px 14px 24px', display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>{avatar(p.name)}<span style={{ minWidth: 0 }}><span style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{p.name}</span><div className="adm-sub">{p.email}</div></span></div>
                    <div role="cell" className="adm-num" style={{ padding: '14px 16px', textAlign: 'right' }}>{p.boxes}/8</div>
                    <div role="cell" style={{ padding: '14px 16px' }}><div className={'adm-bar' + (p.boxes >= 8 ? ' green' : '')}><i style={{ width: (p.boxes / 8) * 100 + '%' }} /></div></div>
                    <div role="cell" style={{ padding: '14px 16px', color: '#525252' }}>{since(p.lastActive)}</div>
                    <div role="cell" className="adm-num" title={'$' + p.usd.toFixed(4)} style={{ padding: '14px 16px', textAlign: 'right' }}>{vnd(p.usd)}</div>
                    <div role="cell" style={{ padding: '14px 24px 14px 16px' }}><span className={'adm-pill ' + tone}>{text}</span></div>
                  </div>
                );
              })}
              {!people.length && <div style={{ padding: '28px 24px', borderTop: '1px solid #F0F0F0', fontSize: 14, color: '#737373' }}>{data.people.length ? 'Không có ai khớp.' : 'Chưa có ai tham gia.'}</div>}
            </div>
          </div>
        </div>
      </section>
    <AiByEmail scope="challenge" />
      <AiOrder />
    </>
  );
}
