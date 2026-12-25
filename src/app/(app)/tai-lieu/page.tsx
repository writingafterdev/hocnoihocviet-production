import type { Metadata } from 'next';
import { MACROS } from '@/content/macros';
import { HCard } from '@/components/ui/h-card';

export const metadata: Metadata = {
  title: 'Tài liệu · hocnoihocviet',
  description: 'Sơ đồ nguyên nhân, tác động và giải pháp cho IELTS Writing Task 2, có cả tiếng Anh và tiếng Việt, lấy từ tài liệu của missbacxiu.',
};

/** Tài liệu opens on a landing with one card per set of documents (for now missbacxiu's macros, which open at A1; A is free, B and C are for Pro and the people who bought the document). */
export default function Page() {
  return (
    <div style={{ maxWidth: 1560, margin: '0 auto', padding: '24px 32px 24px', fontFamily: 'var(--font-sans)', color: '#171717' }}>
      <section style={{ display: 'flex', alignItems: 'center', gap: 24, borderBottom: '1px solid rgba(0,0,0,0.1)', paddingBottom: 24 }}>
        <div style={{ width: 96, height: 96, borderRadius: 12, background: '#FFF6DE', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/illustrations/woman-in-a-window-drinking-tea.svg" style={{ width: 84, height: 84, objectFit: 'contain', mixBlendMode: 'multiply' }} alt="" />
        </div>
        <h1 style={{ fontSize: 38, fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1, margin: 0 }}>Tài liệu</h1>
      </section>
      <section style={{ paddingTop: 24 }}>
        <h2 style={{ fontSize: 15, fontWeight: 700, letterSpacing: '-0.01em', margin: '0 0 22px' }}>Bộ tài liệu</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 420px), 1fr))', gap: 12 }}>
          <HCard href={'/tai-lieu/' + MACROS[0].code} drawing="" photo="/assets/missbacxiu-cover.webp" tint="#fff" title="Tài liệu của missbacxiu" desc="Các macro nguyên nhân gốc, tác động và giải pháp, vẽ thành sơ đồ, có cả tiếng Việt." meta={MACROS.length + ' macro'} />
        </div>
      </section>
    </div>
  );
}
