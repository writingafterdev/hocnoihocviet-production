import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { CL } from '@/core/chain/constants';
import { pieces, type Change } from '@/core/essay/changes';
import { CRITERION_STYLE } from '@/features/task2/grading/scoring';
import { PathBox, StepNo } from './PathBox';

const clone = { boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' } as const;
const OLD: CSSProperties = { borderRadius: 3, padding: '1px 2px', background: CL.redSoft, color: CL.redText, textDecorationColor: CL.red, ...clone };
const NEW: CSSProperties = { borderRadius: 3, padding: '1px 3px', background: CL.mintSoft, color: CL.greenText, ...clone };

/** Old words struck through with the new ones right after them, the way a comment being fixed looks in the essay. */
export function Wording({ change }: { change: Change }) {
  return <>{pieces(change.before, change.after).map((p, i) => <span key={i}>{i > 0 && ' '}{p.kind === 'same' ? p.text : p.kind === 'old' ? <s style={OLD}>{p.text}</s> : <span style={NEW}>{p.text}</span>}</span>)}</>;
}

/** A paragraph with its changes in place; the picked one is ringed and brought into view. */
export function ChangedText({ section, text, changes, active, onPick }: { section: string; text: string; changes: Change[]; active: string | null; onPick: (key: string) => void }) {
  const out: ReactNode[] = [];
  let last = 0;
  for (const c of changes) {
    if (c.at?.section !== section || c.at.from < last) continue;
    if (c.at.from > last) out.push(<span key={'t' + last}>{text.slice(last, c.at.from)}</span>);
    const on = active === c.key;
    out.push(
      <span key={c.key} role="button" tabIndex={0} aria-pressed={on} title="Xem vì sao đổi" ref={on ? (el) => el?.scrollIntoView({ block: innerWidth <= 700 ? 'start' : 'center', behavior: 'smooth' }) : undefined}
        onClick={() => onPick(c.key)} onKeyDown={(e) => { if (e.key === 'Enter') onPick(c.key); }}
        style={{ cursor: 'pointer', borderRadius: 4, scrollMarginTop: 150, boxShadow: on ? '0 0 0 2px #2F62C4' : 'none', transition: 'box-shadow .15s', ...clone }}><Wording change={c} /></span>,
    );
    last = c.at.to;
  }
  if (last < text.length) out.push(<span key="end">{text.slice(last)}</span>);
  return <>{out}</>;
}

/** Why a place in the essay was changed. The words themselves are in the essay; only a sentence that was taken out is shown here. */
export function ChangeCard({ change, crit, on, onPick }: { change: Change; crit: string; on: boolean; onPick: () => void }) {
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => { if (on) card.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [on]);
  return (
    <div ref={card} data-on={on || undefined} role="button" tabIndex={0} aria-pressed={on} className="cl-btn co-note" onClick={onPick} onKeyDown={(e) => { if (e.key === 'Enter') onPick(); }}
      style={{ flexShrink: 0, marginBottom: 12, scrollMarginTop: 16, textAlign: 'left', cursor: 'pointer', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10, borderRadius: 12, border: '1px solid ' + (on ? '#2F62C4' : CL.ink1), background: '#fff', transition: 'border-color .2s' }}>
      {change.notes.map((n, i) => (
        <span key={i} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ display: 'flex', alignItems: 'stretch', gap: 8 }}>
            {n.path ? n.path.at.map((at) => <StepNo key={at} n={at} />) : <span aria-hidden="true" style={{ width: 3, flexShrink: 0, margin: '3px 0', borderRadius: 2, background: CRITERION_STYLE[crit].line }} />}
            <span style={{ fontFamily: CL.sans, fontSize: 14, fontWeight: 600, lineHeight: 1.4, textWrap: 'pretty', color: CL.ink }}>{n.label}</span>
          </span>
          {n.text && <span style={{ fontFamily: CL.sans, fontSize: 13.5, lineHeight: 1.6, color: CL.ink7 }}>{n.text.replace(/\*\*/g, '').replace(/\n*\s*GHI NHỚ:[\s\S]*$/, '')}</span>}
        </span>
      ))}
      {/* Phone: the card is a sheet on its own, so the paragraph's mạch comes with it. */}
      {on && change.notes[0]?.path && <span className="co-path-in"><PathBox alone path={change.notes[0].path} open={new Set(change.notes.flatMap((n) => n.path?.at || []))} /></span>}
      {!change.at && <span style={{ fontFamily: CL.serif, fontSize: 13.5, lineHeight: 1.7 }}><Wording change={change} /></span>}
    </div>
  );
}
