'use client';

import { useState } from 'react';
import { CL } from '@/core/chain/constants';
import type { EssayReview } from '@/features/task2/grading/scoring';
import { CRITERION_STYLE } from '@/features/task2/grading/scoring';
import { LAYERS } from '@/features/task2/grading/layers';

type Cascade = NonNullable<EssayReview['cascade']>;

/**
 * Inside a criterion's tab (Chấm theo 5 tầng): the layers of that tab in order, each ticked once it is done, the one being worked on open, and the
 * short congratulation for the layers the last grading finished.
 */
export function LayerSteps({ cascade, tab }: { cascade: Cascade; tab: 'tr' | 'cc' | 'lg' }) {
  const mine = LAYERS.filter((l) => l.tab === tab);
  const st = CRITERION_STYLE[tab === 'lg' ? 'lr' : tab];
  const fresh = mine.filter((l) => cascade.news.includes(l.n));
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div style={{ padding: '14px 18px 16px', display: 'flex', flexDirection: 'column', gap: 10, fontFamily: CL.sans, fontSize: 13, lineHeight: 1.55, color: CL.ink7 }}>
      {fresh.map((l) => (
        <div key={l.n} style={{ display: 'flex', alignItems: 'center', gap: 12, borderRadius: 10, background: CL.mintSoft, padding: '10px 12px' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/illustrations/person-in-a-star-costume-running-happily-success-outstanding-employee-reward.svg" alt="" style={{ width: 44, height: 44, flexShrink: 0, objectFit: 'contain' }} />
          <span style={{ color: CL.greenText, fontWeight: 600 }}>{l.praise}</span>
        </div>
      ))}
      {mine.map((l) => {
        const done = cascade.done.includes(l.n), now = !done && cascade.layer === l.n;
        return (
          <div key={l.n} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, opacity: done || now ? 1 : 0.55 }}>
            <span aria-hidden="true" style={{ flexShrink: 0, width: 22, height: 22, borderRadius: 7, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, background: done ? '#DDF2E3' : now ? st.soft : CL.ink1, color: done ? '#276B3E' : now ? st.fg : CL.ink5 }}>
              {done
                ? <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M2.5 6.2 5 8.6 9.5 3.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                : l.n > 3 && tab === 'cc' ? 4 : l.n}
            </span>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
              <b style={{ fontWeight: 600, color: now ? CL.ink : done ? '#276B3E' : CL.ink6 }}>{l.title}</b>
              {done && <span style={{ fontSize: 12.5, color: CL.ink6 }}>{l.ticks}</span>}
              {done && (cascade.notes?.[l.n]?.length || 0) > 0 && (
                <>
                  <button type="button" className="cl-btn" aria-expanded={open === l.n} onClick={() => setOpen(open === l.n ? null : l.n)} style={{ alignSelf: 'flex-start', padding: 0, fontSize: 12.5, textDecoration: 'underline', color: CL.ink6 }}>
                    {open === l.n ? 'Ẩn' : 'Xem'} {cascade.notes![l.n].length} nhận xét đã sửa
                  </button>
                  <div className="co-fold" data-open={open === l.n ? '' : undefined}>
                    <div inert={open !== l.n} aria-hidden={open !== l.n} style={{ minHeight: 0, overflow: 'hidden' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 4 }}>
                        {cascade.notes![l.n].map((n, k) => (
                          <div key={k} style={{ borderRadius: 8, background: CL.panel, padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 2 }}>
                            {n.label && <b style={{ fontWeight: 600, fontSize: 12.5, color: CL.ink }}>{n.label}</b>}
                            <span style={{ fontSize: 12.5, color: CL.ink7 }}>{n.text}</span>
                            {n.before && n.after && (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 4, fontSize: 12.5 }}>
                                <span style={{ color: '#B33A1A' }}>✗ {n.before}</span>
                                <span style={{ color: '#276B3E' }}>✓ {n.after}</span>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              )}
              {now && <span style={{ fontSize: 12.5, color: CL.ink6 }}>{l.about}</span>}
            </span>
          </div>
        );
      })}
    </div>
  );
}
