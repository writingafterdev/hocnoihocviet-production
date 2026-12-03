'use client';

import { useEffect, useRef, useState } from 'react';

export interface TocSection { s: string; label: string; macros: { code: string; title: string; maps: { id: string; name: string }[] }[] }

const TOMATO = '#FF5C33', RAIL = '#E5E5E5';
/** How far below the top of the scrolling area a heading counts as the one being read. */
const READ_LINE = 120;

/** The rail beside a row, with the tomato bar on the current one. `x` moves it right for a macro's maps. */
const Rail = ({ x = 0, on }: { x?: number; on: boolean }) => (
  <>
    <span aria-hidden="true" style={{ position: 'absolute', left: x, top: 0, bottom: 0, width: 1, background: RAIL }} />
    <span aria-hidden="true" style={{ position: 'absolute', left: x - 0.5, top: 3, bottom: 3, width: 2, borderRadius: 1, background: TOMATO, opacity: on ? 1 : 0, transition: 'opacity .2s ease' }} />
  </>
);

/** Where the rail bends right into a macro's maps (`down`) and back out after them. */
const Bend = ({ back }: { back?: boolean }) => (
  <svg width="14" height="10" viewBox="0 0 14 10" aria-hidden="true" style={{ display: 'block' }}>
    <path d={back ? 'M12.5 0 C12.5 6 0.5 4 0.5 10' : 'M0.5 0 C0.5 6 12.5 4 12.5 10'} fill="none" stroke={RAIL} strokeWidth="1" />
  </svg>
);

/**
 * "Trên trang này": every macro on the Input page, the one being read marked with a tomato bar; under each macro with
 * several maps, its maps (always shown), the rail jogging right with a curve. Follows the scroll of the app's main area; a click scrolls there and puts the
 * macro in the address (#A1), and an address with one scrolls there on arrival.
 */
export function OnThisPage({ toc }: { toc: TocSection[] }) {
  const [at, setAt] = useState<{ macro: string; map: string | null }>({ macro: toc[0]?.macros[0]?.code || '', map: null });
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const scroller = document.querySelector('main');
    if (!scroller) return;
    const marks = toc.flatMap((t) => t.macros.flatMap((m) => [{ macro: m.code, map: null as string | null, id: m.code }, ...m.maps.map((mp) => ({ macro: m.code, map: mp.id, id: mp.id }))]));
    let frame = 0;
    const read = () => {
      frame = 0;
      const top = scroller.getBoundingClientRect().top + READ_LINE;
      let cur = marks[0];
      for (const mk of marks) { const el = document.getElementById(mk.id); if (el && el.getBoundingClientRect().top <= top) cur = mk; else if (el) break; }
      if (cur) setAt((p) => (p.macro === cur.macro && p.map === cur.map ? p : { macro: cur.macro, map: cur.map }));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(read); };
    const toHash = () => { const id = decodeURIComponent(location.hash.slice(1)); if (id) document.getElementById(id)?.scrollIntoView({ block: 'start' }); };
    toHash(); read();
    scroller.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('hashchange', toHash);
    return () => { scroller.removeEventListener('scroll', onScroll); window.removeEventListener('hashchange', toHash); if (frame) cancelAnimationFrame(frame); };
  }, [toc]);

  // Keep the current row in sight inside the list, without scrolling the page.
  useEffect(() => {
    const nav = navRef.current, row = nav?.querySelector<HTMLElement>('[data-on="1"]');
    if (!nav || !row) return;
    const r = row.offsetTop, h = row.offsetHeight;
    if (r < nav.scrollTop + 40) nav.scrollTop = r - 40;
    else if (r + h > nav.scrollTop + nav.clientHeight - 40) nav.scrollTop = r + h - nav.clientHeight + 40;
  }, [at]);

  const go = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    history.replaceState(null, '', '#' + id);
  };
  const link = (on: boolean): React.CSSProperties => ({ display: 'block', padding: '5px 0 5px 14px', fontSize: 13, lineHeight: 1.4, textDecoration: 'none', color: on ? '#171717' : '#525252', fontWeight: on ? 600 : 400, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' });

  return (
    <nav ref={navRef} aria-label="Trên trang này" className="cl-scroll" style={{ position: 'relative', maxHeight: 'calc(100vh - 48px)', overflowY: 'auto', paddingRight: 4 }}>
      <p style={{ margin: '0 0 12px', fontSize: 13, fontWeight: 600, color: '#171717' }}>Trên trang này</p>
      {toc.map((t) => (
        <div key={t.s} style={{ marginBottom: 14 }}>
          <a href={'#phan-' + t.s} onClick={go('phan-' + t.s)} style={{ display: 'block', padding: '4px 0 6px', fontSize: 12.5, fontWeight: 600, color: '#737373', textDecoration: 'none' }}>{t.s} · {t.label}</a>
          {t.macros.map((m) => {
            const cur = m.code === at.macro, showMaps = m.maps.length > 1;
            const on = cur && (!showMaps || !at.map);
            return (
              <div key={m.code}>
                <div style={{ position: 'relative' }} data-on={on ? '1' : undefined}>
                  <Rail on={on} />
                  <a href={'#' + m.code} onClick={go(m.code)} aria-current={cur ? 'location' : undefined} title={`${m.code} · ${m.title}`} style={link(cur)}>{m.code} · {m.title}</a>
                </div>
                {showMaps && (
                  <div>
                    <Bend />
                    {m.maps.map((mp) => {
                      const mon = cur && at.map === mp.id;
                      return (
                        <div key={mp.id} style={{ position: 'relative' }} data-on={mon ? '1' : undefined}>
                          <Rail x={12} on={mon} />
                          <a href={'#' + mp.id} onClick={go(mp.id)} style={{ ...link(mon), paddingLeft: 26, fontSize: 12.5 }}>{mp.name}</a>
                        </div>
                      );
                    })}
                    <Bend back />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
