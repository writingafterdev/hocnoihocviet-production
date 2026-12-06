import type { CSSProperties, ReactNode } from 'react';
import { CL, CL_KIND_STYLE } from '../constants';
import { keyTerms } from '../../essay/key-terms';

const ICON_PATHS: Record<string, ReactNode> = {
  chev: <path d="M6 9l6 6 6-6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />,
  left: <path d="M19 12H5M11 6l-6 6 6 6" />,
  right: <path d="M5 12h14M13 6l6 6-6 6" />,
  fork: <path d="M6 3v6a6 6 0 006 6h0a6 6 0 006-6V3M12 15v6" />,
  check: <path d="M5 12l5 5 9-10" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  bookmark: <path d="M6 3h12v18l-6-4.5L6 21z" />,
  edit: <path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" />,
};

export type IconName = 'grip' | keyof typeof ICON_PATHS;

/** Workbench icon set (matches the prototype's hand-tuned paths). */
export function ClIcon({ name, size = 14, color = 'currentColor' }: { name: IconName; size?: number; color?: string }) {
  const p = name === 'grip'
    ? <g fill={color} stroke="none"><circle cx="9" cy="6" r="1.4" /><circle cx="15" cy="6" r="1.4" /><circle cx="9" cy="12" r="1.4" /><circle cx="15" cy="12" r="1.4" /><circle cx="9" cy="18" r="1.4" /><circle cx="15" cy="18" r="1.4" /></g>
    : ICON_PATHS[name];
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }} aria-hidden="true">{p}</svg>;
}

/** Small uppercase tracked label. */
export function ClLabel({ children, color = CL.ink5, style }: { children: ReactNode; color?: string; style?: CSSProperties }) {
  return <span style={{ fontFamily: CL.sans, fontSize: 12, fontWeight: 500, color, ...style }}>{children}</span>;
}

/**
 * The essay question as a reference beside the work, the same on every screen, in the Cambridge exam-paper style: a thin
 * square box with the question in bold italics. `style` goes on the outer wrapper (its padding, a divider).
 */
export function PromptText({ text, reqs, style }: { text: string; reqs?: string[]; style?: CSSProperties }) {
  // The words that decide what the question really asks get a soft band, and under the question a short note each.
  const terms = keyTerms(text, reqs);
  const parts: ReactNode[] = [];
  let at = 0;
  terms.forEach((t, k) => {
    if (t.from > at) parts.push(text.slice(at, t.from));
    parts.push(<mark key={k} style={{ background: '#FFEFC2', color: 'inherit', borderRadius: 3, padding: '0 2px' }}>{text.slice(t.from, t.to)}</mark>);
    at = t.to;
  });
  parts.push(text.slice(at));
  const notes = terms.filter((t, k) => terms.findIndex((u) => u.note === t.note) === k);
  return (
    <div style={style}>
      <div style={{ border: '1px solid ' + CL.ink3, padding: '14px 16px' }}>
        <p style={{ margin: 0, fontFamily: CL.sans, fontSize: 13, fontWeight: 600, fontStyle: 'italic', lineHeight: 1.55, color: '#20252D', textWrap: 'pretty' } as CSSProperties}>{parts}</p>
        {notes.length > 0 && (
          <ul style={{ listStyle: 'none', margin: '10px 0 0', padding: '10px 0 0', borderTop: '1px solid ' + CL.ink2, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {notes.map((t) => (
              <li key={t.from} style={{ fontFamily: CL.sans, fontSize: 12.5, lineHeight: 1.5, color: CL.ink6 }}>
                <b style={{ fontWeight: 600, color: CL.ink, background: '#FFEFC2', borderRadius: 3, padding: '0 3px' }}>{text.slice(t.from, t.to)}</b>{' '}{t.note}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Lens chip (With/Without, Scope, Khả thi…). */
export function ClTag({ kind }: { kind: string }) {
  const s = CL_KIND_STYLE[kind] || CL_KIND_STYLE['Khả thi'];
  return <span style={{ borderRadius: 6, padding: '2px 8px', background: s.bg, color: s.fg, fontFamily: CL.sans, fontSize: 12, fontWeight: 500, whiteSpace: 'nowrap' }}>{kind}</span>;
}

/** Shared uppercase button style for workspace toolbars. */
export const toolbarBtn = (on: boolean): CSSProperties => ({
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, height: 36, borderRadius: 10,
  background: on ? '#F5F5F5' : '#fff', color: on ? CL.ink : CL.ink7, border: '1px solid var(--color-border-button-default)', boxShadow: 'var(--shadow-xs)',
  fontFamily: CL.sans, fontSize: 14, fontWeight: 500, padding: '0 12px', whiteSpace: 'nowrap',
});

export const backLinkStyle: CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: CL.sans, fontSize: 13, fontWeight: 500, color: CL.ink5,
};
