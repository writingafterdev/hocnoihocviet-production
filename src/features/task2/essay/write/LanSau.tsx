import { useMemo, useState } from 'react';
import { errorType } from '@/lib/error-types';
import { ErrorExample } from '../../../errors/ErrorExample';
import { useErrorLibrary } from '../../../errors/library';
import { CL } from '../../chainlab/constants';
import type { Note } from './Marked';

interface Row { kind: string; n: number }

const btn = (on: boolean): React.CSSProperties => ({
  flexShrink: 0, height: 32, borderRadius: 8, padding: '0 12px', fontFamily: CL.sans, fontSize: 12.5, fontWeight: 600, cursor: 'pointer',
  border: '1px solid ' + (on ? '#DCE7F7' : 'rgba(0,0,0,.12)'), background: on ? '#DCE7F7' : '#fff', color: on ? '#2F62C4' : CL.ink,
});

/**
 * "Lần sau": at the top of a criterion's comments, the kinds of mistake this grading found there (how many, and the
 * general way to avoid each, not the excerpt), so the student leaves with a few habits to watch rather than a pile of comments.
 * "Lưu" files a kind in Thư viện lỗi (in the profile); "Lưu tất cả" files them all. `gid` names this grading, so saving twice changes nothing.
 */
export function LanSau({ notes, crit, gid }: { notes: Note[]; crit: string; gid: string }) {
  const lib = useErrorLibrary();
  const [shown, setShown] = useState(false);
  const rows: Row[] = useMemo(() => {
    const m = new Map<string, Row>();
    for (const { item } of notes) {
      // A thread counts the mistakes of this criterion among its reasons.
      for (const kind of item.reasons ? item.reasons.filter((x) => x.crit === crit).map((x) => x.kind) : [item.kind]) {
        if (!kind || !errorType(kind)) continue;
        const r = m.get(kind) || { kind, n: 0 };
        r.n++;
        m.set(kind, r);
      }
    }
    return [...m.values()].sort((a, b) => b.n - a.n);
  }, [notes, crit]);
  if (!rows.length) return null;

  const idOf = (r: Row) => gid + ':' + r.kind;
  const saved = new Set((lib.items || []).map((x) => x.id));
  const ready = lib.items !== null;
  const open = rows.filter((r) => !saved.has(idOf(r)));
  const toRow = (r: Row) => ({ id: idOf(r), kind: r.kind, n: r.n, bad: '', good: '' });

  return (
    <section aria-label="Lần sau" style={{ flexShrink: 0, borderRadius: 12, background: CL.panel, padding: '0 16px', fontFamily: CL.sans }}>
      <button type="button" aria-expanded={shown} onClick={() => setShown(!shown)}
        style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', height: 44, padding: 0, border: 0, background: 'none', cursor: 'pointer', fontFamily: CL.sans, textAlign: 'left' }}>
        <span style={{ flex: 1, fontSize: 14, fontWeight: 700, color: CL.ink }}>Ghi nhớ cho lần sau</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={CL.ink} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: shown ? 'rotate(180deg)' : 'none', transition: 'transform .3s cubic-bezier(.22,1,.36,1)' }}><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {/* Slides open and closed (the app's .co-fold); closed, it is out of the tab order and hidden from screen readers. */}
      <div className="co-fold" data-open={shown ? '' : undefined}>
        <div inert={!shown} aria-hidden={!shown} style={{ minHeight: 0, overflow: 'hidden' }}>
      {rows.length > 1 && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', paddingBottom: 6 }}>
          <button type="button" className="cl-btn" disabled={!ready || !open.length} onClick={() => lib.save(open.map(toRow), crit)} style={btn(!open.length)}>{open.length ? 'Lưu tất cả' : 'Đã lưu hết'}</button>
        </div>
      )}
      {rows.map((r) => {
        const on = saved.has(idOf(r));
        return (
          <div key={r.kind} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '8px 0', borderTop: '1px solid #DCE7F7' }}>
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
              <span style={{ fontSize: 13.5, fontWeight: 600, color: CL.ink }}>{errorType(r.kind)!.name} <span style={{ fontWeight: 500, color: CL.ink5 }}>×{r.n}</span></span>
              <span style={{ fontSize: 13, lineHeight: 1.55, color: CL.ink6 }}>{errorType(r.kind)!.rule}</span>
              <ErrorExample text={errorType(r.kind)!.example} />
            </div>
            <button type="button" className="cl-btn" disabled={!ready} onClick={() => (on ? lib.remove([idOf(r)]) : lib.save([toRow(r)], crit))} style={btn(on)}>{on ? 'Đã lưu' : 'Lưu'}</button>
          </div>
        );
      })}
      {lib.failed && <p role="alert" style={{ margin: '0 0 8px', fontSize: 12, color: CL.redText }}>Chưa lưu được. Thử lại nhé.</p>}
          <div style={{ height: 6 }} />
        </div>
      </div>
    </section>
  );
}
