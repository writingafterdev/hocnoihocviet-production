'use client';

import { FrostCloud } from '@/components/brand/FrostCloud';
import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { authClient, signOut, useSession } from '@/lib/auth-client';
import { GOAL_BANDS } from '@/features/goal/bands';
import { saveGoal, useGoal } from '@/features/goal/useGoal';
import { shrink, useLook } from './Profile';
import './settings.css';

type User = { name: string; email: string; image?: string | null };
type Sess = { id: string; token: string; userAgent?: string | null; ipAddress?: string | null; createdAt: string | Date; updatedAt: string | Date };

function Section({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <section className="st-sec">
      <header><h2>{title}</h2>{sub && <p>{sub}</p>}</header>
      <div className="st-group">{children}</div>
    </section>
  );
}

function Row({ label, sub, children }: { label: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return <div className="st-row"><div className="st-row-l"><b>{label}</b>{sub && <small>{sub}</small>}</div>{children}</div>;
}

/** "Chrome trên macOS" from a user agent. */
function deviceName(ua?: string | null) {
  if (!ua) return 'Trình duyệt không rõ';
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /CocCoc|coc_coc/i.test(ua) ? 'Cốc Cốc' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\/|CriOS/.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Trình duyệt';
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${browser} trên ${os}` : browser;
}

const when = (t: string | Date) => {
  const d = new Date(t), now = new Date();
  const hm = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === now.toDateString() ? 'Hôm nay, ' + hm : d.toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric', year: 'numeric' });
};

function ProfileRows({ user }: { user: User }) {
  const { look, save, failed } = useLook();
  const file = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(user.name || '');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState(false);
  const pic = look.avatar || user.image;
  const changed = name.trim() && name.trim() !== user.name;

  const saveName = async () => {
    setSaving(true); setErr(false);
    const r = await authClient.updateUser({ name: name.trim().slice(0, 60) }).catch(() => null);
    setSaving(false);
    if (!r || r.error) setErr(true);
  };
  const pick = async (f?: File) => {
    if (!f) return;
    const url = await shrink(f, 256, 256).catch(() => null);
    if (url) save({ avatar: url });
  };

  return (
    <>
      <div className="st-row">
        <span className="st-av">{/* eslint-disable-next-line @next/next/no-img-element */}{pic ? <img src={pic} alt="" referrerPolicy="no-referrer" /> : <FrostCloud crop background color="brand" followPointer={false} label="" />}</span>
        <div className="st-row-l"><b>Ảnh đại diện</b><small>Ảnh vuông là đẹp nhất.</small></div>
        {look.avatar && <button type="button" className="st-btn" onClick={() => save({ avatar: null })}>Dùng lại ảnh Google</button>}
        <button type="button" className="st-btn" onClick={() => file.current?.click()}>Đổi ảnh</button>
        <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
        {failed && <p className="st-err">Chưa lưu được ảnh. Thử lại nhé.</p>}
      </div>
      <Row label="Tên">
        <input className="st-field" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && changed) saveName(); }} />
        {changed && <button type="button" className="st-btn blue" disabled={saving} onClick={saveName}>{saving ? 'Đang lưu…' : 'Lưu'}</button>}
        {err && <p className="st-err">Chưa lưu được tên. Thử lại nhé.</p>}
      </Row>
      <Row label="Email" sub="Đăng nhập bằng Google với email này.">
        <input className="st-field" value={user.email} readOnly />
      </Row>
    </>
  );
}

function Goal() {
  const { band, target } = useGoal();
  const v = band ?? target;
  return (
    <Row label="Band mục tiêu" sub="Mọi bài được nhận xét theo band này, từ lần chấm tiếp theo.">
      <div className="st-seg" role="radiogroup" aria-label="Band mục tiêu">
        {GOAL_BANDS.map((b) => <button key={b} type="button" role="radio" aria-checked={v === b} onClick={() => saveGoal(b)}>{b}</button>)}
      </div>
    </Row>
  );
}

function Sessions({ current }: { current?: string }) {
  const [list, setList] = useState<Sess[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const load = () => authClient.listSessions().then((r) => setList(((r.data as Sess[] | null) || []).slice().sort((a, b) => (a.id === current ? -1 : b.id === current ? 1 : +new Date(b.updatedAt) - +new Date(a.updatedAt)))), () => setList([]));
  useEffect(() => { load(); }, [current]); // eslint-disable-line react-hooks/exhaustive-deps

  const revoke = async (s: Sess) => { setBusy(s.id); await authClient.revokeSession({ token: s.token }).catch(() => null); setBusy(null); load(); };
  const revokeOthers = async () => { setBusy('all'); await authClient.revokeOtherSessions().catch(() => null); setBusy(null); load(); };
  const others = (list || []).filter((s) => s.id !== current);

  return (
    <Section title="Phiên đăng nhập" sub="Các thiết bị đang đăng nhập tài khoản này. Thấy lạ thì đăng xuất ngay.">
      {!list ? <Row label="Đang tải…" /> : list.map((s) => (
        <Row key={s.id} label={<>{deviceName(s.userAgent)}{s.id === current && <span className="st-tag">Thiết bị này</span>}</>} sub={`Dùng gần nhất: ${when(s.updatedAt)}`}>
          {s.id !== current && <button type="button" className="st-btn" disabled={!!busy} onClick={() => revoke(s)}>{busy === s.id ? 'Đang đăng xuất…' : 'Đăng xuất'}</button>}
        </Row>
      ))}
      {others.length > 1 && (
        <Row label="Đăng xuất các thiết bị khác" sub="Chỉ giữ lại thiết bị bạn đang dùng.">
          <button type="button" className="st-btn ghost-danger" disabled={!!busy} onClick={revokeOthers}>{busy === 'all' ? 'Đang đăng xuất…' : 'Đăng xuất tất cả'}</button>
        </Row>
      )}
    </Section>
  );
}

function DeleteAccount({ email }: { email: string }) {
  const [asking, setAsking] = useState(false);
  const [word, setWord] = useState('');
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const ok = sure && !busy && !!email && word.trim().toLowerCase() === email.toLowerCase();

  const remove = async () => {
    setBusy(true); setFailed(false);
    const r = await fetch('/api/me', { method: 'DELETE', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: word }) }).catch(() => null);
    if (!r || !r.ok) { setBusy(false); setFailed(true); return; }
    await signOut({ fetchOptions: { onSuccess: () => { location.href = '/'; } } }).catch(() => { location.href = '/'; });
  };

  return (
    <div className="st-row">
      <div className="st-row-l"><b style={{ color: '#B33A1A' }}>Xoá tài khoản</b><small>Xoá ngay tài khoản và toàn bộ bài làm của bạn. Không khôi phục được.</small></div>
      {!asking && <button type="button" className="st-btn danger" onClick={() => setAsking(true)}>Xoá tài khoản</button>}
      {asking && (
        <div className="st-danger-box">
          <p style={{ fontWeight: 600, color: '#8F2D12' }}>Bạn sắp xoá vĩnh viễn những thứ này:</p>
          <ul>
            <li>Tài khoản đăng nhập của bạn</li>
            <li>Mọi bài viết Task 1 và Task 2, mạch ý và nhận xét</li>
            <li>Từ vựng bạn đã lưu và tiến độ học</li>
          </ul>
          <p>Chúng mình không giữ bản sao nên không lấy lại được. Muốn giữ lại thì <a href="/api/me/export" download style={{ color: '#8F2D12', fontWeight: 600, textDecoration: 'underline' }}>tải dữ liệu về</a> trước.</p>
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, cursor: 'pointer' }}>
            <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} style={{ marginTop: 3, width: 16, height: 16, accentColor: '#B33A1A', cursor: 'pointer' }} />
            Mình hiểu là xoá xong không thể khôi phục.
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span>Gõ email của bạn để xác nhận: <b>{email}</b></span>
            <input className="st-field" value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" placeholder={email} />
          </label>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="st-btn danger" disabled={!ok} onClick={remove}>{busy ? 'Đang xoá…' : 'Xoá vĩnh viễn'}</button>
            <button type="button" className="st-btn" disabled={busy} onClick={() => { setAsking(false); setWord(''); setSure(false); }}>Thôi, giữ lại</button>
          </div>
        </div>
      )}
      {failed && <p role="alert" className="st-err">Chưa xoá được. Thử lại nhé.</p>}
    </div>
  );
}

/** Cài đặt: profile, target band, signed-in devices, and the student's data (download, delete). */
export function Settings() {
  const { data, isPending } = useSession();
  const d = data as unknown as { user?: User; session?: { id: string } } | null;
  if (isPending) return <div className="st"><h1>Cài đặt</h1></div>;
  if (!d?.user) return (
    <div className="st"><h1>Cài đặt</h1><p className="st-note">Bạn cần đăng nhập để xem cài đặt. <Link href="/login?next=/settings">Đăng nhập</Link></p></div>
  );
  return (
    <div className="st">
      <h1>Cài đặt</h1>
      <Section title="Hồ sơ" sub="Ảnh, tên và email trên trang cá nhân của bạn."><ProfileRows user={d.user} /></Section>
      <Section title="Học tập"><Goal /></Section>
      <Sessions current={d.session?.id} />
      <Section title="Dữ liệu">
        <Row label="Tải dữ liệu của mình" sub="Một file gồm tài khoản, bài viết, từ vựng và tiến độ học."><a href="/api/me/export" download className="st-btn">Tải về</a></Row>
        <DeleteAccount email={d.user.email} />
      </Section>
      <p className="st-note">Xem thêm <Link href="/privacy">Chính sách quyền riêng tư</Link>.</p>
    </div>
  );
}
