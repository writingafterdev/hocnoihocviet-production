'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CONTACT_EMAIL, type LegalDoc } from '@/content/legal';
import { BusinessInfo } from './BusinessInfo';
import './legal.css';

type Lang = 'vi' | 'en';
const PAGES = [
  { href: '/privacy', vi: 'Quyền riêng tư', en: 'Privacy', ill: '/illustrations/guard-with-shield-and-key-protecting-private-information.svg' },
  { href: '/terms', vi: 'Điều khoản', en: 'Terms', ill: '/illustrations/hands-signing-documents.svg' },
  { href: '/refund', vi: 'Thanh toán, giao nhận và hoàn trả', en: 'Payment, delivery and refunds', ill: '/illustrations/online-banking-via-mobile-app.svg' },
] as const;

/** A public page (no sign-in) showing one policy, in Vietnamese or English: a header panel, a contents list that stays
 *  beside the text, numbered sections and a contact card. */
export function LegalPage({ doc, page }: { doc: LegalDoc; page: '/privacy' | '/terms' | '/refund' }) {
  const [lang, setLang] = useState<Lang>('vi');
  const [vi, en] = doc.title.split(' · ');
  const here = PAGES.find((p) => p.href === page)!;
  const [y, m, d] = doc.updated.split('-');
  const sections = doc[lang];

  return (
    <main className="lg" lang={lang}>
      <header className="lg-nav">
        <Link href="/" aria-label="hocnoihocviet, trang chủ"><img src="/assets/brand/wordmark.svg" alt="Học Nói Học Viết" style={{ height: 36, width: 'auto', display: 'block' }} /></Link>
        <nav aria-label="Chính sách">
          {PAGES.map((p) => <Link key={p.href} href={p.href} aria-current={p.href === page ? 'page' : undefined}>{p[lang]}</Link>)}
        </nav>
        <div role="group" aria-label="Ngôn ngữ" className="lg-lang">
          {(['vi', 'en'] as const).map((l) => <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)}>{l === 'vi' ? 'Tiếng Việt' : 'English'}</button>)}
        </div>
      </header>

      <section className="lg-hero">
        <div>
          <h1>{lang === 'vi' ? vi : en}</h1>
          <p>{lang === 'vi' ? `Cập nhật ngày ${d}/${m}/${y}` : `Last updated ${d}/${m}/${y}`}</p>
        </div>
        <img src={here.ill} alt="" aria-hidden="true" />
      </section>

      <div className="lg-body">
        <aside className="lg-toc" aria-label={lang === 'vi' ? 'Mục lục' : 'Contents'}>
          <ol>
            {sections.map((s, i) => <li key={s.h}><a href={`#s${i + 1}`}><span>{String(i + 1).padStart(2, '0')}</span>{s.h}</a></li>)}
          </ol>
        </aside>
        <article>
          {sections.map((s, i) => (
            <section key={s.h} id={`s${i + 1}`} className="lg-sec">
              <h2><span>{String(i + 1).padStart(2, '0')}</span>{s.h}</h2>
              {s.p.map((t) => <p key={t}>{t}</p>)}
            </section>
          ))}
          <div className="lg-contact">
            <img src="/illustrations/customer-service-with-female-support-operator.svg" alt="" aria-hidden="true" />
            <div>
              <h3>{lang === 'vi' ? 'Còn thắc mắc gì không nè?' : 'Still have questions?'}</h3>
              <p>{lang === 'vi' ? 'Gửi thư cho chúng mình, mình trả lời sớm nhất có thể.' : 'Write to us and we will get back to you as soon as we can.'}</p>
            </div>
            <a className="lg-mail" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          </div>
        </article>
      </div>
      <footer className="lg-biz"><BusinessInfo /></footer>
    </main>
  );
}
