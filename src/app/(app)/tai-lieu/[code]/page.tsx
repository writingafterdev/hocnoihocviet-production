import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { findMacro, SECTION_LABEL } from '@/content/macros';
import { MACRO_DOC_CSS, MacroChart } from '@/features/docs/MacroPage';
import { MacroNav } from '@/features/docs/MacroNav';
import { FlowFocus } from '@/features/docs/FlowFocus';
import { ViToggle } from '@/features/docs/ViToggle';
import { Guide } from '@/features/guide/store';
import { ProLock } from '@/features/pro/ProLock';
import { visitorCanReadDocs } from '@/lib/pro/server';

// Pro, or a finished Chép sample in the challenge, so each request checks who is reading.
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const m = findMacro((await params).code);
  if (!m) return { title: 'Input · hocnoihocviet' };
  return { title: `${m.code} · ${m.title} · Input · hocnoihocviet`, description: `${SECTION_LABEL[m.section]}: ${m.title}. Sơ đồ mạch ý cho IELTS Writing Task 2, từng bước có tiếng Anh và tiếng Việt.` };
}

/** Input, one macro of missbacxiu's per page (/tai-lieu/B1), with the list of all of them on the right. Drawn on the server. */
export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const m = findMacro((await params).code);
  if (!m) notFound();
  // A is free for everyone; B and C are only for people who bought the document (Pro does not open them).
  const open = m.section === 'A' || (await visitorCanReadDocs());
  return (
    <div className="md-page" style={{ maxWidth: 1320, margin: '0 auto', fontFamily: 'var(--font-sans)', color: '#171717' }}>
      <style>{MACRO_DOC_CSS}</style>
      <FlowFocus />
      <Guide id="docs" on={open} />
      {/* The app's page header (as HistoryHeader), with "Hiện tiếng Việt" on the right. */}
      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '16px 24px', paddingBottom: 24, marginBottom: 24, borderBottom: '1px solid rgba(0,0,0,0.1)' }}>
        <div style={{ width: 96, height: 96, borderRadius: 12, background: '#FFF6DE', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/illustrations/woman-in-a-window-drinking-tea.svg" style={{ width: 84, height: 84, objectFit: 'contain', mixBlendMode: 'multiply' }} alt="" />
        </div>
        <h1 style={{ fontSize: 32, fontWeight: 600, letterSpacing: '-0.01em', margin: 0 }}>Input</h1>
        <div style={{ marginLeft: 'auto' }}><ViToggle /></div>
      </div>
      <details className="md-navmini" style={{ marginBottom: 20 }}>
        <summary style={{ cursor: 'pointer', fontSize: 14, fontWeight: 500, color: '#2F62C4' }}>Tất cả macro</summary>
        <div style={{ paddingTop: 12 }}><MacroNav m={m} /></div>
      </details>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 48 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          {open ? <MacroChart m={m} /> : <ProLock bought title="Macro B và C đang khoá" text="Tiếc quá, trước đó bạn chưa mua tài liệu nên macro B và C đang khoá rồi (｡•́︿•̀｡) Mua tài liệu hoặc lên Pro bằng gói trả phí là mở nha. Pro tặng từ thử thách thì chưa mở phần này." />}
        </div>
        <aside className="md-nav cl-scroll" style={{ width: 260, flexShrink: 0, position: 'sticky', top: 24, maxHeight: 'calc(100vh - 48px)', overflowY: 'auto' }}>
          <MacroNav m={m} />
        </aside>
      </div>
    </div>
  );
}
