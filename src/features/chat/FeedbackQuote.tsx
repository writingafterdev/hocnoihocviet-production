'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import type { Feedback } from './shared';

/** Closed, the feedback takes at most this much height; the rest slides open. */
const SHUT = 92;

/** The feedback an admin's message answers, tucked above it like a quoted message. A long one starts short, with a button to read it all. */
export function FeedbackQuote({ f, title }: { f: Feedback; title: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(0);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const measure = () => setFull(el.scrollHeight);
    measure();
    const o = new ResizeObserver(measure); o.observe(el);
    return () => o.disconnect();
  }, [f]);
  const long = full > SHUT + 20;
  return (
    <div className="ch-quote ch-fb">
      <b>{title}</b>
      <div className="ch-fb-clip" data-cut={(long && !open) || undefined} style={{ height: !full ? undefined : long && !open ? SHUT : full }}>
        <div ref={box}>
          {([['Hay nhất', f.good], ['Vướng', f.stuck], ['Muốn thêm', f.want]] as const).map(([l, t]) => t && <p key={l}><strong>{l}:</strong> {t}</p>)}
        </div>
      </div>
      {long && <button type="button" className="ch-link" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Thu gọn' : 'Xem hết'}</button>}
    </div>
  );
}
