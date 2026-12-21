'use client';

import { useState, type ReactNode } from 'react';

/** On a phone the part inside is a dropdown, closed to start with; on a laptop it is just shown (see .ws-fold in globals.css). */
export function PhoneFold({ label, closeOn, peek, children }: { label: string; /** Stays in view while the dropdown is closed (phone only). */ peek?: ReactNode; /** When this changes (another part was picked inside), the dropdown slides shut. */ closeOn?: string | number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(closeOn);
  if (seen !== closeOn) { setSeen(closeOn); setOpen(false); }
  return (
    <div className="ws-fold" data-open={open || undefined}>
      <button type="button" className="cl-btn ws-fold-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>{label}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .3s' }}><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {peek && <div className="ws-fold-peek" inert={open}><div><div>{peek}</div></div></div>}
      <div className="ws-fold-body"><div className="ws-fold-in">{children}</div></div>
    </div>
  );
}

/** The filters beside a list: on a phone, one "Lọc" row that slides open above it (see .fl-in in globals.css). */
export const FilterFold = ({ children }: { children: ReactNode }) => <PhoneFold label="Lọc"><div className="fl-in">{children}</div></PhoneFold>;
