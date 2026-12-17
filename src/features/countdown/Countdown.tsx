'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { LAUNCH_AT } from '@/lib/launch';
import Link from 'next/link';
import { BusinessInfo } from '@/features/legal/BusinessInfo';
import './countdown.css';
import { LoginLink } from '@/features/auth/LoginLink';

const IL = '/illustrations/';
const two = (n: number) => String(n).padStart(2, '0');

/** What the four cards show, from the milliseconds left. */
function parts(left: number) {
  const s = Math.floor(Math.max(0, left) / 1000);
  return [
    { value: two(Math.floor(s / 86400)), unit: 'ngày' },
    { value: two(Math.floor(s / 3600) % 24), unit: 'giờ' },
    { value: two(Math.floor(s / 60) % 60), unit: 'phút' },
    { value: two(s % 60), unit: 'giây' },
  ];
}

const tile = (bg: string, border: string, rot: number, size: number, radius: number, shadow: string): CSSProperties => ({ width: size, height: size, borderRadius: radius, background: bg, border: '1px solid ' + border, transform: `rotate(${rot}deg)`, boxShadow: shadow });

/** The page everyone without an account sees until launch. At zero it reloads, and the site lets them in. */
export function Countdown() {
  // null on the server: the time is filled in the browser, so both renders agree.
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => {
      const l = LAUNCH_AT - Date.now();
      setLeft(l);
      if (l <= 0) location.reload();
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);
  const cards = left === null ? parts(0).map((p) => ({ ...p, value: '--' })) : parts(left);

  return (
    <div className="cd">
      <div className="cd-tiles" aria-hidden="true">
        <div className="cd-tile" style={{ ['--d' as string]: '7.5s', left: 110, top: 330 } as CSSProperties}><div style={tile('#FFF7E1', '#FBE7AE', -8, 160, 26, '0 24px 40px -24px rgba(120,90,10,.45)')}><img src={IL + 'man-coming-up-with-innovative-idea.svg'} alt="" style={{ width: 136 }} /></div></div>
        <div className="cd-tile" style={{ ['--d' as string]: '6.8s', right: 120, top: 150 } as CSSProperties}><div style={tile('#EEF3FC', '#D3E0F5', 8, 150, 26, '0 24px 40px -24px rgba(47,98,196,.45)')}><img src={IL + 'person-typing-essay-on-laptop-digital-writing-or-blogging.svg'} alt="" style={{ width: 126 }} /></div></div>
        <div className="cd-tile" style={{ ['--d' as string]: '8.2s', right: 70, top: 390 } as CSSProperties}><div style={tile('#FFF0F5', '#FBD6E3', -10, 136, 24, '0 24px 40px -24px rgba(180,60,100,.4)')}><img src={IL + 'people-flying-on-a-rocket-and-reaching-stars.svg'} alt="" style={{ width: 114 }} /></div></div>
      </div>

      <main className="cd-main">
        <h1 className="cd-h1">S-s-s-sắp đ-đ-đ-đến g-g-g-giờ rồiiiiiii</h1>
        <p className="cd-lead"><img src="/assets/brand/wordmark.svg" alt="Học Nói Học Viết" /> mở cho mọi người lúc 20:00 ngày 20/12. Hẹn bạn ở đó nhaaa.</p>
        <div className="cd-timer" role="timer" aria-label="Thời gian còn lại tới lúc mở">
          {cards.map((p) => (
            <div key={p.unit} className="cd-card"><span className="cd-num">{p.value}</span><span className="cd-unit">{p.unit}</span></div>
          ))}
          <div className="cd-note" aria-hidden="true">
            <svg width="56" height="40" viewBox="0 0 60 40" fill="none" stroke="#2F62C4" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M56 32C40 30 22 22 8 8" /><path d="M20 8H8v12" /></svg>
            <span>đặt báo thức đi nè</span>
          </div>
        </div>
      </main>

      <footer className="cd-foot">
        <BusinessInfo style={{ fontSize: 12, lineHeight: 1.6, color: '#9AA1AE' }} />
        <nav aria-label="Pháp lý"><LoginLink next="/home" className="cd-login">Đăng nhập</LoginLink><Link href="/terms">Điều khoản sử dụng</Link><Link href="/refund">Thanh toán, giao nhận và hoàn trả</Link><Link href="/privacy">Quyền riêng tư</Link></nav>
      </footer>
    </div>
  );
}
