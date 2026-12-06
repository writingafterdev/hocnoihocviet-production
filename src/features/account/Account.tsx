'use client';

import Link from 'next/link';
import { useState } from 'react';
import { signOut, useSession } from '@/lib/auth-client';
import { HistoryHeader } from '@/features/attempts/HistoryUI';

const card: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 16, padding: '14px 18px 14px 14px', borderRadius: 12, background: '#fff', boxShadow: '0 0 0 1px rgba(0,0,0,0.1), 0 1px 2px rgba(0,0,0,0.05)' };
const btn: React.CSSProperties = { height: 36, padding: '0 14px', borderRadius: 8, border: '1px solid #E5E5E5', background: '#fff', color: '#171717', fontSize: 13.5, fontWeight: 500, cursor: 'pointer', fontFamily: 'inherit', display: 'inline-flex', alignItems: 'center' };
const danger: React.CSSProperties = { ...btn, border: 'none', background: '#B33A1A', color: '#fff', fontWeight: 600 };

/** "Tài khoản và dữ liệu": download everything the app keeps about the student, or delete the account and all of it. */
export function Account() {
  const { data, isPending } = useSession();
  const [asking, setAsking] = useState(false);
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const remove = async () => {
    setBusy(true); setFailed(false);
    const r = await fetch('/api/me', { method: 'DELETE', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: 'xoa' }) }).catch(() => null);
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
            <div style={{ ...card, flexWrap: 'wrap' }}>
              <span style={{ flex: 1, minWidth: 220 }}>
                <span style={{ display: 'block', fontSize: 14.5, fontWeight: 600 }}>Xoá tài khoản</span>
                <span style={{ display: 'block', marginTop: 2, fontSize: 13, lineHeight: 1.5, color: '#737373' }}>Xoá ngay tài khoản và toàn bộ bài làm của bạn. Không khôi phục được.</span>
              </span>
              {!asking && <button type="button" style={btn} onClick={() => setAsking(true)}>Xoá tài khoản</button>}
              {asking && (
                <div style={{ flexBasis: '100%', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <label htmlFor="del" style={{ fontSize: 13, color: '#525252' }}>Gõ <b>xoa</b> để xác nhận</label>
                  <input id="del" value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" style={{ height: 36, width: 120, padding: '0 10px', borderRadius: 8, border: '1px solid #E5E5E5', fontSize: 14, fontFamily: 'inherit' }} />
                  <button type="button" style={{ ...danger, opacity: word.trim().toLowerCase() === 'xoa' && !busy ? 1 : 0.5 }} disabled={word.trim().toLowerCase() !== 'xoa' || busy} onClick={remove}>{busy ? 'Đang xoá…' : 'Xoá vĩnh viễn'}</button>
                  <button type="button" style={btn} disabled={busy} onClick={() => { setAsking(false); setWord(''); }}>Thôi</button>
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
