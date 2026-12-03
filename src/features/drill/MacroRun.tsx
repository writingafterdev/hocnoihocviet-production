'use client';

import { findMacro, nextMacro, SECTION_COLOR, type Box, type Macro } from '@/content/macros';
import { ProBeam } from '@/components/ui/pro-beam';
import { CL } from '../task2/chainlab/constants';
import { ClIcon, ClLabel, toolbarBtn } from '../task2/chainlab/ui/primitives';
import { primaryBtn } from '../task2/coach/ui';

/** A macro's code in its section's colours (A tomato, B blue, C green). */
export function MacroChip({ m, size = 12 }: { m: Pick<Macro, 'code' | 'section'>; size?: number }) {
  const c = SECTION_COLOR[m.section];
  return <span style={{ flexShrink: 0, borderRadius: 5, padding: '3px 7px', background: c.bg, color: c.fg, fontFamily: CL.sans, fontSize: size, fontWeight: 700 }}>{m.code}</span>;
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

/** "Mạch của missbacxiu": her chain as she drew it, box by box, in the left column after Kiểm tra to compare with the student's. */
export function HersChain({ boxes }: { boxes: Box[] }) {
  return (
    <section className="co-rise co-hers cl-scroll" style={{ alignSelf: 'flex-start', maxHeight: '100%', boxSizing: 'border-box', borderRadius: 12, background: '#F7F9FD', border: '1px solid #DCE7F7', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <ClLabel>Mạch của missbacxiu</ClLabel>
      <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column' }}>
        {boxes.map(([en, vi], k) => (
          <li key={k} style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
            {k > 0 && <span aria-hidden="true" style={{ margin: '3px 0 3px 7px', color: '#77A1DD', fontSize: 12, lineHeight: 1 }}>↓</span>}
            <span style={{ fontFamily: CL.sans, fontSize: 14, fontWeight: 500, lineHeight: 1.45, color: CL.ink }}>{en}</span>
            <span style={{ fontFamily: CL.sans, fontSize: 12.5, lineHeight: 1.45, color: CL.ink5 }}>{vi}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** After the last chain of a macro: congratulations, the next macro, and a way back to her chart. */
export function RunDone({ code, total, onNext, onReread, onLibrary }: { code: string; total: number; onNext: (code: string) => void; onReread: () => void; onLibrary: () => void }) {
  const m = findMacro(code), next = nextMacro(code);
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
          <button type="button" className="cl-btn" onClick={onReread} style={toolbarBtn(false)}>Đọc lại {m.code}</button>
          {next
            ? <ProBeam><button type="button" className="cl-btn cl-primary" onClick={() => onNext(next.code)} style={primaryBtn}>Cùng học chain tiếp theo nào<ClIcon name="right" size={13} /></button></ProBeam>
            : <button type="button" className="cl-btn cl-primary" onClick={onLibrary} style={primaryBtn}>Về thư viện</button>}
        </div>
      </div>
    </div>
  );
}
