'use client';

import Link from 'next/link';
import { useState } from 'react';
import { signOut, useSession } from '@/lib/auth-client';
import { HistoryHeader } from '@/features/attempts/HistoryUI';
import { GoalSetting } from '@/features/goal/GoalOnboarding';

const card: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 16, padding: '14px 18px 14px 14px', borderRadius: 12, background: '#fff', boxShadow: '0 0 0 1px rgba(0,0,0,0.1), 0 1px 2px rgba(0,0,0,0.05)' };
const btn: React.CSSProperties = { height: 36, padding: '0 14px', borderRadius: 8, border: '1px solid #E5E5E5', background: '#fff', color: '#171717', fontSize: 13.5, fontWeight: 500, cursor: 'pointer', fontFamily: 'inherit', display: 'inline-flex', alignItems: 'center' };
const dangerSolid: React.CSSProperties = { ...btn, border: 'none', background: '#D2401B', color: '#fff', fontWeight: 600 };

/** "Tài khoản và dữ liệu": download everything the app keeps about the student, or delete the account and all of it. */
export function Account() {
  const { data, isPending } = useSession();
  const [asking, setAsking] = useState(false);
  const [word, setWord] = useState('');
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const email = ((data as unknown as { user?: { email?: string } } | null)?.user?.email) || '';
  const ok = sure && !busy && !!email && word.trim().toLowerCase() === email.toLowerCase();

  const remove = async () => {
    setBusy(true); setFailed(false);
    const r = await fetch('/api/me', { method: 'DELETE', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: word }) }).catch(() => null);
    if (!r || !r.ok) { setBusy(false); setFailed(true); return; }
    await signOut({ fetchOptions: { onSuccess: () => { location.href = '/'; } } }).catch(() => { location.href = '/'; });
  };

  return (
    <div style={{ minHeight: '100%', background: '#fff' }}>
      <main style={{ maxWidth: 760, margin: '0 auto', padding: '24px 32px', fontFamily: 'var(--font-sans)', color: '#171717' }}>
        <HistoryHeader img="guard-with-shield-and-key-protecting-private-information" tint="#EEF3FC" title="Tài khoản và dữ liệu" />
        {!isPending && !data ? (
          <p style={{ fontSize: 14.5, lineHeight: 1.6, color: '#525252' }}>Bạn cần đăng nhập để xem và quản lý dữ liệu của mình. <Link href="/login?next=/account" style={{ color: '#2F62C4', fontWeight: 600 }}>Đăng nhập</Link></p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ ...card, flexDirection: 'column', alignItems: 'stretch', gap: 12, padding: '14px 18px 18px' }}>
              <span>
                <span style={{ display: 'block', fontSize: 14.5, fontWeight: 600 }}>Band mục tiêu</span>
                <span style={{ display: 'block', marginTop: 2, fontSize: 13, lineHeight: 1.5, color: '#737373' }}>Mọi bài được nhận xét theo band này, áp dụng từ lần chấm tiếp theo.</span>
              </span>
              <GoalSetting />
            </div>
            <div style={card}>
              <span style={{ width: 56, height: 56, flexShrink: 0, borderRadius: 8, background: '#F5F5F5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/illustrations/downloading-cloud-files-to-laptop.svg" alt="" style={{ width: 44, height: 44, objectFit: 'contain', mixBlendMode: 'multiply' }} />
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: 14.5, fontWeight: 600 }}>Tải dữ liệu của mình</span>
                <span style={{ display: 'block', marginTop: 2, fontSize: 13, lineHeight: 1.5, color: '#737373' }}>Một file gồm tài khoản, bài viết, từ vựng và tiến độ học.</span>
              </span>
              <a href="/api/me/export" download style={btn}>Tải về</a>
            </div>
            <div style={{ ...card, flexWrap: 'wrap', boxShadow: '0 0 0 1px ' + (asking ? '#E8A593' : 'rgba(0,0,0,0.1)') + ', 0 1px 2px rgba(0,0,0,0.05)' }}>
              <span style={{ flex: 1, minWidth: 220 }}>
                <span style={{ display: 'block', fontSize: 14.5, fontWeight: 600, color: '#B33A1A' }}>Xoá tài khoản</span>
                <span style={{ display: 'block', marginTop: 2, fontSize: 13, lineHeight: 1.5, color: '#737373' }}>Xoá ngay tài khoản và toàn bộ bài làm của bạn. Không khôi phục được.</span>
              </span>
              {!asking && <button type="button" style={dangerSolid} onClick={() => setAsking(true)}>Xoá tài khoản</button>}
              {asking && (
                <div style={{ flexBasis: '100%', marginTop: 4, padding: 16, borderRadius: 10, background: '#FDF0EC', display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#8F2D12' }}>Bạn sắp xoá vĩnh viễn những thứ này:</p>
                  <ul style={{ margin: 0, paddingLeft: 20, fontSize: 13.5, lineHeight: 1.7, color: '#5C2A1B' }}>
                    <li>Tài khoản đăng nhập của bạn</li>
                    <li>Mọi bài viết Task 1 và Task 2, mạch ý và nhận xét</li>
                    <li>Từ vựng bạn đã lưu và tiến độ học</li>
                  </ul>
                  <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55, color: '#5C2A1B' }}>Chúng mình không giữ bản sao nên không lấy lại được. Muốn giữ lại thì <a href="/api/me/export" download style={{ color: '#8F2D12', fontWeight: 600, textDecoration: 'underline' }}>tải dữ liệu về</a> trước.</p>
                  <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13.5, lineHeight: 1.5, color: '#5C2A1B', cursor: 'pointer' }}>
                    <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} style={{ marginTop: 3, width: 16, height: 16, accentColor: '#B33A1A', cursor: 'pointer' }} />
                    Mình hiểu là xoá xong không thể khôi phục.
                  </label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <label htmlFor="del" style={{ fontSize: 13.5, color: '#5C2A1B' }}>Gõ email của bạn để xác nhận: <b>{email}</b></label>
                    <input id="del" value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" placeholder={email} style={{ height: 36, maxWidth: 360, padding: '0 10px', borderRadius: 8, border: '1px solid #E8A593', background: '#fff', fontSize: 14, fontFamily: 'inherit' }} />
                  </div>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button type="button" style={{ ...dangerSolid, opacity: ok ? 1 : 0.4, cursor: ok ? 'pointer' : 'not-allowed' }} disabled={!ok} onClick={remove}>{busy ? 'Đang xoá…' : 'Xoá vĩnh viễn'}</button>
                    <button type="button" style={btn} disabled={busy} onClick={() => { setAsking(false); setWord(''); setSure(false); }}>Thôi, giữ lại</button>
                  </div>
                </div>
              )}
              {failed && <p role="alert" style={{ flexBasis: '100%', margin: 0, fontSize: 13, color: '#B33A1A' }}>Chưa xoá được. Thử lại nhé.</p>}
            </div>
            <p style={{ margin: '8px 0 0', fontSize: 13, color: '#737373' }}>Xem thêm <Link href="/privacy" style={{ color: '#2F62C4' }}>Chính sách quyền riêng tư</Link>.</p>
          </div>
        )}
      </main>
    </div>
  );
}
