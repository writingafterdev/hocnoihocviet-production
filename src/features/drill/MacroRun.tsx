'use client';

import { findGroup, nextGroup, SECTION_COLOR, type Macro } from '@/content/macros';
import { ProBeam } from '@/components/ui/pro-beam';
import { CL } from '@/core/chain/constants';
import { ClIcon, toolbarBtn } from '@/features/shared/chain/primitives';
import { primaryBtn } from '@/features/task2/chain-coach/ui';

/** A macro's code in its section's colours (A tomato, B blue, C green). */
export function MacroChip({ m, size = 12 }: { m: Pick<Macro, 'code' | 'section'>; size?: number }) {
  const c = SECTION_COLOR[m.section];
  return <span className="tb-chip" style={{ flexShrink: 0, borderRadius: 5, padding: '3px 7px', background: c.bg, color: c.fg, fontFamily: CL.sans, fontSize: size, fontWeight: 700 }}>{m.code}</span>;
}

/** Where the student is in a macro's run: a thin bar and "Mạch 2/3". */
export function RunProgress({ at, total }: { at: number; total: number }) {
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <span aria-hidden="true" style={{ width: 120, height: 6, borderRadius: 3, background: CL.ink1, overflow: 'hidden' }}>
        <span style={{ display: 'block', height: '100%', width: (100 * at) / total + '%', borderRadius: 3, background: '#2F62C4', transition: 'width .5s cubic-bezier(.16,1,.3,1)' }} />
      </span>
      <span style={{ fontFamily: CL.sans, fontSize: 13, fontWeight: 600, color: CL.ink7, fontVariantNumeric: 'tabular-nums' }}>Mạch {at}/{total}</span>
    </span>
  );
}

/** After the last chain of a macro: congratulations, the next macro, and a way back to her chart. */
export function RunDone({ code, total, onNext, onReread, onLibrary }: { code: string; total: number; onNext: (code: string) => void; onReread?: () => void; onLibrary: () => void }) {
  const m = findGroup(code), next = nextGroup(code);
  if (!m) return null;
  return (
    <div className="co-rise" style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', justifyContent: 'center', padding: '32px 16px' }}>
      <div style={{ width: '100%', maxWidth: 520, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, textAlign: 'center' }}>
        <div style={{ width: 132, height: 132, borderRadius: 16, background: '#EEF3FC', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <img src="/illustrations/man-jumping-out-of-congratulation-or-invitation-letter.svg" alt="" style={{ width: 116, height: 116, objectFit: 'contain', mixBlendMode: 'multiply' }} />
        </div>
        <h1 style={{ margin: 0, fontFamily: CL.sans, fontSize: 28, fontWeight: 600, letterSpacing: '-0.01em', color: CL.ink }}>Chúc mừng bạn!</h1>
        <p style={{ margin: 0, fontFamily: CL.sans, fontSize: 15, lineHeight: 1.6, color: CL.ink7 }}>Bạn đã luyện xong cả {total} mạch của {m.code} · {m.title}.</p>
        <RunProgress at={total} total={total} />
        {next && (
          <button type="button" onClick={() => onNext(next.code)} className="pl-card" style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', textAlign: 'left', font: 'inherit', cursor: 'pointer', border: 'none', borderRadius: 12, background: '#fff', boxShadow: '0 0 0 1px rgba(0,0,0,0.1), 0 1px 2px rgba(0,0,0,0.05)' }}>
            <MacroChip m={next} />
            <span style={{ flex: 1, minWidth: 0, fontFamily: CL.sans, fontSize: 14.5, fontWeight: 600, color: CL.ink, lineHeight: 1.4 }}>{next.title}</span>
            <ClIcon name="right" size={13} />
          </button>
        )}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          {onReread && <button type="button" className="cl-btn" onClick={onReread} style={toolbarBtn(false)}>Đọc lại {m.code}</button>}
          {next
            ? <ProBeam><button type="button" className="cl-btn cl-primary" onClick={() => onNext(next.code)} style={primaryBtn}>Cùng học chain tiếp theo nào<ClIcon name="right" size={13} /></button></ProBeam>
            : <button type="button" className="cl-btn cl-primary" onClick={onLibrary} style={primaryBtn}>Về thư viện</button>}
        </div>
      </div>
    </div>
  );
}
