'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { WaitLoader } from '@/components/ui/wait-loader';
import { refreshPro } from '@/lib/pro';
import { markProWelcome } from './welcome';
import './pricing.css';

/** Where PayOS sends the student back after the bank. Waits for the payment to be counted, then sends them home as Pro. */
function Inner() {
  const order = useSearchParams().get('order');
  const router = useRouter();
  const [late, setLate] = useState(false);

  useEffect(() => {
    // PayOS may load this page inside the embedded checkout: take the whole window instead.
    if (window.top && window.top !== window) { window.top.location.href = window.location.href; return; }
    let stop = false;
    (async () => {
      for (let i = 0; i < 20 && !stop; i++) {
        const r = await fetch('/api/pro/order', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ order: Number(order) }) }).catch(() => null);
        const d = r && r.ok ? await r.json().catch(() => null) : null;
        if (d?.status === 'paid') { await refreshPro(); markProWelcome(); router.replace('/home?stay=1'); return; }
        await new Promise((ok) => setTimeout(ok, 2500));
      }
      if (!stop) setLate(true);
    })();
    return () => { stop = true; };
  }, [order, router]);

  return (
    <div className="pr"><div className="pr-in" style={{ textAlign: 'center', paddingTop: 80 }}>
      {late ? (
        <>
          <h1>Mình chưa thấy tiền về (｡•́︿•̀｡)</h1>
          <p>Nếu bạn đã chuyển rồi thì đợi một chút, Pro sẽ tự bật. Chưa chuyển thì quay lại bảng giá nhé.</p>
          <p><Link href="/pricing">Về bảng giá</Link></p>
        </>
      ) : (
        <WaitLoader label="Đang xác nhận thanh toán" />
      )}
    </div></div>
  );
}

export function PayDone() {
  return <Suspense fallback={null}><Inner /></Suspense>;
}
