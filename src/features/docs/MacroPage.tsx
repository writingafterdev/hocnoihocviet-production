import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { ProBeam } from '@/components/ui/pro-beam';
import { chainsOfChart, MACROS, SECTION_COLOR, SECTION_LABEL, type Box, type Branch, type LeadItem, type Macro, type MacroMap, type Tone } from '@/content/macros';

/**
 * One of missbacxiu's macros, one per page: its code and title, each map on a panel tinted by what it shows (green for
 * benefits, tomato for costs, light blue otherwise), then "Luyện A1 · 3 mạch" and the next macro. In a map: the boxes
 * leading in (columns that meet in curves, their rows lined up), the centre filled in the panel's colour, then the
 * branches fanning out (a heading, its steps, and for C the outcomes: good ones green, bad ones dashed tomato). C maps
 * start with who acts and what they do. Boxes show her English, examples in brackets on a small grey line under it, and
 * her Vietnamese only when "Hiện tiếng Việt" is on (ViToggle). Each box and curve carries the flows (mạch) it lies on, so a
 * click can fade the rest (FlowFocus). Rendered on the server.
 */

const INK = '#171717', MUTED = '#737373', BLUE = '#2F62C4';

interface Theme { bg: string; border: string; fg: string; solid: string; line: string; onSolid: string }
const THEME: Record<'benefit' | 'cost' | 'plain', Theme> = {
  benefit: { bg: '#EDF7EA', border: 'transparent', fg: '#1F5E12', solid: '#2D881A', line: 'rgba(45,136,26,.45)', onSolid: '#E3F3DE' },
  cost: { bg: '#FFF0EB', border: 'transparent', fg: '#9C3214', solid: '#D2401B', line: 'rgba(210,64,27,.4)', onSolid: '#FFE3D9' },
  plain: { bg: '#F7F9FD', border: '#DCE7F7', fg: '#234C9C', solid: BLUE, line: '#77A1DD', onSolid: '#DCE7F7' },
};
const themeOf = (t?: Tone) => (t === 'benefit' || t === 'cost' ? THEME[t] : THEME.plain);
const headColor = (t: Tone | undefined, th: Theme) => (t === 'benefit' ? THEME.benefit.fg : t === 'cost' ? THEME.cost.fg : th.fg);

/** The anchor of a map inside its macro page. */
export const mapAnchor = (code: string, k: number) => `${code}-${k + 1}`;

/** Her English split into the phrase and its examples: "Online platforms (Zoom, apps)" → ["Online platforms", "Zoom, apps"]. A leading (+) / (−) goes: the colour says it. */
function split(en: string): [string, string] {
  const t = en.replace(/^\((?:\+|−|-)\)\s*/, '');
  const ex = [...t.matchAll(/\(([^)]*)\)/g)].map((m) => m[1]).join('; ');
  return [t.replace(/\s*\([^)]*\)/g, '').replace(/\s{2,}/g, ' ').trim(), ex];
}

function BoxCard({ b, outcome }: { b: Box; outcome?: 'good' | 'bad' }) {
  const [main, ex] = split(b[0]);
  const look: CSSProperties = outcome === 'good' ? { background: '#EDF7EA', border: '1.5px solid #2D881A' } : outcome === 'bad' ? { background: '#FFF0EB', border: '1.5px dashed #D2401B' } : {};
  return (
    <div className="md-box" style={look}>
      <span>{main}</span>
      {ex && <span className="md-ex">{ex}</span>}
      <span className="md-vi">{b[1]}</span>
    </div>
  );
}

/** The centre of a map (and a C map's action): filled in the panel's colour. */
function Solid({ b, th, wide }: { b: Box; th: Theme; wide?: boolean }) {
  const [main, ex] = split(b[0]);
  return (
    <div style={{ alignSelf: 'center', width: wide ? '100%' : undefined, maxWidth: 460, borderRadius: 12, background: th.solid, color: '#fff', padding: '14px 20px', textAlign: 'center', fontSize: 16, fontWeight: 600, lineHeight: 1.4, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <span>{main}</span>
      {ex && <span style={{ fontSize: 12.5, fontWeight: 400, color: 'rgba(255,255,255,.8)' }}>{ex}</span>}
      <span className="md-vi" style={{ color: th.onSolid, borderTopColor: 'rgba(255,255,255,.3)' }}>{b[1]}</span>
    </div>
  );
}

const Down = () => <span aria-hidden="true" className="md-down">↓</span>;

/** Boxes side by side joined by arrows (one under another on a phone). */
function Row({ boxes }: { boxes: Box[] }) {
  return (
    <div className="md-row">
      {boxes.map((b, k) => (
        <div key={k} style={{ display: 'contents' }}>
          {k > 0 && <><span aria-hidden="true" className="md-right">→</span><span className="md-phone"><Down /></span></>}
          <div style={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column' }}><BoxCard b={b} /></div>
        </div>
      ))}
    </div>
  );
}

function Stack({ boxes }: { boxes: Box[] }) {
  return <div style={{ display: 'flex', flexDirection: 'column' }}>{boxes.map((b, k) => <div key={k} style={{ display: 'flex', flexDirection: 'column' }}>{k > 0 && <Down />}<BoxCard b={b} /></div>)}</div>;
}

/** A grid cell, and the flows it lies on (` 0 2 `, for FlowFocus; none when it lies on every flow of its map). */
type Cell = { n: ReactNode; p?: string } | null;

/**
 * Columns whose rows line up: cell r of every column sits on the same grid row, so boxes at the same depth share a line
 * and a height. Written column by column, so on a phone (a plain stack) each column reads top to bottom in turn.
 */
function Columns({ cols, wide }: { cols: Cell[][]; /** A lone column holding a row of boxes: let it spread. */ wide?: boolean }) {
  const n = cols.length;
  return (
    <div className="md-grid" style={{ ['--n' as string]: n, ...(n === 1 ? { maxWidth: wide ? 880 : 520, width: '100%', alignSelf: 'center' } : {}) }}>
      {cols.flatMap((col, c) => col.map((cell, r) => cell == null ? null : (
        <div key={c + '-' + r} data-p={cell.p} className={r === 0 && c > 0 ? 'md-colstart' : undefined} style={{ gridColumn: c + 1, gridRow: r + 1, display: 'flex', flexDirection: 'column' }}>{cell.n}</div>
      )))}
    </div>
  );
}

/** Interleave arrows between a column's cells; an arrow lies on the flows of the cell it points to. */
const withArrows = (cells: Exclude<Cell, null>[]): Cell[] => cells.flatMap((x, k) => (k ? [{ n: <Down />, p: x.p }, x] : [x]));

function leadCell(x: LeadItem, th: Theme) {
  if (Array.isArray(x)) return <BoxCard b={x} />;
  return (
    <div style={{ borderRadius: 12, background: 'rgba(255,255,255,.6)', border: '1px solid ' + (th.border === 'transparent' ? 'rgba(0,0,0,.06)' : th.border), padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <span style={{ fontSize: 13, fontWeight: 600, color: th.fg }}>{x.label}</span>
      <Row boxes={x.row} />
    </div>
  );
}

function Head({ b, color }: { b: Box; color: string }) {
  const [main, ex] = split(b[0]);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 1, padding: '0 2px 8px', fontSize: 14, fontWeight: 600, lineHeight: 1.4, color }}>
      <span>{main}</span>
      {ex && <span className="md-ex">{ex}</span>}
      <span className="md-vi md-vi-plain">{b[1]}</span>
    </div>
  );
}

/** A branch's cells: its heading, steps, then its sub-branches or outcomes, each of those an end of its own (`ends`: the flows through each end). */
function branchCells(b: Branch, th: Theme, withHeadRow: boolean, ends: number[][], tag: (ids: number[]) => string | undefined): Cell[] {
  const p = tag(ends.flat());
  const cells: Cell[] = withHeadRow ? [b.head ? { n: <Head b={b.head} color={headColor(b.tone, th)} />, p } : null] : [];
  const body = (b.steps || []).map((s, k) => ({ n: <BoxCard key={'s' + k} b={s} />, p }));
  if (b.kids?.length) body.push({ p, n: (
    <div className="md-kids" style={{ ['--n' as string]: b.kids.length }}>
      {b.kids.map((kid, k) => (
        <div key={k} data-p={tag(ends[k])} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: headColor(kid.tone, th) }}>{kid.label}</span>
          <Stack boxes={kid.steps} />
        </div>
      ))}
    </div>
  ) });
  for (const [k, o] of (b.out || []).entries()) body.push({ n: <BoxCard b={o.n} outcome={o.good ? 'good' : 'bad'} />, p: tag(ends[k]) });
  return [...cells, ...withArrows(body)];
}

/** Curves between one point and n columns: `meet` from each column down into the centre, `fan` from the centre out. A plain arrow on a phone. `ps`: each curve's flows. */
function Curves({ n, dir, color, ps }: { n: number; dir: 'meet' | 'fan'; color: string; ps?: (string | undefined)[] }) {
  if (n < 1) return null;
  if (n === 1) return <Down />;
  const xs = Array.from({ length: n }, (_, k) => ((k + 0.5) / n) * 100);
  return (
    <>
      <svg className="md-curves" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true" style={{ display: 'block', width: '100%', height: 32 }}>
        {xs.map((x, k) => <path key={k} data-p={ps?.[k]} d={dir === 'meet' ? `M${x} 0 C${x} 18 50 14 50 32` : `M50 0 C50 18 ${x} 14 ${x} 32`} fill="none" stroke={color} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />)}
      </svg>
      <span className="md-phone"><Down /></span>
    </>
  );
}

function MapChart({ map, anchor, section }: { map: MacroMap; anchor: string; section: Macro['section'] }) {
  const th = section === 'C' ? THEME.plain : themeOf(map.tone);
  const leads: LeadItem[][] = map.leads || (map.lead ? [map.lead] : []);
  const top = map.actor && map.action;
  const headRow = map.branches.some((b) => b.head);
  // The flows through this map, for FlowFocus. Each branch has one end per sub-branch or outcome (or one). Lead columns
  // paired with branches lie on their branch's flows; several lead columns that all meet before the branches each start
  // their own flows (one per column and end); with no branches, each column is a flow. A lone column, the actor, the
  // mechanism and the centre lie on every flow and are left untagged (never faded).
  const paired = leads.length > 1 && leads.length === map.branches.length;
  const cross = leads.length > 1 && !paired && map.branches.length > 0;
  let L = 0;
  const leafs = map.branches.map((b) => Array.from({ length: b.kids?.length || b.out?.length || 1 }, () => L++));
  const C = cross ? leads.length : 1;
  const ends = leafs.map((ls) => ls.map((j) => Array.from({ length: C }, (_, c) => c * L + j)));
  const total = map.branches.length ? L * C : leads.length;
  const tag = (ids: number[]) => (ids.length && ids.length < total ? ' ' + ids.join(' ') + ' ' : undefined);
  const leadTag = (c: number) => (!map.branches.length ? tag([c]) : paired ? tag(ends[c].flat()) : cross ? tag(Array.from({ length: L }, (_, j) => c * L + j)) : undefined);
  return (
    <section id={anchor} className="md-map" style={{ background: th.bg, border: '1px solid ' + th.border }}>
      {map.name && (
        <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 10, fontSize: 18, fontWeight: 600, lineHeight: 1.35, color: th.fg }}>
          <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 3, background: th.solid, flexShrink: 0 }} />{map.name}
        </h3>
      )}
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {top && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ minWidth: 160, textAlign: 'center', display: 'flex', flexDirection: 'column' }}><BoxCard b={map.actor!} /></div>
              <span aria-hidden="true" style={{ color: th.line, fontSize: 14 }}>→</span>
              <Solid b={map.action!} th={th} />
            </div>
            {map.mech?.length ? <><Down /><Row boxes={map.mech} /></> : null}
          </>
        )}
        {leads.length > 0 && <Columns wide={leads.some((c) => c.some((x) => !Array.isArray(x)))} cols={leads.map((c, ci) => withArrows(c.map((x, k) => ({ p: leadTag(ci), n: <div key={k} style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>{leadCell(x, th)}</div> }))))} />}
        {map.core && (
          <>
            {leads.length > 0 && <Curves n={leads.length} dir="meet" color={th.line} ps={leads.map((_, c) => leadTag(c))} />}
            <Solid b={map.core} th={th} wide />
          </>
        )}
        {map.branches.length > 0 && (
          <>
            {map.core || top ? <Curves n={map.branches.length} dir="fan" color={th.line} ps={ends.map((e) => tag(e.flat()))} /> : null}
            <Columns cols={map.branches.map((b, i) => branchCells(b, th, headRow, ends[i], tag))} />
          </>
        )}
      </div>
    </section>
  );
}

const btn: CSSProperties = { height: 36, display: 'inline-flex', alignItems: 'center', gap: 8, padding: '0 12px', borderRadius: 8, border: '1px solid #E5E5E5', background: '#fff', color: INK, fontSize: 14, fontWeight: 500, textDecoration: 'none', whiteSpace: 'nowrap' };
const Chip = ({ m, small }: { m: Macro; small?: boolean }) => {
  const c = SECTION_COLOR[m.section];
  return <span style={{ borderRadius: small ? 5 : 6, padding: small ? '2px 6px' : '3px 8px', background: c.bg, color: c.fg, fontSize: small ? 12 : 13, fontWeight: 700 }}>{m.code}</span>;
};
const Chevron = ({ color = 'currentColor', back }: { color?: string; back?: boolean }) => (
  <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true"><path d={back ? 'M10 4L6 8l4 4' : 'M6 4l4 4-4 4'} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

/** A macro's page body: header with ‹ › to its neighbours, its maps, "Luyện" and the next macro. */
export function MacroChart({ m }: { m: Macro }) {
  const k = MACROS.findIndex((x) => x.code === m.code);
  const prev = MACROS[k - 1], next = MACROS[k + 1];
  const n = chainsOfChart(m.code).length;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 320px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Chip m={m} />
            <span style={{ fontSize: 13, fontWeight: 500, color: MUTED }}>{SECTION_LABEL[m.section]} · {m.maps.length} bản đồ{n ? ` · ${n} mạch` : ''}</span>
          </span>
          <h2 style={{ margin: 0, fontSize: 30, fontWeight: 600, letterSpacing: '-0.015em', lineHeight: 1.2, color: INK }}>{m.title}</h2>
          {m.sub && <span style={{ fontSize: 15, color: MUTED }}>{m.sub}</span>}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {prev && <Link href={'/tai-lieu/' + prev.code} title={prev.title} style={btn}><Chevron back />{prev.code}</Link>}
          {next && <Link href={'/tai-lieu/' + next.code} title={next.title} style={btn}>{next.code}<Chevron /></Link>}
        </div>
      </div>
      {m.maps.map((map, i) => <MapChart key={i} map={map} anchor={mapAnchor(m.code, i)} section={m.section} />)}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', paddingTop: 16, borderTop: '1px solid rgba(0,0,0,0.08)' }}>
        {n > 0 && (
          <div style={{ display: 'flex' }}><ProBeam><Link href={'/prove?m=' + m.code} data-tour="docs-practice" style={{ height: 36, display: 'inline-flex', alignItems: 'center', gap: 8, padding: '0 14px', borderRadius: 8, background: BLUE, color: '#fff', fontSize: 14, fontWeight: 500, textDecoration: 'none' }}>
            Luyện {m.code} · {n} mạch<Chevron color="#fff" />
          </Link></ProBeam></div>
        )}
        <span style={{ flex: 1 }} />
        {next && <Link href={'/tai-lieu/' + next.code} style={{ ...btn, maxWidth: '100%' }}><Chip m={next} small /><span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{next.title}</span><Chevron /></Link>}
      </div>
    </div>
  );
}

/** The page's own CSS. Vietnamese lines show when <html data-md-vi> is set (ViToggle). Grids become plain stacks on a phone. */
export const MACRO_DOC_CSS = `
.md-page{padding:24px 32px 96px}
.md-map{scroll-margin-top:24px;border-radius:16px;padding:22px 24px 24px;display:flex;flex-direction:column;gap:16px}
.md-box{flex:1;background:#fff;border:1px solid rgba(0,0,0,.09);border-radius:10px;padding:10px 12px;font-size:14px;font-weight:500;line-height:1.45;color:#171717;display:flex;flex-direction:column;gap:2px}
.md-ex{font-size:12.5px;font-weight:400;line-height:1.45;color:#737373}
.md-vi{display:none;font-size:12.5px;font-weight:400;line-height:1.45;color:#4A6FB5;border-top:1px dashed #E5E5E5;margin-top:6px;padding-top:6px}
.md-vi-plain{border-top:0;margin-top:0;padding-top:0}
html[data-md-vi] .md-vi{display:block}
.md-down{align-self:center;text-align:center;color:#77A1DD;font-size:12px;line-height:1;padding:5px 0}
.md-grid{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));column-gap:16px;align-items:stretch}
.md-kids{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:12px}
.md-row{display:flex;align-items:stretch;gap:8px}
.md-right{align-self:center;color:#77A1DD;font-size:12px;line-height:1}
.md-phone{display:none}
.md-map [data-p]{cursor:pointer;transition:opacity .2s ease}
.md-map .md-dim{opacity:.15}
.md-nav{display:none}
.md-navmini{display:block}
@media (min-width:1180px){.md-nav{display:block}.md-navmini{display:none}}
@media (max-width:760px){
  .md-page{padding:16px 16px 64px}
  .md-map{padding:16px}
  .md-grid,.md-kids{display:flex;flex-direction:column}
  .md-colstart{margin-top:16px}
  .md-curves,.md-right{display:none!important}
  .md-phone{display:flex;justify-content:center}
  .md-row{flex-direction:column;gap:0}
  .md-map .md-dim{opacity:1}
}
`;
