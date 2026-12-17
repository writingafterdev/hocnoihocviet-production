'use client';

import { useEffect, useMemo, useState } from 'react';
import { CL } from '@/core/chain/constants';
import { CRITERION_STYLE } from '@/features/task2/grading/scoring';

interface Thing { crit: string; title: string; note: string; bad: string; good: string }
interface Saved { id: string; things: Thing[]; at: number }

/** Fired after a summary is saved to the profile, so an open writing screen reloads the list. */
export const RECAPS_CHANGED = 'recaps-changed';

const ORDER = ['tr', 'cc', 'lr', 'gra'];

/**
 * "Những thứ cần nhớ" under the prompt in the left panel, above the notes or the skeleton: what the student saved from earlier essays, in three layers.
 * One click opens the list of names, one more opens that note's example. Every essay is gathered; a note that came up
 * in several keeps its latest wording. Nothing is shown until the student has saved something.
 */
export function Remembered({ before = true }: { before?: boolean }) {
  const [items, setItems] = useState<Saved[]>([]);
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    const load = () => fetch('/api/me/recaps', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: { items: Saved[] }) => { if (live) setItems(d.items || []); }).catch(() => {});
    load();
    window.addEventListener(RECAPS_CHANGED, load);
    return () => { live = false; window.removeEventListener(RECAPS_CHANGED, load); };
  }, []);

  const things = useMemo(() => {
    const seen = new Set<string>();
    const out: Thing[] = [];
    for (const r of [...items].sort((a, b) => b.at - a.at)) for (const t of r.things) {
      const k = t.title.trim().toLowerCase();
      if (!k || seen.has(k)) continue;
      seen.add(k); out.push(t);
    }
    return out.sort((a, b) => ORDER.indexOf(a.crit) - ORDER.indexOf(b.crit));
  }, [items]);

  if (!things.length) return null;
  return (
    <div style={{ borderBottom: '1px solid ' + CL.ink1, display: 'flex', flexDirection: 'column', minHeight: 0, flexShrink: 0 }}>
      <button type="button" className="cl-btn" aria-expanded={open} onClick={() => setOpen(!open)}
        style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '12px 16px', border: 0, background: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: CL.sans, fontSize: 13.5, fontWeight: 600, color: CL.ink8 }}>
        <span style={{ flex: 1, lineHeight: 1.4 }}>{before ? 'Những thứ cần nhớ trước khi gửi bài' : 'Những thứ cần nhớ'}</span>
        <Chevron open={open} />
      </button>
      <div className="co-fold" data-open={open || undefined}>
        <div inert={!open} aria-hidden={!open} style={{ minHeight: 0, overflow: 'hidden' }}>
          <div className="cl-scroll" style={{ maxHeight: 280, overflowY: 'auto', padding: '0 16px 12px', display: 'flex', flexDirection: 'column', gap: 2 }}>
            {things.map((t) => {
              const on = pick === t.title, c = CRITERION_STYLE[t.crit] || CRITERION_STYLE.lr;
              return (
                <div key={t.title} style={{ display: 'flex', flexDirection: 'column' }}>
                  <button type="button" className="cl-btn" aria-expanded={on} onClick={() => setPick(on ? null : t.title)}
                    style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '8px 0', border: 0, background: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: CL.sans, fontSize: 13, color: CL.ink8 }}>
                    <span style={{ flexShrink: 0, borderRadius: 6, padding: '1px 6px', fontSize: 11, fontWeight: 700, background: c.soft, color: c.fg }}>{c.short}</span>
                    <span style={{ flex: 1, minWidth: 0, lineHeight: 1.4 }}>{t.title}</span>
                    <Chevron open={on} />
                  </button>
                  <div className="co-fold" data-open={on || undefined}>
                    <div inert={!on} aria-hidden={!on} style={{ minHeight: 0, overflow: 'hidden' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '2px 0 10px', fontFamily: CL.sans, fontSize: 13, lineHeight: 1.6 }}>
                        <span style={{ color: CL.ink5 }}>{t.note}</span>
                        {t.bad && <span style={{ color: CL.ink5 }}>✗ {t.bad}</span>}
                        {t.good && <span style={{ color: CL.ink8 }}>✓ {t.good}</span>}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden style={{ flexShrink: 0, color: CL.ink4, transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .3s cubic-bezier(.22,1,.36,1)' }}>
      <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
