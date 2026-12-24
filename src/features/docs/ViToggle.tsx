'use client';

import { useEffect, useState } from 'react';

const KEY = 'md-vi';

/** "Hiện tiếng Việt": shows missbacxiu's Vietnamese under every box (sets <html data-md-vi>), remembered on this device. */
export function ViToggle() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    try { if (localStorage.getItem(KEY) === '1') setOn(true); } catch { /* no storage */ }
  }, []);
  useEffect(() => {
    document.documentElement.toggleAttribute('data-md-vi', on);
    return () => document.documentElement.removeAttribute('data-md-vi');
  }, [on]);
  const flip = () => { const v = !on; setOn(v); try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* no storage */ } };
  return (
    <button type="button" data-tour="docs-vi" onClick={flip} aria-pressed={on}
      style={{ height: 36, display: 'inline-flex', alignItems: 'center', gap: 10, padding: '0 12px', borderRadius: 8, border: '1px solid #E5E5E5', background: '#fff', fontFamily: 'inherit', fontSize: 14, fontWeight: 500, color: '#171717', cursor: 'pointer', whiteSpace: 'nowrap' }}>
      <span aria-hidden="true" style={{ width: 30, height: 18, borderRadius: 9, padding: 2, boxSizing: 'border-box', display: 'flex', justifyContent: on ? 'flex-end' : 'flex-start', background: on ? '#2F62C4' : '#D4D4D4', transition: 'background .2s' }}>
        <span style={{ width: 14, height: 14, borderRadius: 7, background: '#fff' }} />
      </span>
      Hiện tiếng Việt
    </button>
  );
}
