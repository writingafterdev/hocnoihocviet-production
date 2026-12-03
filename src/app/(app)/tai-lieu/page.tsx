import type { Metadata } from 'next';
import { MACROS, SECTION_LABEL, type Section } from '@/content/macros';
import { HistoryHeader } from '@/features/attempts/HistoryUI';
import { MACRO_DOC_CSS, MacroChart, mapAnchor, SectionHeading } from '@/features/docs/MacroChart';
import { OnThisPage, type TocSection } from '@/features/docs/OnThisPage';

export const metadata: Metadata = { title: 'Input · hocnoihocviet' };

const SECTIONS: Section[] = ['A', 'B', 'C'];

/**
 * Input: missbacxiu's macros as her flowcharts, A (nguyên nhân gốc), B (tác động), C (giải pháp), one after another,
 * each ending in "Luyện A1 · 3 mạch". "Trên trang này" on the right follows the scroll. Drawn on the server; only the
 * side list runs in the browser.
 */
export default function Page() {
  const toc: TocSection[] = SECTIONS.map((s) => ({
    s, label: SECTION_LABEL[s],
    macros: MACROS.filter((m) => m.section === s).map((m) => ({ code: m.code, title: m.title, maps: m.maps.flatMap((mp, k) => (mp.name ? [{ id: mapAnchor(m.code, k), name: mp.name }] : [])) })),
  }));
  return (
    <div className="md-page" style={{ maxWidth: 1320, margin: '0 auto', fontFamily: 'var(--font-sans)', color: '#171717' }}>
      <style>{MACRO_DOC_CSS}</style>
      <HistoryHeader img="woman-in-a-window-drinking-tea" tint="#FFF6DE" title="Input" />
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 48 }}>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 40 }}>
          {SECTIONS.map((s) => (
            <div key={s} style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
              <SectionHeading s={s} />
              {MACROS.filter((m) => m.section === s).map((m) => <MacroChart key={m.code} m={m} />)}
            </div>
          ))}
        </div>
        <aside className="md-nav" style={{ width: 240, flexShrink: 0, position: 'sticky', top: 24 }}>
          <OnThisPage toc={toc} />
        </aside>
      </div>
    </div>
  );
}
