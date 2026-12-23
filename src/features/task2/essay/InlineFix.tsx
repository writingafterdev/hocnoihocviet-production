'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CL } from '@/core/chain/constants';
import { primaryBtn } from '@/features/task2/chain-coach/ui';
import { CRITERION_STYLE } from '@/features/task2/grading/scoring';
import { quoteAt } from '@/core/essay/repeats';
import { hint, wordStates, words as splitWords } from '@/core/essay/matching';
import { ThinkingLoader } from '@/components/ui/thinking-loader';
import type { CheckOut, HelpOut } from './fix-api';
import type { FixTask } from './FixFlow';

const label: React.CSSProperties = { fontFamily: CL.sans, fontSize: 12, fontWeight: 500, color: CL.ink5 };
const smallBtn: React.CSSProperties = { height: 32, padding: '0 12px', borderRadius: 10, border: '1px solid rgba(0,0,0,.12)', background: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,.05)', fontFamily: CL.sans, fontSize: 13, fontWeight: 500, color: CL.ink, whiteSpace: 'nowrap' };

/** The edit stored for a comment whose sentence is cut ("Bỏ câu này"): the struck words go, nothing comes in their place. */
export const CUT = '__cut__';
/** What a stored edit puts in the essay: the typed words, or nothing for a cut sentence. */
export const shownEdit = (edit: string) => (edit.trim() === CUT ? '' : edit.trim());

/** The paragraph with each task's words struck through and, once typed, the student's rewrite after them in green. Clicking a struck part opens its task. */
export function FixParagraph({ text, tasks, edits, open, onOpen }: { text: string; tasks: FixTask[]; edits: Record<string, string>; open: string | null; onOpen: (key: string) => void }) {
  const spans = tasks
    .map((t) => ({ t, at: quoteAt(text, t.item) }))
    .filter((x) => x.at >= 0)
    .sort((a, b) => a.at - b.at)
    .filter((x, k, all) => !all.slice(0, k).some((y) => x.at < y.at + y.t.item.quote!.length));
  const out: ReactNode[] = [];
  let last = 0;
  spans.forEach(({ t, at }) => {
    const key = t.item.key, q = t.item.quote!, on = open === key, edit = shownEdit(edits[key] || '');
    if (at > last) out.push(<span key={'t' + key}>{text.slice(last, at)}</span>);
    if (t.item.add) {
      // A new sentence to add: the sentence stays as it is and a highlighted blank (the width of the suggestion) or the student's sentence follows it.
      out.push(<span key={'a' + key}>{q}</span>, edit
        ? <span key={key} data-fix-on={on || undefined} role="button" tabIndex={0} onClick={() => onOpen(key)} onKeyDown={(e) => { if (e.key === 'Enter') onOpen(key); }} style={{ cursor: 'pointer' }}>{' '}<span style={{ borderRadius: 3, padding: '1px 3px', background: CL.mintSoft, color: CL.greenText, boxShadow: on ? '0 0 0 2px #2F62C4' : 'none', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}>{edit}</span></span>
        : <span key={key} data-fix-on={on || undefined} role="button" tabIndex={0} title="Thêm một câu vào chỗ này" onClick={() => onOpen(key)} onKeyDown={(e) => { if (e.key === 'Enter') onOpen(key); }} style={{ cursor: 'pointer' }}>{' '}<mark style={{ borderRadius: 3, padding: '1px 0', background: CL.redSoft, color: 'transparent', userSelect: 'none', boxShadow: on ? '0 0 0 2px #2F62C4' : 'none', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}><span aria-hidden>{t.item.fix}</span></mark></span>);
      last = at + q.length;
      return;
    }
    out.push(
      <span key={key} data-fix-on={on || undefined} role="button" tabIndex={0} onClick={() => onOpen(key)} onKeyDown={(e) => { if (e.key === 'Enter') onOpen(key); }} title="Viết lại chỗ này" style={{ cursor: 'pointer' }}>
        <s style={{ borderRadius: 3, padding: '1px 2px', background: CL.redSoft, color: CL.redText, textDecorationColor: CL.red, boxShadow: on ? '0 0 0 2px #2F62C4' : 'none', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone', transition: 'box-shadow .15s' }}>{q}</s>
        {edit && <>{' '}<span style={{ borderRadius: 3, padding: '1px 3px', background: CL.mintSoft, color: CL.greenText, boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}>{edit}</span></>}
      </span>,
    );
    last = at + q.length;
  });
  if (last < text.length) out.push(<span key="end">{text.slice(last)}</span>);
  return <>{out}</>;
}

/**
 * The rewrite follows the hidden fix (most words match, the way the first-letter hints lead): solved on the spot,
 * with no AI call. Only a rewrite in the student's own words needs the AI to judge it.
 */
export function matchesFix(task: FixTask, typed: string) {
  const model = task.plan?.model || task.model || '';
  const n = model ? splitWords(model).length : 0;
  return n > 0 && wordStates(model, typed).filter((x) => x.s === 'ok').length / n >= 0.75;
}

/** The text with every typed rewrite put in place of its quoted words (a cut sentence is taken out, with its space). */
export function applyEdits(text: string, tasks: FixTask[], edits: Record<string, string>) {
  // New sentences go in first (they hang on their sentence's words), then the rewrites and cuts of those words.
  return [...tasks.filter((x) => x.item.add), ...tasks.filter((x) => !x.item.add)].reduce((t, task) => {
    const raw = (edits[task.item.key] || '').trim(), q = task.item.quote;
    if (!raw || !q || !t.includes(q)) return t;
    // A new sentence goes in right after its sentence; nothing is struck.
    if (task.item.add) { const at = t.indexOf(q) + q.length; return t.slice(0, at) + ' ' + raw + t.slice(at); }
    const at = quoteAt(t, task.item), swap = (by: string) => t.slice(0, at) + by + t.slice(at + q.length);
    if (raw !== CUT) return swap(raw);
    return swap('').replace(/[ \t]{2,}/g, ' ').replace(/ +([.,;:!?])/g, '$1').replace(/^ +| +$/gm, '');
  }, text);
}

/**
 * The paragraph as it was before this fix, when the fix already stands in it: the words were saved but the tick was not (a save cut short, a page reloaded).
 * Null in the normal case. Without it "Kiểm tra" found the student's own sentence and said it was already in the essay, for ever.
 */
export function beforeFix(text: string, task: FixTask, typed: string): string | null {
  const q = task.item.quote, t = typed.trim();
  return !task.item.add && q && t && t !== CUT && !text.includes(q) && text.includes(t) ? text.replace(t, () => q) : null;
}

/**
 * A comment that has just been fixed: its green line shows for a moment, then the card folds down to its title, crossed
 * off with a ✓ (the same motion as a chain note fixed on Enter). One that was already fixed shows folded at once.
 */
export function useFolded(solved: boolean, peek = false) {
  const [folded, setFolded] = useState(solved);
  const [shown, setShown] = useState(false);
  const was = useRef(folded);
  was.current = folded;
  useEffect(() => {
    if (!solved) { setFolded(false); return; }
    const t = setTimeout(() => setFolded(true), 900);
    return () => clearTimeout(t);
  }, [solved]);
  // `peek`: the student picked a folded card to read it again; it stays open until they pick something else.
  useEffect(() => { setShown(peek && was.current); }, [peek]);
  return folded && !shown;
}

/** `useFolded` for places that render cards in a loop. */
export function Folded({ solved, peek, children }: { solved: boolean; peek?: boolean; children: (folded: boolean) => ReactNode }) {
  return <>{children(useFolded(solved, peek))}</>;
}

/** The ✓ badge a folded comment shows in place of its colour bar. */
export const DoneTick = () => (
  <span className="co-note-badge co-unfold" style={{ minWidth: 20, height: 18, borderRadius: 5, background: CL.mintSoft, color: CL.greenText, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontFamily: CL.sans, fontSize: 10.5, fontWeight: 700 }}>✓</span>
);

/**
 * One comment that is fixed where it stands: "Sửa" opens it; the guiding question sits on top, "Gợi ý cách viết"
 * shows the model rewrite's meaning and the first letter of each word, the student types the new words, "Kiểm tra".
 */
export function FixCard({ task, where, comment, open, onOpen, edit, setEdit, solved, verdict, checking, error, onCheck, onHelp, onClose }: {
  task: FixTask; where?: string; comment?: string; open: boolean; onOpen: () => void;
  edit: string; setEdit: (v: string) => void; solved: boolean; verdict?: CheckOut; checking: boolean; error: string; onCheck: () => void;
  /** "Gợi ý" and "Để sau": where given, the fix works like the essay's (a blank box cuts the struck words). */
  onHelp?: () => Promise<HelpOut>; onClose?: () => void;
}) {
  const st = CRITERION_STYLE[task.crit] || CRITERION_STYLE.tr;
  // A fixed card is folded to its crossed-off title; a click on it opens it again to read (until another card is picked).
  const [peek, setPeek] = useState(false);
  useEffect(() => { if (!open) setPeek(false); }, [open]);
  const folded = useFolded(solved, peek);

  if (!open && !solved) {
    return (
      <div style={{ flexShrink: 0, borderRadius: 12, border: '1px solid ' + CL.border, background: '#fff', padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ width: 3, alignSelf: 'stretch', borderRadius: 2, background: st.line }} />
        <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
          <b style={{ fontFamily: CL.sans, fontSize: 13.5, fontWeight: 600, color: CL.ink }}>{task.title}</b>
          {where && <span style={label}>{where}</span>}
        </span>
        <button type="button" className="cl-btn" onClick={onOpen} style={{ ...smallBtn, marginLeft: 'auto', height: 30 }}>Sửa</button>
      </div>
    );
  }

  // Open for fixing, or fixed: once fixed it folds down to its crossed-off title.
  const active = open && !folded;
  return (
    <div data-on={open || undefined} className={'co-note' + (folded ? ' done' : '')} role={folded ? 'button' : undefined} tabIndex={folded ? 0 : undefined} onClick={folded ? () => { setPeek(true); onOpen(); } : undefined} onKeyDown={folded ? (e) => { if (e.key === 'Enter') { setPeek(true); onOpen(); } } : undefined} style={{ cursor: folded ? 'pointer' : undefined, flexShrink: 0, borderRadius: 12, border: '1px solid ' + (active ? '#2F62C4' : CL.border), background: '#fff', padding: active ? 14 : '12px 14px', display: 'flex', flexDirection: 'column', transition: 'border-color .3s ease, padding .3s ease' }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {folded && <DoneTick />}
        <b className="co-note-label" style={{ fontFamily: CL.sans, fontSize: 13.5, fontWeight: 600, color: folded ? CL.greenText : CL.ink }}>{task.title}</b>
        {where && <span style={{ ...label, marginLeft: 'auto' }}>{where}</span>}
      </span>
      {open && (
        <span className="co-note-fold" aria-hidden={folded || undefined}>
          <span style={{ minHeight: 0, overflow: 'hidden' }}>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 9, paddingTop: 9 }}>
              {/* Why it's wrong first (the struck words are already marked in the paragraph, so no quote here), then the fix. */}
              {(comment || task.plan?.why) && <span style={{ fontFamily: CL.sans, fontSize: 13, lineHeight: 1.55, color: CL.ink7 }}>{comment || task.plan?.why}</span>}
              <FixBody task={task} edit={edit} setEdit={setEdit} solved={solved} verdict={verdict} checking={checking} error={error} onCheck={onCheck} onHelp={onHelp} onClose={onClose} />
            </span>
          </span>
        </span>
      )}
    </div>
  );
}

/**
 * The fix itself, inside a comment: the suggestion on top, then each press of the help button adds the next step (the
 * rewrite's Vietnamese meaning, then the first letter of each word); then the box for the new words and "Kiểm tra" (both gone once fixed). `preparing`: the AI's
 * questions and hints are still on their way (the comment's own text stands in until then).
 */
/** One row of the suggestion: a title that slides its body open and closed (only one row of the card is open at a time). */
function HelpRow({ open, onToggle, title, children }: { open: boolean; onToggle: () => void; title: string; children: ReactNode }) {
  return (
    <span style={{ display: 'flex', flexDirection: 'column', borderTop: '1px solid #EEF3FC' }}>
      <button type="button" className="cl-btn" onClick={onToggle} aria-expanded={open} style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '8px 0', border: 0, background: 'transparent', cursor: 'pointer', textAlign: 'left', fontFamily: CL.sans, fontSize: 13, fontWeight: 600, lineHeight: 1.45, color: open ? CL.ink : CL.ink7 }}>
        <span style={{ flex: 1 }}>{title}</span>
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" style={{ flex: 'none', transition: 'transform .3s cubic-bezier(.22,1,.36,1)', transform: open ? 'rotate(180deg)' : 'none' }}><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <span className="co-fold" data-open={open || undefined}><span style={{ minHeight: 0, overflow: 'hidden', display: 'block' }}><span style={{ display: 'block', paddingBottom: 9 }}>{children}</span></span></span>
    </span>
  );
}

export function FixBody({ task, edit, setEdit, solved, verdict, checking, error, onCheck, onHelp, preparing, onClose }: {
  task: FixTask; edit: string; setEdit: (v: string) => void; solved: boolean; verdict?: CheckOut; checking: boolean; error: string; onCheck: () => void; preparing?: boolean;
  /** "Gợi ý", only when pressed: collocations and sentence frames for the next sentence. Where given it replaces the Vietnamese-meaning and first-letter steps. */
  onHelp?: () => Promise<HelpOut>;
  /** "Để sau": closes the fix and leaves it for later (what was typed stays). */
  onClose?: () => void;
}) {
  /** The help ladder: 0 the suggestion only, 1 + the Vietnamese meaning, 2 + the first letter of each word. One step per press. */
  const [level, setLevel] = useState(0);
  /** First-letter words the student tapped to see in full: one word at a time. */
  const [peek, setPeek] = useState<Set<number>>(new Set());
  const box = useRef<HTMLTextAreaElement>(null);
  /** In the Task 2 essay (where "Gợi ý" is on offer) a struck sentence may be left blank: that cuts it, and "Kiểm tra" judges whether the cut fits. */
  const canBlank = !!onHelp && !task.item.add;
  const [help, setHelp] = useState<HelpOut | null>(null);
  /** The one group of the suggestion that is open (the phrases or the sentence frames); the other is folded. */
  const [row, setRow] = useState('p');
  const [helping, setHelping] = useState(false);
  const [helpFailed, setHelpFailed] = useState(false);
  const askHelp = async () => {
    if (!onHelp || helping) return;
    setHelping(true); setHelpFailed(false);
    try { setHelp(await onHelp()); setRow('p'); } catch { setHelpFailed(true); }
    setHelping(false);
  };
  // The model rewrite: from the AI's plan, or from the comment itself (a written-in task, or its "Sửa:" text).
  const model = task.plan?.model || task.model || '';
  const vi = task.plan?.vi || task.vi || '';
  const tokens = model ? splitWords(model) : [];
  const states = model ? wordStates(model, edit) : [];
  // A sentence to cut: nothing to type, one press takes it out. (In the Task 2 essay it is the same box as any other fix: left blank it is cut, or the student types a rewrite.)
  if (task.item.cut && !onHelp) {
    return (
      <>
        <div style={{ borderRadius: 10, background: '#F7F9FD', border: '1px solid #DCE7F7', padding: '10px 12px' }}>
          <span style={{ fontFamily: CL.sans, fontSize: 13.5, fontWeight: 600, lineHeight: 1.45, color: CL.ink }}><span style={{ fontWeight: 500, color: CL.ink5 }}>Cách sửa: </span>{task.how || 'bỏ câu này.'}</span>
        </div>
        {solved && <span className="co-unfold" style={{ borderRadius: 10, background: CL.mintSoft, padding: '9px 12px', fontFamily: CL.sans, fontSize: 13, lineHeight: 1.5, color: CL.greenText }}>{verdict?.reply || 'Đã bỏ câu này.'}</span>}
        {!solved && <span style={{ display: 'flex', gap: 8 }}>{onClose && <button type="button" className="cl-btn" onClick={onClose} style={smallBtn}>Để sau</button>}<button type="button" className="cl-btn cl-primary" onClick={onCheck} style={{ ...primaryBtn, height: 32, fontSize: 13, marginLeft: 'auto' }}>Bỏ câu này</button></span>}
      </>
    );
  }
  return (
    <>
      <div style={{ borderRadius: 10, background: '#F7F9FD', border: '1px solid #DCE7F7', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {preparing && <span style={{ alignSelf: 'flex-start' }}><ThinkingLoader size="sm" phases={['Đang đọc chỗ cần sửa', 'Đang nghĩ cách sửa', 'Đang chuẩn bị gợi ý']} interval={1800} /></span>}
        {/* Newer reviews say what to do ("Cách sửa"); older ones asked a guiding question instead. */}
        {task.how
          ? <span style={{ fontFamily: CL.sans, fontSize: 13.5, fontWeight: 600, lineHeight: 1.45, color: CL.ink }}><span style={{ fontWeight: 500, color: CL.ink5 }}>Cách sửa: </span>{task.how}</span>
          : task.ask[0] && <span style={{ fontFamily: CL.sans, fontSize: 13.5, fontWeight: 600, lineHeight: 1.45, color: CL.ink }}>{task.ask[0]}</span>}
        {help && (
          <span className="co-unfold" style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ display: 'flex', flexDirection: 'column' }}>
              {help.phrases.length > 0 && <HelpRow open={row === 'p'} onToggle={() => setRow(row === 'p' ? '' : 'p')} title="Cụm hay dùng">
                <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {help.phrases.map((x, i) => <span key={i} style={{ fontFamily: CL.sans, fontSize: 13, lineHeight: 1.5, color: CL.ink7 }}><b style={{ fontFamily: CL.serif, fontWeight: 600, color: CL.ink }}>{x.en}</b>{x.vi ? ' · ' + x.vi : ''}</span>)}
                </span>
              </HelpRow>}
              {help.frames.length > 0 && <HelpRow open={row === 'f'} onToggle={() => setRow(row === 'f' ? '' : 'f')} title="Khung câu">
                <span style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {help.frames.map((x, i) => <span key={i} style={{ fontFamily: CL.sans, fontSize: 13, lineHeight: 1.5, color: CL.ink7 }}><b style={{ fontFamily: CL.serif, fontWeight: 600, color: CL.ink }}>{x.en}</b>{x.vi ? ' · ' + x.vi : ''}</span>)}
                </span>
              </HelpRow>}
            </span>
          </span>
        )}
        {level >= 1 && !onHelp && vi && <span className="co-unfold" style={{ fontFamily: CL.sans, fontSize: 13, lineHeight: 1.45, color: CL.ink7 }}>{vi}</span>}
        {level >= 2 && !onHelp && model && <>
          <span className="co-unfold" style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            {tokens.map((w, i) => {
              const good = states[i]?.s === 'ok', bad = states[i]?.s === 'bad';
              const seen = peek.has(i);
              return (
                <button key={i} type="button" className="cl-btn" disabled={good || seen} aria-label={good || seen ? w : 'Xem từ thứ ' + (i + 1)}
                  onClick={() => { setPeek((p) => new Set(p).add(i)); box.current?.focus(); }}
                  style={{ display: 'inline-block', borderRadius: 6, padding: '2px 7px', fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12.5, cursor: good || seen ? 'default' : 'pointer', border: '1px solid ' + (good ? '#BFE0B5' : bad ? '#F0C7BE' : '#E5E5E5'), background: good ? '#EDF7EA' : bad ? CL.redSoft : '#fff', color: good ? '#2D6E1E' : bad ? CL.redText : seen ? CL.ink8 : '#737373' }}>{good || seen ? w : hint(w)}</button>
              );
            })}
          </span>
        </>}
        {/* Once fixed the box is only there to read (a cut sentence has nothing to show): typing in it would replace what "Kiểm tra" passed. */}
        {!(solved && !shownEdit(edit)) && <textarea ref={box} className="co-ta" autoFocus={!solved} readOnly={solved} value={edit.trim() === CUT ? '' : edit} onChange={(e) => setEdit(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if ((edit.trim() || canBlank) && !checking) onCheck(); } }} aria-label="Câu thay thế" placeholder={task.item.add ? 'Gõ câu thêm vào chỗ trống…' : canBlank ? 'Gõ câu thay cho chỗ bị gạch, hoặc để trống nếu muốn bỏ câu này…' : 'Gõ câu thay cho chỗ bị gạch…'} rows={2}
          style={{ resize: 'none', boxSizing: 'border-box', border: '1px solid #77A1DD', borderRadius: 8, boxShadow: '0 0 0 3px #EEF3FC', outline: 'none', padding: '8px 12px', fontFamily: CL.serif, fontSize: 14, lineHeight: 1.55, color: CL.ink, background: '#fff', fieldSizing: 'content' } as React.CSSProperties} />}
      </div>
      {solved && <span className="co-unfold" style={{ borderRadius: 10, background: CL.mintSoft, padding: '9px 12px', fontFamily: CL.sans, fontSize: 13, lineHeight: 1.5, color: CL.greenText }}>{verdict?.reply || 'Đã sửa xong chỗ này.'}</span>}
      {/* Not fixed yet: why, then the next hint as a card of its own. */}
      {!solved && verdict && <span role="status" key={verdict.reply} className="co-unfold" style={{ borderRadius: 10, background: '#F5F5F5', padding: '9px 12px', fontFamily: CL.sans, fontSize: 13, lineHeight: 1.5, color: CL.ink7 }}>Chưa được: {verdict.reply}</span>}
      {!solved && verdict?.ask && (
        <span key={verdict.ask} className="co-unfold" style={{ display: 'flex', flexDirection: 'column', gap: 4, borderRadius: 10, background: '#F7F9FD', border: '1px solid #DCE7F7', padding: '10px 12px' }}>
          <span style={label}>Làm tiếp</span>
          <span style={{ fontFamily: CL.sans, fontSize: 13.5, fontWeight: 600, lineHeight: 1.45, color: CL.ink }}>{verdict.ask}</span>
        </span>
      )}
      {error && <span role="alert" style={{ fontFamily: CL.sans, fontSize: 12.5, color: CL.redText }}>{error}</span>}
      {/* Fixed: nothing left to do here. Help comes one step at a time: the suggestion, then its Vietnamese meaning, then the first-letter hints. */}
      {!solved && <span style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        {onClose && <button type="button" className="cl-btn" onClick={onClose} style={smallBtn}>Để sau</button>}
        {onHelp && !help && (helping
          ? <span style={{ display: 'inline-flex' }}><ThinkingLoader size="sm" phases={['Đang chọn cụm từ', 'Đang nghĩ khung câu']} interval={1800} /></span>
          : <button type="button" className="cl-btn" onClick={askHelp} style={smallBtn}>{helpFailed ? 'Thử lại gợi ý' : 'Gợi ý'}</button>)}
        {!onHelp && model && level < 2 && <button type="button" className="cl-btn" onClick={() => setLevel(level === 0 && vi ? 1 : 2)} style={smallBtn}>{level === 0 && vi ? 'Xem nghĩa tiếng Việt' : 'Gợi ý chữ cái'}</button>}
        {checking
          ? <span style={{ marginLeft: 'auto' }}><ThinkingLoader phases={['Đang đọc câu bạn sửa', 'Đang so với nhận xét', 'Đang xem đã ổn chưa']} interval={1800} /></span>
          : <button type="button" className="cl-btn cl-primary" onClick={onCheck} disabled={!edit.trim() && !canBlank} style={{ ...primaryBtn, height: 32, fontSize: 13, marginLeft: 'auto', flex: 'none', whiteSpace: 'nowrap', opacity: !edit.trim() && !canBlank ? 0.45 : 1 }}>Kiểm tra</button>}
      </span>}
    </>
  );
}
