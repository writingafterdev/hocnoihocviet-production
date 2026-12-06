'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useSession } from '@/lib/auth-client';
import { takeSample, usePro } from '@/lib/pro';
import { FREE_LIMIT } from '@/lib/ai/config';
import './pricing.css';

const Tick = ({ c = '#2F62C4' }: { c?: string }) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;

const FREE = [
  <><b>{FREE_LIMIT.chain.n} mạch ý</b> mới mỗi tuần</>,
  <><b>{FREE_LIMIT.hint.n} lượt Gợi ý</b> mỗi tuần</>,
  <><b>{FREE_LIMIT.essay.n} bài Task 2</b> được chấm mỗi tháng</>,
  <><b>{FREE_LIMIT.task1.n} bài Task 1</b> được chấm mỗi tháng</>,
  <><b>{FREE_LIMIT.guided.n} bài Viết có hướng dẫn</b> mỗi tháng</>,
  <>Dịch <b>{FREE_LIMIT.translate.n} lượt</b> mỗi ngày</>,
];
const PRO = [
  <><b>Không giới hạn</b> mạch ý, Gợi ý và Dịch</>,
  <><b>Chấm không giới hạn</b> Task 1 và Task 2</>,
  <><b>Viết có hướng dẫn</b> bao nhiêu bài cũng được</>,
  <><b>Tài liệu</b>: toàn bộ macro của missbacxiu, có bản tiếng Việt</>,
  <>Đăng nhập trên <b>1 điện thoại và 1 máy tính</b></>,
];

/** Bảng giá: Free and Pro side by side. Payments aren't live, so Pro is one click and free for now. */
export function Pricing() {
  const { data, isPending } = useSession();
  const pro = usePro();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const signedIn = !!data;

  const take = async () => {
    setBusy(true); setFailed(false);
    const ok = await takeSample();
    setBusy(false);
    if (!ok) setFailed(true);
  };

  return (
    <div className="pr">
      <div className="pr-head">
        <h1>Bảng giá</h1>
        <p>Miễn phí đủ để bạn viết đều mỗi tuần. Pro cho bạn luyện bao nhiêu cũng được.</p>
      </div>
      <div className="pr-grid">
        <section className="pr-card">
          <h2 className="pr-name">Miễn phí</h2>
          <p className="pr-price"><b>0đ</b></p>
          <p className="pr-sub">&nbsp;</p>
          <ul className="pr-list">{FREE.map((x, i) => <li key={i}><Tick c="#737373" /><span>{x}</span></li>)}</ul>
          <span className="pr-btn plain">{signedIn && !pro ? 'Bạn đang dùng gói này' : 'Miễn phí'}</span>
        </section>
        <section className="pr-card pro">
          <h2 className="pr-name">Pro <span className="pr-badge">PRO</span></h2>
          <p className="pr-price"><b>149.000đ</b><span>/ tháng</span></p>
          <p className="pr-sub">Đang miễn phí cho mọi người, có thu phí sẽ báo trước</p>
          <ul className="pr-list">{PRO.map((x, i) => <li key={i}><Tick /><span>{x}</span></li>)}</ul>
          {isPending ? <span className="pr-btn plain" /> : pro ? <span className="pr-btn on">Bạn đang dùng Pro</span> : signedIn ? (
            <span className="pro-fill"><button type="button" className="pr-btn" disabled={busy} onClick={take}>{busy ? 'Đang bật…' : 'Dùng thử Pro miễn phí'}</button></span>
          ) : (
            <span className="pro-fill"><Link href="/login?next=/pricing" className="pr-btn">Đăng nhập để dùng thử Pro</Link></span>
          )}
          {failed && <p className="pr-err">Chưa bật được Pro. Thử lại nhé.</p>}
        </section>
      </div>
    </div>
  );
}
