import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { CL } from '@/core/chain/constants';
import { isPhone } from '@/lib/phone';
import { bring } from './bring';

/** A marked stretch of the text. `after`: nothing is marked but the place right after it, where a sentence is to be added. */
export interface Lit { key: string; from: number; to: number; style: CSSProperties; after?: boolean }
/** Where the student clicked in the marked text just before it opened for typing: the words there, and how far down the screen. */
export interface CaretAt { words: string; at: number; y: number }

/** Read off the click that opens the text for typing. */
export function caretOf(e: { clientX: number; clientY: number }): CaretAt | null {
  const r = document.caretRangeFromPoint?.(e.clientX, e.clientY);
  return r && r.startContainer.nodeType === Node.TEXT_NODE ? { words: r.startContainer.nodeValue || '', at: r.startOffset, y: r.getBoundingClientRect().top } : null;
}

const type: CSSProperties = { gridArea: '1 / 1', boxSizing: 'border-box', width: '100%', margin: 0, padding: 0, border: 'none', background: 'transparent', fontFamily: CL.serif, fontSize: 15, lineHeight: 1.75, letterSpacing: 'inherit', whiteSpace: 'pre-wrap', overflowWrap: 'break-word' };

/**
 * A text box whose marks stay on while the student types: the same text, unseen, lies right behind the box and carries the colours. A click
 * inside a mark picks its comment; the picked one is ringed, and brought into view when it was picked from its card.
 */
export function LitArea({ value, onChange, lit = [], on = null, onPick, label, readOnly, placeholder, minHeight, rows, onFocus, caret, areaRef }: {
  value: string; onChange: (v: string) => void; lit?: Lit[]; on?: string | null; onPick?: (key: string | null) => void; label: string; readOnly?: boolean; placeholder?: string; minHeight: number; rows: number; onFocus?: () => void;
  /** Read once, as the box opens: the caret goes where the click was. */ caret?: { current: CaretAt | null }; areaRef?: (el: HTMLTextAreaElement | null) => void;
}) {
  const box = useRef<HTMLTextAreaElement | null>(null), back = useRef<HTMLDivElement>(null);
  const spans = lit.filter((x) => x.to > x.from).sort((a, b) => a.from - b.from || a.to - b.to);

  // Picked from its card: scrolled to once, never again while the student types.
  const own = useRef<string | null>(null);
  useEffect(() => {
    if (on && own.current !== on) bring(back.current?.querySelector('[data-on]'));
    own.current = null;
  }, [on]);

  useLayoutEffect(() => {
    const c = caret?.current, el = box.current;
    if (!c || !el) return;
    const i = c.words.trim() ? value.indexOf(c.words) : -1;
    if (i < 0) return;
    caret.current = null;
    el.focus({ preventScroll: true });
    el.setSelectionRange(i + c.at, i + c.at);
    // The struck words above are gone from the text now: the page moves with it, so the clicked line stays under the pointer.
    const walk = document.createTreeWalker(back.current!, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(), left = i + c.at; n; n = walk.nextNode()) {
      const len = n.nodeValue!.length;
      if (left > len) { left -= len; continue; }
      const r = document.createRange();
      r.setStart(n, left); r.setEnd(n, left);
      const y = r.getBoundingClientRect().top;
      const page = el.closest('.cl-scroll');
      if (page && y) page.scrollTop += y - c.y;
      break;
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = () => {
    const el = box.current;
    if (!el || !onPick || el.selectionStart !== el.selectionEnd) return;
    const at = el.selectionStart, hit = spans.find((x) => (x.after ? at >= x.to && at <= x.to + 1 : at >= x.from && at <= x.to)) || null;
    const key = hit ? hit.key : null;
    if (key === on) return;
    own.current = key;
    onPick(key);
    // On a phone the comment comes up over the keyboard's place.
    if (key && isPhone()) el.blur();
  };

  const out: ReactNode[] = [];
  let last = 0;
  for (const x of spans) {
    if (x.after) {
      if (x.to < last) continue;
      if (x.to > last) out.push(value.slice(last, x.to));
      out.push(<span key={x.key} data-on={on === x.key || undefined} style={{ position: 'relative', scrollMarginTop: 150 }}><span style={{ position: 'absolute', left: 0, top: '-0.05em', width: 4, height: '1.3em', borderRadius: 2, ...x.style }} /></span>);
      last = x.to;
      continue;
    }
    if (x.from < last) continue;
    if (x.from > last) out.push(value.slice(last, x.from));
    out.push(<mark key={x.key} data-on={on === x.key || undefined} style={{ ...x.style, color: 'transparent', scrollMarginTop: 150 }}>{value.slice(x.from, x.to)}</mark>);
    last = x.to;
  }
  out.push(value.slice(last));

  return (
    <div style={{ display: 'grid', minWidth: 0 }}>
      <div ref={back} aria-hidden="true" className="co-lit" style={{ ...type, minHeight, color: 'transparent', pointerEvents: 'none', userSelect: 'none' }}>{out}{'\u200b'}</div>
      <textarea ref={(el) => { box.current = el; areaRef?.(el); }} className="co-ta" value={value} readOnly={readOnly} onChange={(e) => onChange(e.target.value)} onClick={pick} onFocus={onFocus} rows={rows} placeholder={placeholder} aria-label={label}
        style={{ ...type, position: 'relative', display: 'block', height: '100%', minHeight, resize: 'none', outline: 'none', overflow: 'hidden', color: CL.ink8 }} />
    </div>
  );
}
