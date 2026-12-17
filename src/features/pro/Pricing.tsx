'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { useSession } from '@/lib/auth-client';
import { WaitLoader } from '@/components/ui/wait-loader';
import { grantPro, refreshPro, usePro } from '@/lib/pro';
import { markProWelcome } from './welcome';
import { FREE_ROUNDS, MAX_ROUNDS } from '@/lib/ai/config';
import './pricing.css';

const WORDMARK = '/assets/brand/wordmark.svg';
const ART = '/illustrations/person-reaching-for-star-on-podium-using-books-achievement-through-education-personal-growth-and-learning-motivation.svg';

const Tick = ({ c }: { c: string }) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
const List = ({ items, c }: { items: ReactNode[]; c: string }) => <ul className="pr-list">{items.map((x, i) => <li key={i}><Tick c={c} /><span>{x}</span></li>)}</ul>;
const Name = () => <h2 className="pr-name">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={WORDMARK} alt="hocnoihocviet" /><span className="pr-badge">PRO</span></h2>;

const FREE = [
  <><b>Hỗ trợ viết</b> (Phát triển ý, Gợi ý, Sửa câu, Dịch) trong hạn mức mỗi ngày và mỗi tuần</>,
  <><b>Chấm bài</b> Task 2 và Task 1 trong hạn mức mỗi tuần, mỗi bài <b>Viết lại {FREE_ROUNDS} lần</b></>,
  <><b>Viết có hướng dẫn</b> trong hạn mức hỗ trợ viết</>,
];
const MONTH = [
  <><b>Không giới hạn</b> phát triển ý, Gợi ý và Dịch</>,
  <><b>Không giới hạn</b> luyện bao nhiêu đề cũng được, mỗi đề Task 2 luyện <b>3 lượt</b> (mỗi lượt Viết lại thoải mái, tối đa {MAX_ROUNDS} lần)</>,
  <><b>Không giới hạn</b> Viết có hướng dẫn</>,
  <><b>Tài liệu</b>: toàn bộ macro của missbacxiu, có bản tiếng Việt, và thêm nhiều trong tương lai</>,
  <>Các tính năng sắp tới như <b>SPEAKING...</b></>,
];
const QUARTER = [
  <><b>Mọi thứ của Pro</b>, trong 3 tháng, mỗi đề Task 2 luyện tới <b>10 lượt</b></>,
  <>Quá nà nà nà <b>đủ</b> cho <b>một lộ trình ôn thi</b> trọn vẹn</>,
  <>Tiết kiệm <b>nhì</b>, sau gói miễn phí :&apos;)</>,
];
const ROWS: [string, string, string, boolean?][] = [
  ['Hỗ trợ viết', 'Có hạn mức mỗi ngày và mỗi tuần', 'Không giới hạn'],
  ['Chấm Task 2 và Task 1', 'Có hạn mức mỗi tuần', 'Không giới hạn'],
  ['Viết lại mỗi bài', `${FREE_ROUNDS} lần`, `${MAX_ROUNDS} lần`],
  ['Viết có hướng dẫn', 'Trong hạn mức hỗ trợ viết', 'Không giới hạn'],
  ['Tài liệu bí mật...', 'Không có', 'Toàn bộ', true],
  ['Thiết bị', 'Các tài khoản trên một trình duyệt dùng chung lượt', '1 điện thoại và 1 máy tính'],
];

type Bank = { bin: string; number: string; name: string; content: string; amount: number };
const BANKS: Record<string, string> = { '970422': 'MB Bank', '970436': 'Vietcombank', '970415': 'VietinBank', '970418': 'BIDV', '970405': 'Agribank', '970407': 'Techcombank', '970416': 'ACB', '970432': 'VPBank', '970423': 'TPBank', '970403': 'Sacombank', '970437': 'HDBank', '970441': 'VIB', '970443': 'SHB', '970448': 'OCB', '970426': 'MSB', '970454': 'Viet Capital Bank' };
const Copy = ({ text }: { text: string }) => {
  const [ok, setOk] = useState(false);
  return <button type="button" className="pr-pay-copy" onClick={() => { navigator.clipboard?.writeText(text).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); }).catch(() => {}); }}>{ok ? 'Đã chép' : 'Sao chép'}</button>;
};

/** Bảng giá: Free, Pro by the month and Pro for 3 months. A Pro button makes a PayOS payment link and opens PayOS's checkout inside a panel on this page; paid → home as Pro (/pricing/xong is the fallback if the bank redirects). */
export function Pricing() {
  const { data, isPending } = useSession();
  const pro = usePro();
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState('');
  const [agreed, setAgreed] = useState(false);
  const signedIn = !!data;
  const router = useRouter();
  const [paid, setPaid] = useState(false);
  const [gift, setGift] = useState<number | null>(null);
  const [pay, setPay] = useState<{ url: string; order: number; plan: string; bank?: Bank } | null>(null);

  const buy = async (plan: string) => {
    if (!agreed) { setFailed('Bạn tick ô đồng ý ở dưới trước nhé.'); return; }
    setBusy(plan); setFailed('');
    const r = await fetch('/api/pro/checkout', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan }) }).catch(() => null);
    const d = r ? await r.json().catch(() => null) : null;
    setBusy(null);
    if (d?.url) { setPay({ url: d.url, order: d.order, plan, bank: d.bank }); return; }
    setFailed(r?.status === 503 ? 'Chưa nhận thanh toán được lúc này. Bạn quay lại sau nhé.' : 'Chưa tạo được mã thanh toán. Thử lại nhé.');
  };
  // The Thử thách gift: free days waiting for this student replace the month card's price.
  useEffect(() => {
    if (!signedIn) return;
    fetch('/api/pro/offer', { credentials: 'same-origin' }).then((r) => r.json()).then((d) => setGift(d?.days || null)).catch(() => {});
  }, [signedIn]);
  // An admin can take Pro without paying (the server checks it again).
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    if (!signedIn) return;
    fetch('/api/admin/me', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((d) => setAdmin(!!d?.admin)).catch(() => {});
  }, [signedIn]);
  const adminPro = async () => {
    setBusy('admin'); setFailed('');
    if (await grantPro()) { markProWelcome(); router.push('/home?stay=1'); return; }
    setBusy(null); setFailed('Chưa nâng cấp được. Thử lại nhé.');
  };
  const claim = async () => {
    setBusy('gift'); setFailed('');
    const r = await fetch('/api/pro/offer', { method: 'POST', credentials: 'same-origin' }).catch(() => null);
    if (r && r.ok) { await refreshPro(); markProWelcome(); router.push('/home?stay=1'); return; }
    setBusy(null); setFailed('Chưa nhận được quà. Thử lại nhé.');
  };

  // If PayOS sends the bank's answer back into the embedded frame, take the whole window to the confirmation page.
  useEffect(() => {
    if (window.top === window) return;
    const q = new URLSearchParams(window.location.search), code = q.get('orderCode');
    if (code) window.top!.location.href = `${window.location.origin}/pricing/xong?order=${code}`;
  }, []);

  // The embedded PayOS checkout: its script comes from PayOS's CDN, and it draws the QR inside #payos-embed.
  useEffect(() => {
    if (!pay) return;
    let off = false, exit: (() => void) | null = null;
    const done = async () => {
      for (let i = 0; i < 20 && !off; i++) {
        const r = await fetch('/api/pro/order', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ order: pay.order }) }).catch(() => null);
        const d = r && r.ok ? await r.json().catch(() => null) : null;
        if (d?.status === 'paid') { await refreshPro(); markProWelcome(); router.push('/home?stay=1'); return; }
        await new Promise((ok) => setTimeout(ok, 2000));
      }
    };
    const start = () => {
      type Checkout = { usePayOS: (c: Record<string, unknown>) => { open: () => void; exit: () => void } };
      const w = (window as unknown as { PayOSCheckout?: Checkout }).PayOSCheckout;
      if (off || !w) return;
      const c = w.usePayOS({ RETURN_URL: window.location.origin + '/pricing', ELEMENT_ID: 'payos-embed', CHECKOUT_URL: pay.url, embedded: true, onSuccess: () => { setPaid(true); done(); }, onCancel: () => setPay(null), onExit: () => setPay(null) });
      exit = c.exit; c.open();
    };
    const SRC = 'https://cdn.payos.vn/payos-checkout/v1/stable/payos-initialize.js';
    if ((window as unknown as { PayOSCheckout?: unknown }).PayOSCheckout) start();
    else {
      const el = document.createElement('script');
      el.src = SRC; el.onload = start; el.onerror = () => setPay(null);
      document.head.appendChild(el);
    }
    return () => { off = true; try { exit?.(); } catch { /* already closed */ } };
  }, [pay, router]);

  const action = (label: string, main: boolean, plan: string) => {
    if (isPending) return <span className="pr-btn mute" />;
    if (pro) return <span className="pr-btn on">Bạn đang dùng Pro</span>;
    if (gift && plan === 'month') return <span className="pro-fill"><button type="button" className="pr-btn" disabled={!!busy} onClick={claim}>{busy === 'gift' ? 'Đang nhận…' : `Nhận ${gift} ngày Pro miễn phí`}</button></span>;
    if (!signedIn) {
      const link = <Link href="/login?next=/pricing" className={'pr-btn' + (main ? '' : ' line')}>Đăng nhập để mua Pro</Link>;
      return main ? <span className="pro-fill">{link}</span> : link;
    }
    const btn = <button type="button" className={'pr-btn' + (main ? '' : ' line')} disabled={!!busy} onClick={() => buy(plan)}>{busy === plan ? 'Đang mở trang thanh toán…' : label}</button>;
    return main ? <span className="pro-fill">{btn}</span> : btn;
  };

  return (
    <div className="pr">
      {busy && !pay && <div className="pr-wait"><WaitLoader label={busy === 'gift' ? 'Đang nhận quà' : 'Đang mở trang thanh toán'} /></div>}
      {pay && (
        <div className="pr-pay" role="dialog" aria-label="Thanh toán Pro">
          <div className="pr-pay-box">
            <div className="pr-pay-top">
              <Name />
              <button type="button" className="pr-pay-x" onClick={() => setPay(null)} aria-label="Đóng">Đóng</button>
            </div>
            {paid && <p className="pr-pay-note">Nhận được tiền rồi, mình bật Pro cho bạn nè (๑˃ᴗ˂)ﻭ</p>}
            <p className="pr-pay-plan">{pay.plan === 'quarter' ? 'Gói 3 tháng · 249.000đ' : 'Gói 1 tháng · 99.000đ'}</p>
            {paid && <WaitLoader fill={false} label="Đang bật Pro" />}
            <div className="pr-pay-grid" style={paid ? { display: 'none' } : undefined}>
              <div id="payos-embed" className="pr-pay-frame"><div className="pr-pay-load"><WaitLoader fill={false} label="Đang mở mã QR" /></div></div>
              <div className="pr-pay-side">
            {pay.bank && (
              <div className="pr-pay-bank">
                <h3>Thông tin chuyển khoản</h3>
                {([
                  ['Ngân hàng', BANKS[pay.bank.bin] || 'Ngân hàng của bạn'],
                  ['Chủ tài khoản', pay.bank.name],
                  ['Số tài khoản', pay.bank.number],
                  ['Số tiền', pay.bank.amount.toLocaleString('vi-VN') + 'đ'],
                  ['Nội dung', pay.bank.content],
                ] as const).map(([k, v]) => (
                  <div key={k} className="pr-pay-row"><span>{k}</span><b>{v}</b>{k !== 'Ngân hàng' && k !== 'Chủ tài khoản' && <Copy text={k === 'Số tiền' ? String(pay.bank!.amount) : v} />}</div>
                ))}
              </div>
            )}
                <div className="pr-pay-perks">
                  <h3>{pay.plan === 'quarter' ? 'Chọn gói 3 tháng là chọn cả lộ trình (๑˃ᴗ˂)ﻭ' : 'Viết mỏi tay luôn (¬‿¬)'}</h3>
                  <List items={pay.plan === 'quarter' ? QUARTER : MONTH} c="#2F62C4" />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      <div className="pr-in">
        <section className="pr-head">
          <h1>Luyện viết khôngggggg giớiiiii hạnnnnn</h1>
          <p>Miễn phí cũng được thoai nhưng Pro sẽ pro hơn màaaa</p>
        </section>

        <section className="pr-grid">
          <div className="pr-card pr-free">
            <h2 className="pr-name">Miễn phí</h2>
            <p className="pr-price"><b>0đ</b></p>
            <List items={FREE} c="#A3A3A3" />
            <span className="pr-btn mute">{signedIn && !pro ? 'Gói bạn đang dùng' : 'Miễn phí'}</span>
          </div>

          <div className="pr-ring">
            <div className="pr-card">
              <Name />
              {gift && !pro ? <>
                <p className="pr-price"><b>{gift} ngày</b><span>miễn phí</span></p>
                <p className="pr-line pr-free-now">Quà từ Thử thách, nhận trước 31/1 nha (๑˃ᴗ˂)ﻭ</p>
              </> : <p className="pr-price"><b>99.000đ</b><span>/ tháng</span></p>}
              <p className="pr-hero">Viết mỏi tay luôn (¬‿¬)</p>
              <List items={MONTH} c="#2F62C4" />
              {action('Mua Pro 1 tháng', true, 'month')}
              {admin && !pro && <button type="button" className="pr-btn line" style={{ marginTop: 10 }} disabled={!!busy} onClick={adminPro}>{busy === 'admin' ? 'Đang nâng cấp…' : 'Admin: lên Pro, không cần trả tiền'}</button>}
            </div>
          </div>

          <div className="pr-ring soft">
            <div className="pr-card">
              <div className="pr-top"><Name /><span className="pr-off">Giảm 16%</span></div>
              <p className="pr-price"><b>249.000đ</b><span>/ 3 tháng</span></p>
              <p className="pr-line"><s>297.000đ</s> · chỉ <b>83.000đ</b> mỗi tháng</p>
              <List items={QUARTER} c="#2F62C4" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="pr-art" src={ART} alt="" />
              {action('Chọn gói 3 tháng', false, 'quarter')}
              {failed && <p className="pr-err">{failed}</p>}
            </div>
          </div>
        </section>

        <label className="pr-agree" htmlFor="pr-agree">
          <input id="pr-agree" type="checkbox" checked={agreed} onChange={(e) => { setAgreed(e.target.checked); if (e.target.checked) setFailed(''); }} />
          <span>Mình đồng ý với <Link href="/terms" target="_blank">Điều khoản sử dụng</Link>, <Link href="/refund" target="_blank">Chính sách thanh toán, giao nhận và hoàn trả</Link> và <Link href="/privacy" target="_blank">Chính sách quyền riêng tư</Link>.</span>
        </label>

        <section className="pr-cmp">
          <h2>So sánh hai gói</h2>
          <div className="pr-table">
            <table>
              <thead>
                <tr><th>Tính năng</th><th>Miễn phí</th><th className="pro-col"><span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><span className="pr-pro-text">Pro</span><span className="pr-badge">PRO</span></span></th></tr>
              </thead>
              <tbody>
                {ROWS.map(([what, free, p, none]) => (
                  <tr key={what}><td>{what}</td><td className={none ? 'none' : ''}>{free}</td><td className="pro-col"><span className="pr-pro-text">{p}</span></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="pr-faq">
          <div><h3>Trả tiền thế nào?</h3><p>Quét mã QR bằng app ngân hàng nào cũng được. Tiền vào là Pro bật ngay, không cần làm gì thêm.</p></div>
          <div><h3>Hết hạn thì sao?</h3><p>Bạn quay về gói miễn phí, bài đã viết vẫn còn đó. Mua thêm khi nào cũng được, ngày còn lại được cộng dồn.</p></div>
          <div><h3>Lượt miễn phí tính lại khi nào?</h3><p>Mạch ý và Gợi ý vào thứ Hai, chấm bài vào ngày 1 mỗi tháng, Dịch mỗi ngày.</p></div>
          <div><h3>Đăng nhập máy thứ ba thì sao?</h3><p>Máy cũ cùng loại sẽ tự đăng xuất, nên bạn luôn vào được trên máy mới nhất.</p></div>
        </section>
      </div>
    </div>
  );
}
