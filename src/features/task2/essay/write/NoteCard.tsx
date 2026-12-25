import { useEffect, useRef } from 'react';
import { ChevronDown } from 'lucide-react';
import { CL } from '@/core/chain/constants';
import { CRITERION_STYLE } from '@/features/task2/grading/scoring';
import type { FixTask } from '../FixFlow';
import { Clamp } from '../Clamp';
import { DoneTick, FixBody, Folded } from '../InlineFix';
import type { HelpOut } from '../fix-api';
import type { Note } from './Marked';
import { bring } from './bring';
import { PathBox, StepNo } from './PathBox';
import { CRIT_SHORT } from './ScoreCard';

type Verdict = { solved: boolean; reply: string; ask: string };

/** A comment's explanation ends with a "GHI NHỚ: …" line, a takeaway for other essays: split off to show it in green. */
const takeaway = (text: string) => {
  const clean = text.replace(/\*\*/g, ''), at = clean.search(/\n*\s*GHI NHỚ:/);
  if (at < 0) return { body: clean, note: '' };
  return { body: clean.slice(0, at).trim(), note: clean.slice(at).replace(/^\s*GHI NHỚ:\s*/, '').trim() };
};
const Takeaway = ({ note }: { note: string }) => note ? (
  <span style={{ display: 'block', borderRadius: 8, background: CL.mintSoft, padding: '8px 10px', fontFamily: CL.sans, fontSize: 13, lineHeight: 1.55, fontWeight: 700, color: CL.greenText }}>Ghi nhớ: {note}</span>
) : null;

/**
 * One comment in the feedback panel. Picking it highlights its words in the essay; "Sửa" opens its fix inside the card.
 * Once fixed, everything below the title folds away.
 */
export function NoteCard({ note, on, onPick, reasonAt, onReason, task: t, open, solved, editing, sending, stale, edit, setEdit, verdict, checking, fixError, onCheck, onHelp, onOpenFix, onCloseFix }: {
  note: Note; on: boolean; onPick: () => void; reasonAt: number | null; onReason: (i: number) => void; task: FixTask | null; open: boolean; solved: boolean; editing: boolean; sending: boolean; stale: boolean;
  edit: string; setEdit: (v: string) => void; verdict?: Verdict; checking: boolean; fixError: string; onCheck: () => void; onHelp?: () => Promise<HelpOut>; onOpenFix: () => void; onCloseFix: () => void;
}) {
  const st = CRITERION_STYLE[note.crit];
  const card = useRef<HTMLDivElement>(null);
  // Picked (from the card or from the essay), or a comment / the fix opened inside it: the panel scrolls so the card sits near the top,
  // once now and once after the opening has slid out (its height has changed by then).
  useEffect(() => {
    if (!on && !open) return;
    const go = () => bring(card.current, 'start');
    go();
    const t = window.setTimeout(go, 420);
    return () => clearTimeout(t);
  }, [on, reasonAt, open]);
  return (
    <Folded solved={solved} peek={on}>{(folded) => (
      <div ref={card} data-on={on || undefined} role="button" tabIndex={0} aria-pressed={on} className={'cl-btn co-note' + (folded ? ' done' : '') + (sending ? ' co-skel-in' : '')}
        onClick={onPick} onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) onPick(); }}
        style={{ flexShrink: 0, scrollMarginTop: 16, textAlign: 'left', cursor: 'pointer', padding: '14px 16px', display: 'flex', flexDirection: 'column', borderRadius: 12, border: '1px solid ' + (open ? '#2F62C4' : CL.ink1), background: on && !open ? CL.panel : '#fff', opacity: stale && !open ? 0.6 : 1, transition: 'background-color .2s, border-color .2s' }}>
        <span style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
          {folded ? <DoneTick /> : note.item.path ? note.item.path.at.map((at) => <StepNo key={at} n={at} />) : <span style={{ width: 3, flexShrink: 0, alignSelf: 'stretch', margin: '3px 0', borderRadius: 2, background: solved ? CL.green : st.line }} />}
          <span className="co-note-label" style={{ fontFamily: CL.sans, fontSize: 14, fontWeight: 600, lineHeight: 1.4, textWrap: 'pretty', color: folded ? CL.greenText : CL.ink }}><span>{note.item.reasons && note.item.reasons.length > 1 ? note.item.where.split(' · Mạch')[0] : note.item.label || CRIT_SHORT[note.crit]}</span></span>
          <span style={{ marginLeft: 'auto', paddingLeft: 4, fontFamily: CL.sans, fontSize: 12, lineHeight: '20px', color: CL.ink5, textAlign: 'right', whiteSpace: 'nowrap' }}>{note.item.reasons && note.item.reasons.length > 1 ? note.item.reasons.length + ' lỗi ở câu này' : note.item.where.split(' · Mạch')[0]}</span>
        </span>
        {/* Fixed: everything below the title folds away and the title is crossed off. */}
        <span className="co-note-fold" aria-hidden={folded || undefined}><span style={{ minHeight: 0, overflow: 'hidden' }}><span style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 10 }}>
        {/* No quote: the words are marked in the essay, and picking the card highlights them there. */}
        {note.item.reasons ? (
          <span style={{ display: 'flex', flexDirection: 'column' }}>
            {note.item.reasons.map((r, i) => {
              const sh = reasonAt === i;
              return (
                <span key={i} style={{ display: 'flex', flexDirection: 'column', borderTop: i ? '1px solid ' + CL.ink1 : 'none' }}>
                  {/* One line per comment: the criterion and the name of the problem. Its explanation slides open on a click. */}
                  <button type="button" className="cl-btn" aria-expanded={sh} onClick={(e) => { e.stopPropagation(); onReason(i); }}
                    style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '10px 0', border: 'none', background: 'none', textAlign: 'left', cursor: 'pointer' }}>
                    <span style={{ flexShrink: 0, borderRadius: 6, padding: '2px 7px', fontFamily: CL.sans, fontSize: 11, fontWeight: 700, background: CRITERION_STYLE[r.crit].soft, color: CRITERION_STYLE[r.crit].fg }}>{CRITERION_STYLE[r.crit].short}</span>
                    <span style={{ flex: 1, minWidth: 0, fontFamily: CL.sans, fontSize: 14, fontWeight: 600, lineHeight: 1.4, color: CL.ink }}>{r.label}</span>
                    <ChevronDown size={16} aria-hidden="true" style={{ flexShrink: 0, color: CL.ink5, transform: sh ? 'rotate(180deg)' : 'none', transition: 'transform .3s cubic-bezier(.22,1,.36,1)' }} />
                  </button>
                  <span className="co-fold" data-open={sh ? '' : undefined}>
                    <span inert={!sh} style={{ minHeight: 0, overflow: 'hidden' }}>
                      {r.text && (() => { const tk = takeaway(r.text); return <span style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingBottom: 10 }}><span style={{ fontFamily: CL.sans, fontSize: 13.5, lineHeight: 1.65, color: CL.ink7 }}>{tk.body}</span><Takeaway note={tk.note} /></span>; })()}
                    </span>
                  </span>
                </span>
              );
            })}
          </span>
        ) : (() => { const tk = takeaway(note.item.text); return <><Clamp lines={4} style={{ fontFamily: CL.sans, fontSize: 13.5, lineHeight: 1.65, color: CL.ink7 }}>{tk.body}</Clamp><Takeaway note={tk.note} /></>; })()}
        {/* The fix is the answer to type: hidden here, shown only as first-letter hints inside "Sửa". */}
        {note.item.fix && !note.item.hidden && !t && <span style={{ fontFamily: CL.sans, fontSize: 13.5, lineHeight: 1.6, color: CL.greenText }}>Sửa: <i style={{ fontFamily: CL.serif }}>{note.item.fix}</i></span>}
        {note.item.example && !t && <span style={{ fontFamily: CL.sans, fontSize: 13.5, lineHeight: 1.6, color: CL.greenText }}>Ví dụ: <i style={{ fontFamily: CL.serif }}>{note.item.example}</i></span>}
        {t && !editing && (open ? (
          <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} style={{ display: 'flex', flexDirection: 'column', gap: 9, cursor: 'default', marginTop: 2 }}>
            <FixBody task={t} edit={edit} setEdit={setEdit} solved={solved} verdict={verdict} checking={checking} error={fixError} onCheck={onCheck} onHelp={onHelp} onClose={onCloseFix} />
          </div>
        ) : (
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
            {solved && <span style={{ borderRadius: 6, padding: '3px 8px', background: CL.mintSoft, color: CL.greenText, fontFamily: CL.sans, fontSize: 12, fontWeight: 600 }}>Đã sửa</span>}
            <button type="button" className="cl-btn" onClick={(e) => { e.stopPropagation(); onOpenFix(); }}
              style={{ marginLeft: 'auto', height: 30, padding: '0 12px', borderRadius: 10, border: '1px solid rgba(0,0,0,.12)', background: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,.05)', fontFamily: CL.sans, fontSize: 13, fontWeight: 500, color: CL.ink }}>{solved ? 'Xem lại' : 'Sửa'}</button>
          </span>
        ))}
        {on && note.item.path && <span className="co-path-in"><PathBox alone path={note.item.path} open={new Set(note.item.path.at)} /></span>}
        </span></span></span>
      </div>
    )}</Folded>
  );
}
