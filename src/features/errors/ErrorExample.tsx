'use client';

import { useState } from 'react';

const bold = (line: string) => line.split(/\*\*(.+?)\*\*/g).map((p, i) => (i % 2 ? <b key={i} style={{ fontWeight: 700 }}>{p}</b> : p));

/** An error type's example behind a dropdown ("Ví dụ"): ✗ lines in grey, ✓ lines in black, **bold** for the words to look at. */
export function ErrorExample({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ fontSize: 13, lineHeight: 1.55 }}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: 0, border: 0, background: 'none', cursor: 'pointer', font: 'inherit', fontWeight: 600, color: '#2F62C4' }}>
        Ví dụ
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: open ? 'rotate(180deg)' : undefined }}><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && (
        <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {text.split('\n').map((l, i) => <span key={i} style={{ color: l.startsWith('✗') ? '#737373' : l.startsWith('✓') ? '#171717' : '#525252' }}>{bold(l)}</span>)}
        </div>
      )}
    </div>
  );
}
