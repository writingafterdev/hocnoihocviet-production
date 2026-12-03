import Link from 'next/link';
import { ProBeam } from '@/components/ui/pro-beam';
import { chainsOfMacro, SECTION_COLOR, type Box, type Branch, type LeadItem, type Macro, type MacroMap, type Tone } from '@/content/macros';

/**
 * One of missbacxiu's macros drawn as her flowcharts: for each map, the boxes leading in (one column, or several that
 * meet in curves), the centre, then the branches fanning out (a head, its steps, and for C the outcomes: a good one in
 * blue, a bad one dashed grey). C maps start with who acts, what they do and how it works. Every box shows her English
 * with the Vietnamese under it. Rendered on the server: no state, no script.
 */

const INK = '#171717', MUTED = '#737373', LINE = '#77A1DD', BLUE = '#2F62C4';
const TONE_FG: Record<Tone, string> = { benefit: '#2D6E1E', cost: '#B33A1A', solution: BLUE };

/** The anchor of a map inside its macro, for "Trên trang này". */
export const mapAnchor = (code: string, k: number) => `${code}-${k + 1}`;

function BoxCard({ b, strong, outcome }: { b: Box; strong?: boolean; outcome?: 'good' | 'bad' }) {
  const border = outcome === 'good' ? `1.5px solid ${BLUE}` : outcome === 'bad' ? '1.5px dashed #A3A3A3' : strong ? `1.5px solid ${BLUE}` : '1px solid #E5E5E5';
  const bg = outcome === 'good' ? '#EEF3FC' : outcome === 'bad' ? '#FAFAFA' : '#fff';
  return (
    <div style={{ borderRadius: strong ? 12 : 10, border, background: bg, padding: strong ? '12px 16px' : '9px 12px', textAlign: strong ? 'center' : 'left', display: 'flex', flexDirection: 'column', gap: 2 }}>
      <span style={{ fontSize: strong ? 15 : 14, fontWeight: strong ? 600 : 500, lineHeight: 1.45, color: INK }}>{b[0]}</span>
      <span style={{ fontSize: 12.5, lineHeight: 1.45, color: MUTED }}>{b[1]}</span>
    </div>
  );
}

const Down = () => <span aria-hidden="true" style={{ alignSelf: 'center', color: LINE, fontSize: 12, lineHeight: 1, padding: '4px 0' }}>↓</span>;
const Right = () => <span aria-hidden="true" className="md-right" style={{ alignSelf: 'center', color: LINE, fontSize: 12, lineHeight: 1 }}>→</span>;

/** Boxes one under another, joined by arrows. */
function Stack({ boxes }: { boxes: Box[] }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {boxes.map((b, k) => <div key={k} style={{ display: 'flex', flexDirection: 'column' }}>{k > 0 && <Down />}<BoxCard b={b} /></div>)}
    </div>
  );
}

/** Boxes side by side, joined by arrows (they stack on a phone). */
function Row({ boxes }: { boxes: Box[] }) {
  return (
    <div className="md-row" style={{ display: 'flex', alignItems: 'stretch', gap: 8 }}>
      {boxes.map((b, k) => <div key={k} style={{ display: 'contents' }}>{k > 0 && <Right />}<div style={{ flex: '1 1 0', minWidth: 0 }}><BoxCard b={b} /></div></div>)}
    </div>
  );
}

/** A lead column: its boxes, and (A2) a labelled row the column passes through. */
function LeadColumn({ items }: { items: LeadItem[] }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {items.map((x, k) => (
        <div key={k} style={{ display: 'flex', flexDirection: 'column' }}>
          {k > 0 && <Down />}
          {Array.isArray(x) ? <BoxCard b={x} /> : (
            <div style={{ borderRadius: 12, background: '#F7F9FD', border: '1px solid #DCE7F7', padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: BLUE }}>{x.label}</span>
              <Row boxes={x.row} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/**
 * Curves between one point and n columns: `meet` draws them from each column's middle down into the centre, `fan` from
 * the centre out to each column. Hidden on a phone, where the columns stack.
 */
function Curves({ n, dir }: { n: number; dir: 'meet' | 'fan' }) {
  if (n < 1) return null;
  if (n === 1) return <Down />;
  const xs = Array.from({ length: n }, (_, k) => ((k + 0.5) / n) * 100);
  return (
    <>
      <svg className="md-curves" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true" style={{ display: 'block', width: '100%', height: 32 }}>
        {xs.map((x, k) => (
          <path key={k} d={dir === 'meet' ? `M${x} 0 C${x} 18 50 14 50 32` : `M50 0 C50 18 ${x} 14 ${x} 32`} fill="none" stroke={LINE} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      <span className="md-phone"><Down /></span>
    </>
  );
}

function BranchColumn({ b }: { b: Branch }) {
  const fg = b.tone ? TONE_FG[b.tone] : BLUE;
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {b.head && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 1, padding: '0 2px 8px' }}>
          <span style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.4, color: fg }}>{b.head[0]}</span>
          <span style={{ fontSize: 12.5, lineHeight: 1.4, color: MUTED }}>{b.head[1]}</span>
        </div>
      )}
      {b.steps?.length ? <Stack boxes={b.steps} /> : null}
      {b.kids?.length ? (
        <div className="md-cols" style={{ ['--n' as string]: b.kids.length, marginTop: b.steps?.length ? 12 : 0 }}>
          {b.kids.map((kid, k) => (
            <div key={k} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: kid.tone ? TONE_FG[kid.tone] : MUTED }}>{kid.label}</span>
              <Stack boxes={kid.steps} />
            </div>
          ))}
        </div>
      ) : null}
      {b.out?.map((o, k) => <div key={k} style={{ display: 'flex', flexDirection: 'column' }}><Down /><BoxCard b={o.n} outcome={o.good ? 'good' : 'bad'} /></div>)}
    </div>
  );
}

function MapChart({ map, anchor }: { map: MacroMap; anchor: string }) {
  const cols: LeadItem[][] = map.leads || (map.lead ? [map.lead] : []);
  const top = map.actor && map.action;
  return (
    <div id={anchor} style={{ scrollMarginTop: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
      {map.name && <h4 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: INK }}>{map.name}</h4>}
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {top && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <BoxCard b={map.actor!} />
              <span aria-hidden="true" style={{ color: LINE, fontSize: 12, lineHeight: 1 }}>→</span>
              <BoxCard b={map.action!} strong />
            </div>
            {map.mech?.length ? <><Down /><Row boxes={map.mech} /></> : null}
          </>
        )}
        {cols.length > 0 && (
          <div className="md-cols" style={{ ['--n' as string]: cols.length }}>
            {cols.map((c, k) => <LeadColumn key={k} items={c} />)}
          </div>
        )}
        {map.core && (
          <>
            {cols.length > 0 && <Curves n={cols.length} dir="meet" />}
            <div style={{ alignSelf: 'center', width: '100%', maxWidth: 460 }}><BoxCard b={map.core} strong /></div>
          </>
        )}
        {map.branches.length > 0 && (
          <>
            {map.core || top ? <Curves n={map.branches.length} dir="fan" /> : null}
            <div className="md-cols" style={{ ['--n' as string]: map.branches.length }}>
              {map.branches.map((b, k) => <BranchColumn key={k} b={b} />)}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const SECTION_HEAD: Record<string, string> = { A: 'Nguyên nhân gốc', B: 'Tác động', C: 'Giải pháp' };

export function SectionHeading({ s }: { s: 'A' | 'B' | 'C' }) {
  const c = SECTION_COLOR[s];
  return (
    <h2 id={'phan-' + s} style={{ scrollMarginTop: 24, margin: 0, display: 'flex', alignItems: 'center', gap: 12, fontSize: 24, fontWeight: 600, letterSpacing: '-0.01em', color: INK }}>
      <span style={{ borderRadius: 8, padding: '4px 10px', background: c.bg, color: c.fg, fontSize: 18, fontWeight: 700 }}>{s}</span>
      {SECTION_HEAD[s]}
    </h2>
  );
}

/** A macro: its code and title, each of its maps, and "Luyện A1 · 3 mạch" (in the Pro look for Pro students) (its chains, one by one, in Phát triển ý). */
export function MacroChart({ m }: { m: Macro }) {
  const c = SECTION_COLOR[m.section], n = chainsOfMacro(m.code).length;
  return (
    <section id={m.code} style={{ scrollMarginTop: 24, display: 'flex', flexDirection: 'column', gap: 24, paddingTop: 32, borderTop: '1px solid rgba(0,0,0,0.08)' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
        <span style={{ borderRadius: 6, padding: '3px 8px', background: c.bg, color: c.fg, fontSize: 14, fontWeight: 700 }}>{m.code}</span>
        <h3 style={{ margin: 0, fontSize: 20, fontWeight: 600, lineHeight: 1.35, color: INK }}>{m.title}</h3>
        {m.sub && <span style={{ fontSize: 14, color: MUTED }}>{m.sub}</span>}
      </div>
      {m.maps.map((map, k) => <MapChart key={k} map={map} anchor={mapAnchor(m.code, k)} />)}
      {n > 0 && (
        <div style={{ alignSelf: 'flex-start', display: 'flex' }}><ProBeam><Link href={'/prove?m=' + m.code} style={{ height: 36, display: 'inline-flex', alignItems: 'center', gap: 8, padding: '0 14px', borderRadius: 8, background: BLUE, color: '#fff', fontSize: 14, fontWeight: 500, textDecoration: 'none' }}>
          Luyện {m.code} · {n} mạch
          <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4l4 4-4 4" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </Link></ProBeam></div>
      )}
    </section>
  );
}

/** The page's own CSS: column grids that stack on a phone, where the curves give way to a plain arrow. */
export const MACRO_DOC_CSS = `
.md-cols{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:16px;align-items:start}
.md-phone{display:none}
.md-page{padding:24px 32px 96px}
@media (max-width:760px){
  .md-cols{grid-template-columns:1fr}
  .md-curves{display:none!important}
  .md-phone{display:flex;justify-content:center}
  .md-row{flex-direction:column}
  .md-right{transform:rotate(90deg)}
  .md-page{padding:16px 16px 64px}
}
.md-nav{display:none}
@media (min-width:1180px){.md-nav{display:block}}
`;
