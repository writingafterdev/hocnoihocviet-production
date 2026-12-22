'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Main column + right column. The right column slides open and shut like the old writing screens: the grid
 * track eases, while the panel inside keeps its width and fades and drifts (see .co-grid in globals.css).
 */
export function CoachGrid({ main, side, open, wide, drawer }: { main: ReactNode; side: ReactNode; open: boolean; wide?: boolean; drawer?: boolean }) {
  // `drawer`: on a phone the right column is a sheet that slides up from the bottom over the page (see .co-grid.drawer).
  return (
    <div className={'co-grid' + (open ? '' : ' shut') + (wide ? ' wide' : '') + (drawer ? ' drawer' : '')}>
      {main}
      <aside className="co-side" aria-hidden={!open || undefined} inert={!open || undefined}>
        <div className="co-side-in">{side}</div>
      </aside>
    </div>
  );
}

/** The translator's `drawer`: true while it is open and for a moment after closing, so on a phone it slides away before the column shows anything else. */
export function useSheet(chat: boolean) {
  const [closing, setClosing] = useState(false);
  const was = useRef(chat);
  useEffect(() => {
    const shut = was.current && !chat;
    was.current = chat;
    if (!shut) { setClosing(false); return; }
    setClosing(true);
    const t = setTimeout(() => setClosing(false), 450);
    return () => clearTimeout(t);
  }, [chat]);
  return closing;
}

/** One panel in the right column. Panels share the height; one that turns off folds away with the same ease. */
export function SidePanel({ on, grow = 1, top = false, children }: { on: boolean; grow?: number; top?: boolean; children: ReactNode }) {
  return <div className={'co-stack' + (on ? '' : ' off')} style={{ flex: grow + ' 1 0px', marginTop: top ? 14 : 0 }}>{children}</div>;
}

