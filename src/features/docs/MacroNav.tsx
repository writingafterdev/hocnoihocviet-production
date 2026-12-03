import Link from 'next/link';
import { MACROS, SECTION_LABEL, type Macro, type Section } from '@/content/macros';
import { mapAnchor } from './MacroPage';

const TOMATO = '#FF5C33', RAIL = '#E5E5E5';
const SECTIONS: Section[] = ['A', 'B', 'C'];

/**
 * The list of missbacxiu's macros beside a macro page: A, B, C with their counts; only the section being read opens, its
 * macro marked with a tomato bar and, when it has several maps, its maps under it (links down the page). On a phone
 * it sits in a fold above the page.
 */
export function MacroNav({ m }: { m: Macro }) {
  const row = { display: 'flex', justifyContent: 'space-between', gap: 8, padding: '7px 0', fontSize: 13, textDecoration: 'none' } as const;
  return (
    <nav aria-label="Tài liệu missbacxiu" style={{ display: 'flex', flexDirection: 'column', fontSize: 13 }}>
      <p style={{ margin: '0 0 8px', fontWeight: 600, color: '#171717' }}>Tài liệu missbacxiu</p>
      {SECTIONS.map((s) => {
        const list = MACROS.filter((x) => x.section === s);
        const open = s === m.section;
        const label = <><span>{s} · {SECTION_LABEL[s]}</span><span style={{ color: '#A3A3A3', fontWeight: 500 }}>{list.length}</span></>;
        if (!open) return <Link key={s} href={'/tai-lieu/' + list[0].code} style={{ ...row, color: '#525252', fontWeight: 500 }}>{label}</Link>;
        return (
          <div key={s}>
            <span style={{ ...row, color: '#171717', fontWeight: 600 }}>{label}</span>
            <div style={{ display: 'flex', flexDirection: 'column', borderLeft: '1px solid ' + RAIL, marginBottom: 6 }}>
              {list.map((x) => {
                const cur = x.code === m.code;
                const maps = cur ? x.maps.flatMap((mp, k) => (mp.name ? [{ id: mapAnchor(x.code, k), name: mp.name }] : [])) : [];
                return (
                  <div key={x.code} style={{ display: 'flex', flexDirection: 'column' }}>
                    <Link href={'/tai-lieu/' + x.code} aria-current={cur ? 'page' : undefined} title={`${x.code} · ${x.title}`}
                      style={{ marginLeft: -1, padding: '5px 0 5px 14px', lineHeight: 1.4, textDecoration: 'none', color: cur ? '#171717' : '#525252', fontWeight: cur ? 600 : 400, boxShadow: cur ? `inset 2px 0 0 ${TOMATO}` : undefined, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {x.code} · {x.title}
                    </Link>
                    {maps.length > 1 && maps.map((mp, k) => (
                      <a key={mp.id} href={'#' + mp.id} style={{ padding: `3px 0 ${k === maps.length - 1 ? 7 : 3}px 28px`, fontSize: 12.5, lineHeight: 1.4, color: '#737373', textDecoration: 'none', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{mp.name}</a>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );
}
