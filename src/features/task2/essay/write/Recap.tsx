import { CL } from '@/core/chain/constants';
import type { EssayState } from '../../../attempts/store';
import type { EssayReview } from '@/features/task2/grading/scoring';

export interface RecapThing { crit: 'tr' | 'cc' | 'lr' | 'gra'; title: string; note: string; bad: string; good: string }
export type RecapData = { at: number; saved?: boolean; things: RecapThing[] };
export interface RecapNote { crit: string; label: string; text: string; quote: string; fix: string; times: number }

const CHIP: Record<string, { bg: string; fg: string; name: string }> = {
  tr: { bg: '#F8DDD8', fg: '#B33A1A', name: 'TR' }, cc: { bg: '#E1E9F8', fg: '#2F62C4', name: 'CC' },
  lr: { bg: '#DDEFD8', fg: '#2D6E1E', name: 'LR' }, gra: { bg: '#E6E0F5', fg: '#4B3A9A', name: 'GRA' },
};

/**
 * Every comment of every grading of this essay (the earlier ones kept in `history`, and the latest when it carries comments),
 * with the same kind of mistake in the same criterion counted once and `times` saying how often it came back.
 */
export function recapNotes(history: EssayState['history'], review: EssayReview | null | undefined): RecapNote[] {
  const m = new Map<string, RecapNote>();
  const add = (crit: string, label: string, text: string, quote: string, fix: string) => {
    if (!label && !text) return;
    const key = crit + '|' + (label || text).toLowerCase();
    const n = m.get(key);
    if (n) { n.times++; if (!n.fix && fix) { n.fix = fix; n.quote = quote; } } else m.set(key, { crit, label, text, quote, fix, times: 1 });
  };
  for (const h of history || []) for (const c of h.comments) add(c.crit, c.label, c.text, c.quote, c.fix);
  // Chấm theo 5 tầng: the comments each layer had (layers 1–3 are Task Response, 4 Coherence, 5 vocabulary and grammar), with the sentence before and after.
  for (const [layer, list] of Object.entries(review?.cascade?.notes || {})) for (const n of list) add(+layer <= 3 ? 'tr' : +layer === 4 ? 'cc' : 'lr', n.label, n.text, n.before || '', n.after || '');
  if (review && review.source === 'ai' && !review.partial && !review.failed) for (const g of review.groups) for (const it of g.items) add(g.id, it.label || '', it.text, it.quote || '', it.hidden ? '' : it.fix || '');
  return [...m.values()].sort((a, b) => b.times - a.times);
}

/** "Tổng hợp những thứ cần nhớ": what the comments of all the gradings come down to, as a short list to take to the next essay. */
export function Recap({ data, saving, failed, onSave }: { data: RecapData; saving: boolean; failed: boolean; onSave: () => void }) {
  return (
    <section aria-label="Những thứ cần nhớ" style={{ flexShrink: 0, borderRadius: 12, background: CL.panel, padding: '14px 16px 6px', fontFamily: CL.sans }}>
      <h3 style={{ margin: '0 0 4px', fontSize: 15, fontWeight: 700, color: CL.ink }}>Những thứ cần nhớ</h3>
      {data.things.map((t, i) => {
        const c = CHIP[t.crit] || CHIP.lr;
        return (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 5, padding: '12px 0', borderTop: i ? '1px solid #DCE7F7' : 'none' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
              <span style={{ flexShrink: 0, marginTop: 2, borderRadius: 6, padding: '1px 7px', fontSize: 11.5, fontWeight: 700, background: c.bg, color: c.fg }}>{c.name}</span>
              <span style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.45, color: CL.ink }}>{t.title}</span>
            </div>
            <span style={{ fontSize: 13.5, lineHeight: 1.6, color: CL.ink6 }}>{t.note}</span>
            {(t.bad || t.good) && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: 13, lineHeight: 1.55 }}>
                {t.bad && <span style={{ color: '#737373' }}>✗ {t.bad}</span>}
                {t.good && <span style={{ color: '#171717' }}>✓ {t.good}</span>}
              </div>
            )}
          </div>
        );
      })}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0 8px', borderTop: '1px solid #DCE7F7' }}>
        <button type="button" className="cl-btn" disabled={saving || data.saved} onClick={onSave} style={{ flex: 1, padding: '9px 14px', borderRadius: 8, background: '#fff', border: '1px solid #DCE7F7', color: data.saved ? CL.ink6 : CL.yellowText, fontWeight: 600, fontSize: 13 }}>
          {data.saved ? 'Đã lưu vào hồ sơ' : saving ? 'Đang lưu…' : 'Lưu vào hồ sơ'}
        </button>
        {failed && <span role="alert" style={{ fontSize: 12, color: CL.redText }}>Chưa lưu được. Thử lại nhé.</span>}
      </div>
    </section>
  );
}
