'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useFlip, usePointerDrag } from './drag';
import type { T1Prompt } from '@/content/task1';
import { CL } from '../chainlab/constants';
import { bigPicture, reasonOf, rowItems, type Row } from './engine';
import { MiniChips } from './Compare';
import { postAi } from '../ai/request';
import { ThinkingLoader } from '@/components/ui/thinking-loader';
import { ruleArrangement, WAY_ORDER, WAYS, wayOfPlan, type Arrangement } from './arrange';

export interface PlanState { found: { row: Row }[]; place: Record<number, string>; ov: number[]; order: string[] | null }
export const DEFAULT_ORDER = ['overview', 'b1', 'b2', 'b3'];

/** Paragraph names by position: Tổng quan, then Đoạn 1, 2, 3 in the order the student chose. */
export function boxesOf(order: string[] | null) {
  let n = 0;
  return (order || DEFAULT_ORDER).map((k) => (k === 'overview' ? { key: k, name: 'Tổng quan', empty: 'Một hoặc hai điều lớn nhất, không cần số. Ý đặt ở đây vẫn dùng được cho các đoạn khác.' } : { key: k, name: 'Đoạn ' + ++n, empty: k === 'b3' ? 'Không bắt buộc' : 'Những so sánh kể cùng một chuyện' }));
}
export const indexesIn = (s: PlanState, key: string) => (key === 'overview' ? s.ov.slice() : s.found.map((_, i) => i).filter((i) => s.place[i] === key));
/** Tổng quan, Đoạn 1 and Đoạn 2 each hold at least one finding. */
export const planReady = (s: PlanState) => s.ov.length > 0 && ['b1', 'b2'].every((k) => indexesIn(s, k).length > 0);

/** Where ② puts its findings: a slot under the chart in the left panel (Task1Workspace renders it). */
export const POOL_SLOT = 't1-plan-pool';

/** ② Chia đoạn: findings go into Tổng quan (as copies, without numbers, big picture only) and the body paragraphs. */
export function PlanPanel({ prompt, state, set }: { prompt: T1Prompt; state: PlanState; set: (patch: Partial<PlanState>) => void }) {
  const rowsAll = state.found.map((f) => f.row);
  const [msg, setMsg] = useState('');
  /** Gợi ý: a way to divide, applied to this chart; the second press shows its plan as dashed chips in the paragraphs. */
  const [arr, setArr] = useState<Arrangement | null>(null);
  const [arrShown, setArrShown] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [waysOpen, setWaysOpen] = useState(false);
  const order = state.order || DEFAULT_ORDER;

  const put = (i: number, key: string | null) => {
    if (key === 'overview') {
      if (state.ov.includes(i)) { set({ ov: state.ov.filter((x) => x !== i) }); setMsg(''); return; }
      if (!bigPicture(state.found[i].row)) { setMsg('Tổng quan nói điều lớn nhất, không cần số. Ý này là một số liệu cụ thể, hợp với thân bài hơn.'); return; }
      set({ ov: [...state.ov, i] }); setMsg(''); return;
    }
    const place = { ...state.place }; if (key) place[i] = key; else delete place[i];
    set({ place }); setMsg('');
  };
  const move = (k: string, to: number) => { const o = order.filter((x) => x !== k); o.splice(Math.max(0, Math.min(o.length, to)), 0, k); set({ order: o }); };
  type Payload = { kind: 'row'; i: number; fromOv?: boolean } | { kind: 'box'; key: string };
  const rootRef = useRef<HTMLDivElement>(null);
  const poolRef = useRef<HTMLDivElement>(null);
  // The findings sit under the chart (left panel); the paragraphs stay here. Both are drop zones for the same drag.
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => { setSlot(document.getElementById(POOL_SLOT)); }, []);
  // While dragging: the paragraph (or the pool) under the cursor, or where a dragged paragraph would go.
  const [over, setOver] = useState<string | null>(null);
  const [boxAt, setBoxAt] = useState<number | null>(null);
  const dropAt = (x: number, y: number) => {
    const zones = [...Array.from(poolRef.current ? [poolRef.current] : []), ...Array.from(rootRef.current?.querySelectorAll<HTMLElement>('[data-drop]') || [])];
    for (const el of zones) { const r = el.getBoundingClientRect(); if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return el.dataset.drop!; }
    return null;
  };
  const slotAt = (key: string, y: number) => {
    const els = Array.from(rootRef.current?.querySelectorAll<HTMLElement>('[data-box]') || []).filter((el) => el.dataset.box !== key);
    const k = els.findIndex((el) => { const r = el.getBoundingClientRect(); return y < r.top + r.height / 2; });
    return k < 0 ? els.length : k;
  };
  const dropRow = (d: { i: number; fromOv?: boolean }, key: string | null) => {
    if (key === 'pool' || key === null) { if (key === 'pool') { if (d.fromOv) set({ ov: state.ov.filter((x) => x !== d.i) }); else put(d.i, null); } return; }
    if (d.fromOv && key !== 'overview') { const place = { ...state.place, [d.i]: key }; set({ ov: state.ov.filter((x) => x !== d.i), place }); }
    else if (!(key === 'overview' && state.ov.includes(d.i))) put(d.i, key);
  };
  const { drag, start, swallowClick } = usePointerDrag<Payload>({
    onMove: (p, x, y) => { if (p.kind === 'row') setOver(dropAt(x, y)); else setBoxAt(slotAt(p.key, y)); },
    onDrop: (p, x, y) => { if (p.kind === 'row') dropRow(p, dropAt(x, y)); else { const o = order.filter((k) => k !== p.key); o.splice(slotAt(p.key, y), 0, p.key); set({ order: o }); } },
    onEnd: () => { setOver(null); setBoxAt(null); },
  });
  useFlip(rootRef, true);
  useFlip(poolRef, true);
  const dragRow = drag && drag.p.kind === 'row' ? drag.p : null, dragBox = drag && drag.p.kind === 'box' ? drag.p.key : null;
  // A dragged paragraph takes its new place in the list as it moves.
  const shownOrder = dragBox && boxAt !== null ? (() => { const o = order.filter((k) => k !== dragBox); o.splice(boxAt, 0, dragBox); return o; })() : order;
  const boxes = boxesOf(shownOrder);
  /** Would this paragraph take the dragged finding? (Tổng quan only takes the big picture.) */
  const takes = (key: string) => !dragRow || key !== 'overview' || (!state.ov.includes(dragRow.i) && bigPicture(state.found[dragRow.i].row));
  const srcOf = (i: number, fromOv: boolean) => !!dragRow && dragRow.i === i && !!dragRow.fromOv === fromOv;
  const pool = state.found.map((f, i) => ({ f, i })).filter((x) => !state.place[x.i]);
  const ready = planReady(state);
  const askArrange = async () => {
    if (thinking) return;
    if (arr && !arrShown) { setArrShown(true); return; }
    setArr(null); setArrShown(false); setThinking(true);
    const current = { overview: state.ov, bodies: Object.fromEntries(['b1', 'b2', 'b3'].map((k) => [k, indexesIn(state, k)])) };
    let a: Arrangement | null = null;
    try { a = (await postAi<{ arrangement: Arrangement | null }>('task1-arrange', { promptId: prompt.id, found: rowsAll, current })).arrangement; } catch { /* busy or out of uses: the rule below */ }
    setArr(a || ruleArrangement(prompt, rowsAll)); setThinking(false);
  };
  const applyArrange = () => {
    if (!arr) return;
    set({ ov: arr.overview, place: Object.fromEntries(arr.bodies.flatMap((b) => b.idx.map((i) => [i, b.key]))) });
    setArr(null); setArrShown(false); setMsg('');
  };
  /** The suggested findings a paragraph does not hold yet: shown dashed while the plan is on screen. */
  const ghostsOf = (key: string) => {
    if (!arr || !arrShown) return [];
    const want = key === 'overview' ? arr.overview : arr.bodies.find((b) => b.key === key)?.idx || [];
    const have = indexesIn(state, key);
    return want.filter((i) => !have.includes(i));
  };
  const own = ready && !arr ? wayOfPlan(prompt, rowsAll, indexesIn(state, 'b1'), indexesIn(state, 'b2')) : null;

  const poolPanel = (
    // A portal still bubbles through React, so the panel's click guard after a drag covers it too.
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <span style={{ fontSize: 13, fontWeight: 600, color: CL.ink }}>Điểm nổi bật</span>
      <div ref={poolRef} data-drop="pool"
        style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 2, borderRadius: 12, outline: dragRow && over === 'pool' && state.place[dragRow.i] ? '2px dashed #77A1DD' : 'none', outlineOffset: 2 }}>
        {pool.map(({ f, i }) => (
          <div key={i} data-flip={'p' + i} onPointerDown={(e) => start(e, { kind: 'row', i })} title="Kéo vào một đoạn" style={{ display: 'flex', padding: '7px 8px', borderRadius: 10, background: '#F5F5F5', cursor: drag ? 'grabbing' : 'grab', touchAction: 'none', opacity: srcOf(i, false) ? 0.35 : 1 }}>
            <MiniChips prompt={prompt} row={f.row} white />
          </div>
        ))}
        {!pool.length && <span style={{ fontSize: 12.5, color: CL.ink4 }}>Đã xếp hết.</span>}
      </div>
      {msg && <span role="status" style={{ fontSize: 12.5, lineHeight: 1.5, color: CL.redText }}>{msg}</span>}
    </div>
  );

  return (
    <aside onClickCapture={swallowClick} style={{ minHeight: 0, overflowY: 'auto', borderRadius: 12, border: '1px solid ' + CL.border, background: '#fff' }}>
      <div style={{ display: 'flex', alignItems: 'center', minHeight: 50, padding: '0 20px', borderBottom: '1px solid ' + CL.ink1 }}>
        <span style={{ fontSize: 14.5, fontWeight: 600 }}>Chia đoạn</span><span className="pro-fill" style={{ marginLeft: 'auto' }}><button type="button" className="cl-btn" disabled={thinking} onClick={askArrange} style={{ height: 32, borderRadius: 8, border: 'none', color: '#fff', fontSize: 13, fontWeight: 500, padding: '0 12px', cursor: 'pointer', opacity: thinking ? 0.7 : 1 }}>{arr && !arrShown ? 'Xem cách xếp' : 'Gợi ý'}</button></span>
      </div>
      {(thinking || arr) && (
        <div style={{ margin: '12px 16px 0', borderRadius: 10, background: '#F7F9FD', border: '1px solid #DCE7F7', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {thinking ? <span style={{ alignSelf: 'flex-start' }}><ThinkingLoader size="sm" phases={['Đang xem các điểm của bạn', 'Đang tìm cách chia', 'Đang viết gợi ý']} interval={1800} /></span> : arr && <>
            <span style={{ fontSize: 13.5, fontWeight: 600, color: CL.ink }}>Cách chia: {WAYS[arr.way].name}</span>
            <span style={{ fontSize: 13, lineHeight: 1.55, color: CL.ink7 }}>{arr.hint}</span>
            <span style={{ fontSize: 12.5, lineHeight: 1.5, color: CL.ink5 }}>Lần sau: {WAYS[arr.way].next}</span>
            {arrShown && <span style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
              <button type="button" className="cl-btn cl-primary" onClick={applyArrange} style={{ marginLeft: 'auto', height: 30, borderRadius: 8, border: 'none', color: '#fff', fontSize: 12.5, fontWeight: 500, padding: '0 12px', cursor: 'pointer' }}>Xếp theo gợi ý</button>
            </span>}
          </>}
        </div>
      )}
      <div ref={rootRef} style={{ position: 'relative', padding: '14px 16px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {slot ? createPortal(poolPanel, slot) : poolPanel}
        {boxes.map((b, k) => {
          const isOv = b.key === 'overview', idx = indexesIn(state, b.key), rows = idx.map((i) => state.found[i].row), why = isOv ? null : reasonOf(prompt, rows);
          const items = Array.from(new Set(rows.flatMap((r) => rowItems(prompt, r))));
          const hot = !!dragRow && over === b.key && !(isOv ? dragRow.fromOv : state.place[dragRow.i] === b.key && !dragRow.fromOv), ok = takes(b.key);
          return (
            <div key={b.key} data-box={b.key} data-drop={b.key} data-flip={'b' + b.key} style={{ borderRadius: 12, border: '1px ' + (dragBox === b.key ? 'dashed #77A1DD' : 'solid ' + (hot ? (ok ? '#77A1DD' : '#F5C7B8') : why && why.warn ? '#F5C7B8' : CL.border)), boxShadow: hot ? '0 0 0 3px ' + (ok ? '#DCE7F7' : '#FBE3DB') : 'none', background: dragBox === b.key ? '#F7F9FD' : why && why.warn ? CL.redSoft : '#fff', padding: '8px 10px 12px 12px', display: 'flex', flexDirection: 'column', gap: 8, transition: 'box-shadow .15s, border-color .15s' }}>
              <div onPointerDown={(e) => start(e, { kind: 'box', key: b.key })} title="Kéo để đổi thứ tự đoạn" style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: drag ? 'grabbing' : 'grab', touchAction: 'none', opacity: dragBox === b.key ? 0.4 : 1 }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill={CL.ink4} aria-hidden="true"><circle cx="8" cy="6" r="2" /><circle cx="16" cy="6" r="2" /><circle cx="8" cy="12" r="2" /><circle cx="16" cy="12" r="2" /><circle cx="8" cy="18" r="2" /><circle cx="16" cy="18" r="2" /></svg>
                <span style={{ fontSize: 13, fontWeight: 600 }}>{b.name}</span>
                <span style={{ flex: 1, minWidth: 0, fontSize: 12, color: CL.ink5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{items.join(' · ')}</span>
                <button type="button" className="cl-btn" disabled={k === 0} aria-label={'Đưa ' + b.name + ' lên'} onClick={() => move(b.key, k - 1)} style={{ width: 28, height: 28, borderRadius: 7, border: '1px solid ' + CL.border, background: '#fff', cursor: 'pointer', opacity: k === 0 ? 0.4 : 1 }}>↑</button>
                <button type="button" className="cl-btn" disabled={k === boxes.length - 1} aria-label={'Đưa ' + b.name + ' xuống'} onClick={() => move(b.key, k + 1)} style={{ width: 28, height: 28, borderRadius: 7, border: '1px solid ' + CL.border, background: '#fff', cursor: 'pointer', opacity: k === boxes.length - 1 ? 0.4 : 1 }}>↓</button>
              </div>
              <div style={{ minHeight: 40, borderRadius: 10, border: '1px dashed ' + CL.ink2, background: '#FAFAFA', padding: 5, display: 'flex', flexDirection: 'column', gap: 5 }}>
                {idx.map((i) => (
                  <button key={i} data-flip={(isOv ? 'o' : 'r') + i} type="button" onPointerDown={(e) => start(e, { kind: 'row', i, fromOv: isOv })} onClick={() => (isOv ? set({ ov: state.ov.filter((x) => x !== i) }) : put(i, null))} title="Kéo sang đoạn khác, hoặc bấm để bỏ ra"
                    style={{ display: 'flex', padding: 5, borderRadius: 8, border: 'none', background: '#fff', boxShadow: '0 0 0 1px rgba(0,0,0,.06)', cursor: drag ? 'grabbing' : 'grab', touchAction: 'none', textAlign: 'left', opacity: srcOf(i, isOv) ? 0.35 : 1 }}>
                    <MiniChips prompt={prompt} row={state.found[i].row} noNums={isOv} white />
                  </button>
                ))}
                {ghostsOf(b.key).map((i) => (
                  <div key={'g' + i} title="Gợi ý: điểm này hợp với đoạn này" style={{ display: 'flex', padding: 5, borderRadius: 8, border: '1.5px dashed #77A1DD', background: '#F7F9FD', opacity: 0.75 }}>
                    <MiniChips prompt={prompt} row={state.found[i].row} noNums={isOv} white />
                  </div>
                ))}
                {arrShown && arr && !isOv && arr.bodies.find((x) => x.key === b.key)?.why && <span style={{ fontSize: 12, color: '#2F62C4', padding: '0 4px' }}>{arr.bodies.find((x) => x.key === b.key)!.why}</span>}
                {hot && ok && <div style={{ height: Math.min(drag!.h, 44), borderRadius: 8, border: '1.5px dashed #77A1DD', background: '#F7F9FD' }} />}
                {!idx.length && !ghostsOf(b.key).length && !(hot && ok) && <span style={{ fontSize: 12.5, color: CL.ink4, padding: '4px 6px' }}>{b.empty}</span>}
              </div>
              {why && <span style={{ fontSize: 12.5, lineHeight: 1.5, color: why.warn ? CL.redText : CL.greenText }}>{why.text}</span>}
            </div>
          );
        })}
        <span style={{ fontSize: 12.5, lineHeight: 1.5, color: ready ? CL.greenText : CL.ink5 }}>{ready ? 'Dàn ý xong: có tổng quan, và mỗi đoạn có so sánh của nó.' + (own ? ' Bạn đã chia ' + WAYS[own].name.toLowerCase() + '.' : '') : 'Cần ít nhất một ý trong Tổng quan, Đoạn 1 và Đoạn 2.'}</span>
        {/* The ways to divide, the same on every prompt: folded until opened. */}
        <div style={{ borderRadius: 10, border: '1px solid ' + CL.border, overflow: 'hidden' }}>
          <button type="button" className="cl-btn" aria-expanded={waysOpen} onClick={() => setWaysOpen(!waysOpen)} style={{ width: '100%', display: 'flex', alignItems: 'center', padding: '10px 12px', border: 'none', background: '#fff', fontSize: 13, fontWeight: 600, color: CL.ink, cursor: 'pointer', textAlign: 'left' }}>
            Cách chia đoạn<span aria-hidden="true" style={{ marginLeft: 'auto', color: CL.ink5, transform: waysOpen ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }}>⌄</span>
          </button>
          {waysOpen && <div style={{ padding: '0 12px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {WAY_ORDER.map((k) => (
              <span key={k} style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: arr?.way === k || own === k ? '#2F62C4' : CL.ink }}>{WAYS[k].name}</span>
                <span style={{ fontSize: 12.5, lineHeight: 1.5, color: CL.ink6 }}>{WAYS[k].ask}</span>
              </span>
            ))}
          </div>}
        </div>
      </div>
      {drag && (
        <div aria-hidden="true" style={{ position: 'fixed', left: drag.x - drag.offX, top: drag.y - drag.offY, width: drag.w, zIndex: 60, pointerEvents: 'none', transform: 'rotate(-1.2deg)' }}>
          {drag.p.kind === 'row' ? (
            <div style={{ display: 'flex', padding: 7, borderRadius: 10, background: '#fff', boxShadow: '0 14px 30px -10px rgba(0,0,0,.35), 0 0 0 1px rgba(0,0,0,.06)' }}>
              <MiniChips prompt={prompt} row={state.found[drag.p.i].row} noNums={!!drag.p.fromOv} white />
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', borderRadius: 12, background: '#fff', boxShadow: '0 14px 30px -10px rgba(0,0,0,.35), 0 0 0 1px rgba(0,0,0,.06)' }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill={CL.ink4} aria-hidden="true"><circle cx="8" cy="6" r="2" /><circle cx="16" cy="6" r="2" /><circle cx="8" cy="12" r="2" /><circle cx="16" cy="12" r="2" /><circle cx="8" cy="18" r="2" /><circle cx="16" cy="18" r="2" /></svg>
              <span style={{ fontSize: 13, fontWeight: 600 }}>{boxes.find((b) => b.key === (drag.p as { key: string }).key)?.name}</span>
              <span style={{ fontSize: 12, color: CL.ink5 }}>{indexesIn(state, drag.p.key).length} ý</span>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
