import Link from 'next/link';
import { BoughtNote } from './BoughtNote';

/** What a free account sees in place of a Pro-only page. */
export function ProLock({ title, text, bought }: { title: string; text: string; bought?: boolean }) {
  return (
    <div style={{ maxWidth: 560, margin: '64px auto', padding: '0 20px', textAlign: 'center', fontFamily: 'var(--font-sans)', color: '#171717' }}>
      <div style={{ width: 160, height: 120, margin: '0 auto 20px', borderRadius: 16, background: '#F7F9FD', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/illustrations/person-studying-different-sciences.svg" alt="" style={{ width: 130, height: 100, objectFit: 'contain', mixBlendMode: 'multiply' }} />
      </div>
      <h1 style={{ margin: 0, fontSize: 26, fontWeight: 700, letterSpacing: '-0.02em' }}>{title}</h1>
      <p style={{ margin: '10px auto 24px', maxWidth: 440, fontSize: 15, lineHeight: 1.6, color: '#525252' }}>{text}</p>
      <span className="pro-fill"><Link href="/pricing" style={{ display: 'inline-flex', alignItems: 'center', height: 40, padding: '0 18px', borderRadius: 10, fontSize: 14.5, fontWeight: 600 }}>Xem gói Pro</Link></span>
      {bought && <BoughtNote />}
    </div>
  );
}
