'use client';

import { useState } from 'react';
import { CL } from '@/core/chain/constants';
import type { EssayReview } from '@/features/task2/grading/scoring';
import { CRITERION_STYLE } from '@/features/task2/grading/scoring';
import { LAYER_COUNT, LAYERS, tabOfLayer } from '@/features/task2/grading/layers';

type Cascade = NonNullable<EssayReview['cascade']>;

type Note = NonNullable<Cascade['notes']>[number][number];
/** How many words are new: the congratulation shows the biggest changes, not "coke → Coke". */
const changed = (n: Note) => { const was = new Set((n.before || '').toLowerCase().split(/\W+/)); return (n.after || '').toLowerCase().split(/\W+/).filter((w) => w && !was.has(w)).length; };
/** "Kiểm tra" says why the new words are better, except when code passed them. */
const whyOf = (n: Note) => (n.why && !/^Đã (sửa đúng|bỏ câu|sửa xong)/.test(n.why) ? n.why : '');
const Pair = ({ n }: { n: Note }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12.5 }}>
    <span style={{ color: '#B33A1A' }}>✗ {n.before}</span>
    <span style={{ color: '#276B3E' }}>✓ {n.after}</span>
    {whyOf(n) && <span style={{ color: CL.ink7 }}>{whyOf(n)}</span>}
  </div>
);


/**
 * Inside a criterion's tab (Chấm theo 5 tầng): the layers of that tab in order, each ticked once it is done, the one being worked on open, and the
 * short congratulation for the layers just finished, with the sentences before and after so the student sees what changed.
 */
export function LayerSteps({ cascade, tab, listed }: { cascade: Cascade; tab: 'tr' | 'cc' | 'lg'; /** The changes are in the essay already. */ listed?: boolean }) {
  const mine = LAYERS.filter((l) => l.tab === tab);
  const st = CRITERION_STYLE[tab === 'lg' ? 'lr' : tab];
  // Shown where the student is now: the ideas may have just been finished while the Coherence tab is open.
  const fresh = (tabOfLayer(Math.min(cascade.layer, LAYER_COUNT)) === tab ? LAYERS : mine).filter((l) => cascade.news.includes(l.n));
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div style={{ padding: '14px 18px 16px', display: 'flex', flexDirection: 'column', gap: 10, fontFamily: CL.sans, fontSize: 13, lineHeight: 1.55, color: CL.ink7 }}>
      {fresh.map((l) => (
        <div key={l.n} style={{ borderRadius: 10, background: CL.mintSoft, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/illustrations/person-in-a-star-costume-running-happily-success-outstanding-employee-reward.svg" alt="" style={{ width: 44, height: 44, flexShrink: 0, objectFit: 'contain' }} />
          <span style={{ color: CL.greenText, fontWeight: 600 }}>{l.praise}</span>
        </div>
        {!listed && (cascade.notes?.[l.n] || []).filter((n) => n.before && n.after).sort((a, b) => changed(b) - changed(a)).slice(0, 3).map((n, k) => <Pair key={k} n={n} />)}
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
              {done && <span style={{ fontSize: 12.5, color: CL.ink6 }}>{listed ? 'Chỗ đã đổi nằm ngay trong bài: chữ cũ gạch đỏ, chữ mới màu xanh.' : l.ticks}</span>}
              {done && !listed && (cascade.notes?.[l.n]?.length || 0) > 0 && (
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
                              <div style={{ marginTop: 4 }}><Pair n={n} /></div>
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
