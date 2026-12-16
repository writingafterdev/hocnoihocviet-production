'use client';

import { useEffect, useRef, useState } from 'react';
import { loadAllowance, useMeters, type Meters } from './allowance';

/**
 * The usage ring in the header, for free accounts: one small ring with the total used. Click it and the card folds open with three bars:
 * the total (two colours, each kind taking half of it), the shared pool of small jobs ("Hỗ trợ viết") and the grading ("Chấm bài").
 * Only percentages and when each starts again, never requests or money. Pro and admins have no limits, so nothing shows.
 */
const POOL_COLOR = '#77A1DD', GRADE_COLOR = '#2F62C4';
const DAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

/** "Đặt lại sau 2 giờ 46 phút" inside a day, else "Đặt lại Thứ Hai 0:00" (Vietnam time). */
export function resetText(at: number) {
  const ms = at - Date.now();
  if (ms <= 0) return 'Sắp đặt lại';
  if (ms < 24 * 3600_000) {
    const m = Math.max(1, Math.ceil(ms / 60_000)), h = Math.floor(m / 60);
    return 'Đặt lại sau ' + (h ? h + ' giờ' + (m % 60 ? ' ' + (m % 60) + ' phút' : '') : m + ' phút');
  }
  return 'Đặt lại ' + DAYS[new Date(at + 7 * 3600_000).getUTCDay()] + ' 0:00';
}

/** The tighter of the day and the week: its percentage and when it starts again. */
function tighter(w: { day: number; week: number }, at: Meters['resets'], preferWeek: boolean) {
  const useDay = preferWeek ? w.day > w.week : w.day >= w.week;
  return useDay ? { pct: w.day, reset: at.day } : { pct: w.week, reset: at.week };
}

export function UsageRing() {
  const m = useMeters();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const reload = async () => { setLoading(true); await loadAllowance(); setLoading(false); };
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  if (!m) return null;

  const pool = m.pool ? tighter(m.pool, m.resets, false) : null;
  const grade = m.money ? tighter(m.money, m.resets, true) : null;
  const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n)));
  const p = clamp(pool?.pct ?? 0), g = clamp(grade?.pct ?? 0);
  // Each kind takes half of the total bar; with one kind only, that one takes all of it.
  const shares = pool && grade ? [0.5, 0.5] : [pool ? 1 : 0, grade ? 1 : 0];
  const poolPart = p * shares[0], gradePart = g * shares[1];
  const total = clamp(poolPart + gradePart);
  const worst = Math.max(pool ? p : 0, grade ? g : 0);
  const tone = worst >= 95 ? '#FF5C33' : worst >= 80 ? '#FFC73C' : GRADE_COLOR;

  const R = 11, C = 2 * Math.PI * R;
  const label: React.CSSProperties = { fontSize: 13.5, fontWeight: 600, color: '#171717' };
  const when: React.CSSProperties = { fontSize: 12, color: '#A3A3A3', whiteSpace: 'nowrap' };
  const pct: React.CSSProperties = { fontSize: 13.5, fontWeight: 600, color: '#171717', minWidth: 38, textAlign: 'right', fontVariantNumeric: 'tabular-nums' };
  const track: React.CSSProperties = { display: 'flex', height: 6, marginTop: 7, borderRadius: 9999, background: '#EDEDED', overflow: 'hidden' };
  const seg = (w: number, color: string): React.CSSProperties => ({ width: w + '%', height: '100%', background: color, flexShrink: 0, transition: 'width .5s cubic-bezier(.22,1,.36,1)' });
  const row = (name: string, at: number | null, value: number, color: string) => (
    <div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
        <span style={{ ...label, flex: 1, minWidth: 0 }}>{name}</span>
        {at != null && <span style={when}>{resetText(at)}</span>}
        <span style={pct}>{value}%</span>
      </div>
      <div style={track}><div style={seg(value, color)} /></div>
    </div>
  );

  return (
    <div ref={ref} style={{ position: 'relative', fontFamily: 'var(--font-sans)' }}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={'Hạn mức sử dụng, đã dùng ' + total + '%'} className="cl-rv" style={{ width: 32, height: 32, padding: 0, border: 'none', background: 'transparent', borderRadius: 8, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <svg width="26" height="26" viewBox="0 0 28 28" aria-hidden="true">
          <circle cx="14" cy="14" r={R} fill="none" stroke="#E8E8E8" strokeWidth="3.5" />
          <circle cx="14" cy="14" r={R} fill="none" stroke={tone} strokeWidth="3.5" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - total / 100)} transform="rotate(-90 14 14)" style={{ transition: 'stroke-dashoffset .5s cubic-bezier(.22,1,.36,1), stroke .3s ease' }} />
        </svg>
      </button>
      {/* Always mounted: the card slides open and closed (height and fade). */}
      <div className="co-fold" data-open={open || undefined} aria-hidden={!open} style={{ position: 'absolute', right: 0, top: 'calc(100% + 8px)', width: 320, zIndex: 60, pointerEvents: open ? 'auto' : 'none', filter: 'drop-shadow(0 8px 24px rgba(0,0,0,0.10))' }}>
        <div style={{ minHeight: 0, overflow: 'hidden', borderRadius: 10 }}>
          <div style={{ padding: '14px 16px 16px', borderRadius: 10, border: '1px solid #E5E5E5', background: '#fff', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, height: 24 }}>
                <span style={label}>Tổng</span>
                <button type="button" onClick={reload} disabled={loading} aria-label="Tải lại hạn mức" tabIndex={open ? 0 : -1} className="cl-rv" style={{ width: 24, height: 24, padding: 0, border: 'none', background: 'none', borderRadius: 6, color: '#737373', cursor: loading ? 'default' : 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ opacity: loading ? 0.45 : 1 }}><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" /><path d="M8 16H3v5" /></svg>
                </button>
                <span style={{ flex: 1 }} />
                <span style={pct}>{total}%</span>
              </div>
              <div style={track}>
                <div style={seg(poolPart, POOL_COLOR)} title="Hỗ trợ viết" />
                <div style={seg(gradePart, GRADE_COLOR)} title="Chấm bài" />
              </div>
            </div>
            <div style={{ height: 1, background: '#F0F0F0' }} />
            {pool && row('Hỗ trợ viết', pool.reset, p, POOL_COLOR)}
            {grade && row('Chấm bài', grade.reset, g, GRADE_COLOR)}
          </div>
        </div>
      </div>
    </div>
  );
}
