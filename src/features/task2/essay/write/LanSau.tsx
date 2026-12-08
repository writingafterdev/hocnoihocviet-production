import { useMemo } from 'react';
import { errorType } from '@/lib/error-types';
import { useErrorLibrary } from '../../../errors/library';
import { CL } from '../../chainlab/constants';
import type { Note } from './Marked';

const EG_BAD = 90, EG_GOOD = 140;

interface Row { kind: string; n: number; bad: string; good: string }

const btn = (on: boolean): React.CSSProperties => ({
  flexShrink: 0, height: 32, borderRadius: 8, padding: '0 12px', fontFamily: CL.sans, fontSize: 12.5, fontWeight: 600, cursor: 'pointer',
  border: '1px solid ' + (on ? '#DCE7F7' : 'rgba(0,0,0,.12)'), background: on ? '#DCE7F7' : '#fff', color: on ? '#2F62C4' : CL.ink,
});

/**
 * "Lần sau": at the top of a criterion's comments, the kinds of mistake this grading found there (how many, and one
 * example as the words and their fix), so the student leaves with a few habits to watch rather than a pile of comments.
 * "Lưu" files a kind in Thư viện lỗi (in the profile); "Lưu tất cả" files them all. `gid` names this grading, so saving twice changes nothing.
 */
export function LanSau({ notes, crit, gid }: { notes: Note[]; crit: string; gid: string }) {
  const lib = useErrorLibrary();
  const rows: Row[] = useMemo(() => {
    const m = new Map<string, Row>();
    for (const { item } of notes) {
      if (!item.kind || !errorType(item.kind)) continue;
      const r = m.get(item.kind) || { kind: item.kind, n: 0, bad: '', good: '' };
      r.n++;
      // The example is the shortest fix that stays short: a whole rewritten paragraph would bury the habit.
      if (item.fix && item.quote && item.quote.length <= EG_BAD && item.fix.length <= EG_GOOD && (!r.good || item.quote.length < r.bad.length)) { r.bad = item.quote; r.good = item.fix; }
      m.set(item.kind, r);
    }
    return [...m.values()].sort((a, b) => b.n - a.n);
  }, [notes]);
  if (!rows.length) return null;

  const idOf = (r: Row) => gid + ':' + r.kind;
  const saved = new Set((lib.items || []).map((x) => x.id));
  const ready = lib.items !== null;
  const open = rows.filter((r) => !saved.has(idOf(r)));
  const toRow = (r: Row) => ({ id: idOf(r), kind: r.kind, n: r.n, bad: r.bad, good: r.good });

  return (
    <section aria-label="Lần sau" style={{ flexShrink: 0, borderRadius: 12, background: CL.panel, padding: '12px 16px 6px', fontFamily: CL.sans }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
        <span style={{ flex: 1, fontSize: 14, fontWeight: 700, color: CL.ink }}>Lần sau</span>
        {rows.length > 1 && <button type="button" className="cl-btn" disabled={!ready || !open.length} onClick={() => lib.save(open.map(toRow), crit)} style={btn(!open.length)}>{open.length ? 'Lưu tất cả' : 'Đã lưu hết'}</button>}
      </div>
      {rows.map((r) => {
        const on = saved.has(idOf(r));
        return (
          <div key={r.kind} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '8px 0', borderTop: '1px solid #DCE7F7' }}>
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
              <span style={{ fontSize: 13.5, fontWeight: 600, color: CL.ink }}>{errorType(r.kind)!.name} <span style={{ fontWeight: 500, color: CL.ink5 }}>×{r.n}</span></span>
              {r.good && <span style={{ fontSize: 13, lineHeight: 1.6, color: CL.ink5 }}>{r.bad} <span style={{ color: CL.ink4 }}>→</span> <span style={{ color: CL.ink }}>{r.good}</span></span>}
            </div>
            <button type="button" className="cl-btn" disabled={!ready} onClick={() => (on ? lib.remove([idOf(r)]) : lib.save([toRow(r)], crit))} style={btn(on)}>{on ? 'Đã lưu' : 'Lưu'}</button>
          </div>
        );
      })}
      {lib.failed && <p role="alert" style={{ margin: '0 0 8px', fontSize: 12, color: CL.redText }}>Chưa lưu được. Thử lại nhé.</p>}
    </section>
  );
}
