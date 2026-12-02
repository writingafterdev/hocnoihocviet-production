'use client';

import { useRef, useState } from 'react';
import type { T1Prompt } from '@/content/task1';
import type { ResolvedChoose, T1Opt, T1Q } from '@/content/task1-choose';
import { CL } from '../task2/chainlab/constants';
import { MAX_PARAS, qDone, tilesOf, type ChooseState, type Derived, type Finding } from './choose';
import { usePointerDrag } from './drag';

export type ChooseStep = 'overview' | 'main' | 'items' | 'plan';

interface Props {
  prompt: T1Prompt;
  set: ResolvedChoose;
  d: Derived;
  st: ChooseState;
  update: (patch: Partial<ChooseState>) => void;
  step: ChooseStep;
  item: string;
  setItem: (k: string) => void;
  /** The option last picked: lit on the chart. */
  focus: string | null;
  setFocus: (id: string | null) => void;
}

const panel: React.CSSProperties = { minHeight: 0, borderRadius: 12, border: '1px solid ' + CL.border, background: '#fff', display: 'flex', flexDirection: 'column', overflow: 'hidden' };
const label: React.CSSProperties = { fontSize: 12, fontWeight: 600, color: CL.ink6 };
const Dot = ({ color, size = 9 }: { color: string; size?: number }) => <span aria-hidden="true" style={{ width: size, height: size, borderRadius: 2, background: color, flexShrink: 0 }} />;

function ChipTag({ name, color }: { name: string; color: string }) {
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 24, padding: '0 7px 0 5px', borderRadius: 7, border: '1px solid ' + CL.ink2, background: '#fff', fontSize: 12, fontWeight: 500, color: CL.ink }}><Dot color={color} />{name}</span>;
}

/** The habit to carry to the next prompt: a soft yellow block, the bulb in a small tile. */
export function NextTime({ children }: { children: React.ReactNode }) {
  return (
    <div className="t1-pop" style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '10px 12px', borderRadius: 10, background: '#FFF7E3' }}>
      <span aria-hidden="true" style={{ flexShrink: 0, width: 26, height: 26, borderRadius: 8, background: '#FFE7A8', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#8A5A00" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" /></svg>
      </span>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: '#8A5A00' }}>Lần sau</span>
        <span style={{ fontSize: 13.5, lineHeight: 1.5, color: '#3D2A00' }}>{children}</span>
      </span>
    </div>
  );
}

/** ① ② ③ ④ in the right column: the questions, Mục chính, the findings so far, and Chia đoạn. */
export function ChoosePanel(p: Props) {
  const { set, d, step, item } = p;
  const title = step === 'overview' ? 'Tổng quan: biểu đồ nói gì nhất?' : step === 'main' ? 'Mục nào đáng nói riêng?' : step === 'plan' ? 'Chia đoạn' : d.walkName(item);
  const groups = step === 'overview' ? set.overview : step === 'items' ? set.walk[item] || [] : [];
  return (
    <aside style={panel}>
      <div style={{ padding: '14px 18px 12px', borderBottom: '1px solid ' + CL.ink1 }}>
        <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: CL.ink }}>{title}</h2>
      </div>
      {step === 'items' && (
        <div role="tablist" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', padding: '12px 18px 0' }}>
          {d.walkKeys.map((k) => {
            const on = k === item;
            return (
              <button key={k} type="button" role="tab" aria-selected={on} className="cl-btn" onClick={() => { p.setItem(k); p.setFocus(null); }}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 30, padding: '0 10px', borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 12.5, fontWeight: 500, background: on ? '#EEF3FC' : '#fff', color: on ? '#2F62C4' : CL.ink7, boxShadow: on ? 'none' : '0 0 0 1px rgba(0,0,0,.1)' }}>
                <span style={{ display: 'inline-flex', gap: 2 }}>{d.walkColors(k).map((c, i) => <Dot key={i} color={c} />)}</span>
                {d.walkName(k)}
                {d.itemDone(k) && <span style={{ color: CL.green, fontWeight: 700 }} aria-label="Xong">✓</span>}
              </button>
            );
          })}
        </div>
      )}
      <div className="cl-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '14px 18px 20px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        {step === 'main' && <MainStep {...p} />}
        {groups.map((q) => <QuestionGroup key={q.q + q.opts[0].id} q={q} {...p} />)}
        {step === 'items' && <Findings d={d} item={item} />}
        {step === 'plan' && <PlanStep {...p} />}
      </div>
    </aside>
  );
}

function QuestionGroup({ q, d, st, update, setFocus }: Props & { q: T1Q }) {
  const done = qDone(q, d.picks);
  const shown = done ? q.opts.filter((o) => o.ok) : q.opts;
  const pick = (o: T1Opt) => { if (!d.picks.has(o.id)) update({ picks: [...st.picks, o.id] }); setFocus(o.id); };
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <span style={label}>{q.q}</span>
      <div style={{ border: '1px solid ' + CL.ink2, borderRadius: 10, overflow: 'hidden', background: '#fff' }}>
        {shown.map((o, i) => <OptionRow key={o.id} o={o} first={i === 0} done={done} d={d} st={st} update={update} onPick={() => pick(o)} />)}
      </div>
      {q.opts.some((o) => o.ok && d.picks.has(o.id)) && <NextTime>{q.next.charAt(0).toUpperCase() + q.next.slice(1)}</NextTime>}
    </section>
  );
}

function OptionRow({ o, first, done, d, st, update, onPick }: { o: T1Opt; first: boolean; done: boolean; d: Derived; st: ChooseState; update: Props['update']; onPick: () => void }) {
  const picked = d.picks.has(o.id), ok = picked && o.ok, bad = picked && !o.ok;
  const [open, setOpen] = useState(false);
  const typed = st.typed[o.id] || '';
  const { tiles, done: typedDone } = ok ? tilesOf(o, typed) : { tiles: [], done: false };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', background: ok ? CL.mintSoft : bad ? '#FBEBE6' : '#fff', borderTop: first ? 'none' : '1px solid ' + (done ? '#E3F0DE' : '#EDEDED') }}>
      <div style={{ display: 'flex', alignItems: 'center' }}>
        <button type="button" onClick={onPick} aria-pressed={picked} style={{ flex: 1, textAlign: 'left', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minHeight: 42, padding: '8px 12px', border: 'none', background: 'transparent', cursor: 'pointer', fontFamily: 'inherit', fontSize: 13.5, lineHeight: 1.4, color: CL.ink }}>
          {o.who.map((w) => { const c = d.chip(w); return <ChipTag key={w} name={c.name} color={c.color} />; })}
          <span style={{ flex: 1, minWidth: 140 }}>{o.text}</span>
          {ok && <span style={{ color: CL.green, fontWeight: 700 }} aria-label="Đúng">✓</span>}
          {bad && <span style={{ color: CL.redText, fontWeight: 700 }} aria-label="Chưa đúng">✕</span>}
        </button>
        {ok && (
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
            style={{ flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 4, height: 30, marginRight: 8, padding: '0 8px', border: 'none', borderRadius: 8, background: 'transparent', cursor: 'pointer', fontFamily: 'inherit', fontSize: 12.5, fontWeight: 600, color: typedDone ? CL.greenText : '#2F62C4', whiteSpace: 'nowrap' }}>
            {typedDone ? '✓ Đã viết' : 'Viết thành câu'}
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: open ? 'rotate(90deg)' : 'none', transition: 'transform .15s' }}><path d="M9 6l6 6-6 6" /></svg>
          </button>
        )}
      </div>
      {bad && <span className="t1-pop" style={{ fontSize: 12.5, lineHeight: 1.5, color: CL.redText, padding: '0 12px 9px' }}>{o.why}</span>}
      {ok && open && (
        <div className="t1-pop" style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '10px 12px 12px', background: '#fff', borderTop: '1px solid #E3F0DE' }}>
          <span style={{ fontSize: 15, fontWeight: 600, lineHeight: 1.5, color: CL.ink }}>{o.vi}</span>
          <span style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {tiles.map((t, i) => (
              <span key={i} style={{ borderRadius: 6, padding: '2px 7px', fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12.5, border: '1px solid ' + (t.state === 'good' ? '#BFE0B5' : t.state === 'bad' ? '#F0C7BE' : CL.ink2), background: t.state === 'good' ? CL.mintSoft : t.state === 'bad' ? '#FBEBE6' : '#fff', color: t.state === 'good' ? CL.greenText : t.state === 'bad' ? CL.redText : CL.ink5 }}>{t.t}</span>
            ))}
          </span>
          <textarea className="co-ta" rows={2} value={typed} onChange={(e) => update({ typed: { ...st.typed, [o.id]: e.target.value } })} aria-label="Gõ câu tiếng Anh" placeholder="Gõ câu tiếng Anh…"
            style={{ resize: 'none', boxSizing: 'border-box', width: '100%', border: '1px solid #77A1DD', borderRadius: 8, boxShadow: '0 0 0 3px #EEF3FC', outline: 'none', padding: '8px 12px', fontFamily: CL.serif, fontSize: 14, lineHeight: 1.55, color: CL.ink, background: '#fff' }} />
        </div>
      )}
    </div>
  );
}

function MainStep({ prompt, set, d, st, update }: Props) {
  const main = set.main!;
  const toggle = (k: string) => update({ mainSel: st.mainSel.includes(k) ? st.mainSel.filter((x) => x !== k) : [...st.mainSel, k], mainChecked: false });
  // On a prompt with several charts, the choices are split by chart.
  const secs = set.units.every((u) => u.sec) ? [...new Set(set.units.map((u) => u.sec!))] : [''];
  const secTitle = (s: string) => set.secTitles?.[s] || prompt.parts.find((x) => x.id === s)?.title || s;
  const notes = st.mainChecked ? set.units.filter((u) => st.mainSel.includes(u.key) || main.correct.includes(u.key)).map((u) => {
    const [isMain, text] = main.why[u.key] || [false, ''];
    const right = st.mainSel.includes(u.key) === isMain;
    return { key: u.key, name: u.name, text: (isMain ? 'nên nói riêng: ' : 'không cần nói riêng: ') + text, right };
  }) : [];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {secs.map((s) => (
        <div key={s || 'all'} style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          {s && <span style={label}>{secTitle(s)}</span>}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {set.units.filter((u) => !s || u.sec === s).map((u) => {
              const on = st.mainSel.includes(u.key), verdict = st.mainChecked ? (on === main.correct.includes(u.key) ? 'ok' : 'bad') : null;
              return (
                <button key={u.key} type="button" aria-pressed={on} className="cl-btn" onClick={() => toggle(u.key)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 34, padding: '0 12px', borderRadius: 8, cursor: 'pointer', fontSize: 13, fontWeight: 500, background: on ? '#EEF3FC' : '#fff', color: on ? '#2F62C4' : CL.ink7, border: '1px solid ' + (verdict === 'bad' ? '#F0C7BE' : on ? '#B9CCEE' : CL.ink2) }}>
                  <Dot color={u.color || CL.ink4} />{u.name}
                  {st.mainChecked && on && verdict === 'ok' && <span style={{ color: CL.green, fontWeight: 700 }}>✓</span>}
                  {verdict === 'bad' && <span style={{ color: CL.redText, fontWeight: 700 }}>✕</span>}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <button type="button" className="cl-btn cl-primary" disabled={!st.mainSel.length} onClick={() => update({ mainChecked: true })}
        style={{ alignSelf: 'flex-start', height: 34, borderRadius: 8, border: 'none', fontSize: 13, fontWeight: 500, padding: '0 14px', cursor: st.mainSel.length ? 'pointer' : 'default' }}>Kiểm tra</button>
      {notes.map((n) => (
        <div key={n.key} className="t1-pop" style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13, lineHeight: 1.5, color: n.right ? CL.greenText : CL.redText }}>
          <span style={{ fontWeight: 700 }}>{n.right ? '✓' : '✕'}</span><span><b style={{ fontWeight: 600 }}>{n.name}</b>: {n.text}</span>
        </div>
      ))}
      {d.mainOk && (
        <div className="t1-pop" style={{ display: 'flex', flexDirection: 'column', gap: 6, borderRadius: 10, background: '#F7F9FD', padding: '10px 12px' }}>
          {main.groups.map((g) => <span key={g.key} style={{ fontSize: 13, lineHeight: 1.5, color: CL.ink8 }}>{g.preview}</span>)}
        </div>
      )}
      {d.mainOk && <NextTime>Trước khi viết, chọn 2–3 mục nổi bật nhất (lớn nhất, nhỏ nhất, khác thường) để nói riêng; các mục còn lại gộp lại và chỉ nêu khoảng số.</NextTime>}
    </div>
  );
}

/** Điểm đã có: the right picks under Tổng quan and each item or group, the current one in blue. */
function Findings({ d, item }: { d: Derived; item: string }) {
  if (!d.tree.some((s) => s.rows.length)) return null;
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <span style={label}>Điểm đã có</span>
      {d.tree.map((s) => {
        const cur = s.key === item;
        return (
          <div key={s.key} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 600, color: cur ? '#2F62C4' : CL.ink8 }}>
              <span style={{ display: 'inline-flex', gap: 2 }}>{s.colors.map((c, i) => <Dot key={i} color={c} />)}</span>{s.title}
            </span>
            {s.rows.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginLeft: 4, paddingLeft: 12, borderLeft: '2px solid ' + (cur ? '#77A1DD' : '#DCE7F7') }}>
                {s.rows.map((r) => <FindingLine key={r.id} r={r} />)}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
function FindingLine({ r }: { r: Finding }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: 13, lineHeight: 1.5, color: CL.ink8 }}>
      {r.who.map((w) => <ChipTag key={w.name} name={w.name} color={w.color} />)}<span>{r.text}</span>
    </div>
  );
}

type Drag = { key: string };

/** ④ Chia đoạn: each item or group is one card, dragged into a body paragraph; only the hard rules are checked. */
function PlanStep({ d, st, update }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState<string | null>(null);
  const zoneAt = (x: number, y: number) => {
    for (const el of Array.from(root.current?.querySelectorAll<HTMLElement>('[data-drop]') || [])) {
      const r = el.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return el.dataset.drop!;
    }
    return null;
  };
  const place = (k: string, to: number) => update({ paras: { ...st.paras, [k]: to } });
  const { drag, start, swallowClick } = usePointerDrag<Drag>({
    onMove: (_p, x, y) => setOver(zoneAt(x, y)),
    onDrop: (pl, x, y) => { const z = zoneAt(x, y); if (z !== null) place(pl.key, Number(z)); },
    onEnd: () => setOver(null),
  });
  const removePara = (i: number) => {
    const paras: Record<string, number> = {};
    Object.entries(st.paras).forEach(([k, v]) => { paras[k] = v === i ? 0 : v > i ? v - 1 : v; });
    update({ paras, paraN: d.n - 1 });
  };
  const useAlt = () => {
    if (!d.alt) return;
    const paras: Record<string, number> = {};
    d.alt.d1.forEach((k) => (paras[k] = 1)); d.alt.d2.forEach((k) => (paras[k] = 2));
    update({ paras, paraN: 2 });
  };
  const tray = d.inPara(0);
  const card = (k: string) => {
    const s = d.tree.find((t) => t.key === k)!;
    const lifted = drag?.p.key === k;
    return (
      <div key={k} onPointerDown={(e) => start(e, { key: k })} onClickCapture={swallowClick}
        style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '8px 10px', borderRadius: 10, border: '1px solid ' + CL.ink2, background: '#fff', cursor: 'grab', touchAction: 'none', opacity: lifted ? 0.35 : 1, boxShadow: '0 1px 2px rgba(0,0,0,.04)' }}>
        <CardBody k={k} d={d} title={s.title} />
      </div>
    );
  };
  const zone = (i: number) => {
    const ks = d.inPara(i), err = d.errOf(i), hot = over === String(i);
    return (
      <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div data-drop={String(i)} style={{ display: 'flex', flexDirection: 'column', gap: 6, minHeight: 64, padding: 8, borderRadius: 10, border: '1.5px dashed ' + (err ? '#F0C7BE' : hot ? '#77A1DD' : ks.length ? '#DCE7F7' : '#C9D8F0'), background: err ? '#FDF5F2' : hot ? '#EEF3FC' : '#F7F9FD' }}>
          <span style={{ display: 'flex', alignItems: 'center', padding: '0 2px' }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: '#2F62C4' }}>Đoạn {i}</span>
            {d.n > 1 && <button type="button" onClick={() => removePara(i)} aria-label={'Bỏ Đoạn ' + i} style={{ marginLeft: 'auto', width: 24, height: 24, border: 'none', borderRadius: 6, background: 'transparent', color: '#8AA2CC', fontSize: 15, lineHeight: 1, cursor: 'pointer' }}>×</button>}
          </span>
          {ks.map(card)}
        </div>
        {err && <span className="t1-pop" style={{ fontSize: 12.5, lineHeight: 1.5, color: CL.redText, padding: '0 4px' }}>{err}</span>}
      </div>
    );
  };
  return (
    <div ref={root} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {tray.length > 0 && (
        <div data-drop="0" style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingBottom: 10, borderBottom: '1px solid ' + CL.ink1, borderRadius: over === '0' ? 10 : 0, background: over === '0' ? '#FAFAFA' : 'transparent' }}>
          {tray.map(card)}
        </div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '8px 12px', borderRadius: 10, background: CL.panel }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: CL.ink5 }}>Tổng quan</span>
        {d.tree[0].rows.map((r) => <span key={r.id} style={{ fontSize: 12.5, lineHeight: 1.45, color: CL.ink6 }}>{r.text}</span>)}
      </div>
      {d.paraNums.map(zone)}
      {d.n < MAX_PARAS && <button type="button" className="cl-btn" onClick={() => update({ paraN: d.n + 1 })} style={{ alignSelf: 'flex-start', height: 32, padding: '0 12px', borderRadius: 8, border: '1px solid #DCE7F7', background: '#fff', color: '#2F62C4', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}>+ Thêm đoạn</button>}
      {d.n === 1 && <span style={{ fontSize: 12.5, lineHeight: 1.5, color: CL.redText, padding: '0 4px' }}>Chỉ một đoạn thân bài thì bài thành một khối dài: tách ít nhất làm hai.</span>}
      {d.planOk && (
        <div className="t1-pop" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3, padding: '10px 12px', borderRadius: 10, background: CL.mintSoft }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: CL.greenText }}>{d.match ? 'Bạn đang chia ' + d.match.way : 'Được, cách chia này ổn'}</span>
            <span style={{ fontSize: 13, lineHeight: 1.5, color: '#1F4D15' }}>{d.verdict}</span>
          </div>
          {d.alt && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1, minWidth: 200 }}>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: CL.ink7 }}>Cũng có thể chia: {d.alt.way}</span>
                <span style={{ fontSize: 12.5, lineHeight: 1.45, color: CL.ink5 }}>Đoạn 1: {d.alt.d1.map(d.walkName).join(', ')} · Đoạn 2: {d.alt.d2.map(d.walkName).join(', ')}</span>
              </span>
              <button type="button" className="cl-btn" onClick={useAlt} style={{ height: 30, padding: '0 10px', borderRadius: 8, border: '1px solid #DCE7F7', background: '#fff', color: '#2F62C4', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}>Đổi sang cách này</button>
            </div>
          )}
          <NextTime>Trước khi kéo, tự hỏi Đoạn 1 nói về điều gì, Đoạn 2 nói về điều gì; trả lời được bằng một câu là chia được.</NextTime>
        </div>
      )}
      {drag && (
        <div aria-hidden="true" style={{ position: 'fixed', left: drag.x - drag.offX, top: drag.y - drag.offY, width: drag.w, zIndex: 50, pointerEvents: 'none', display: 'flex', flexDirection: 'column', gap: 4, padding: '8px 10px', borderRadius: 10, border: '1px solid ' + CL.ink2, background: '#fff', boxShadow: '0 10px 24px -8px rgba(0,0,0,.25)' }}>
          <CardBody k={drag.p.key} d={d} title={d.walkName(drag.p.key)} />
        </div>
      )}
    </div>
  );
}

function CardBody({ k, d, title }: { k: string; d: Derived; title: string }) {
  const s = d.tree.find((t) => t.key === k);
  return (
    <>
      <span style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 600, color: CL.ink }}>
        <span style={{ display: 'inline-flex', gap: 2 }}>{d.walkColors(k).map((c, i) => <Dot key={i} color={c} />)}</span>{title}
        <svg width="14" height="14" viewBox="0 0 24 24" fill={CL.ink4} aria-hidden="true" style={{ marginLeft: 'auto' }}><circle cx="9" cy="6" r="1.6" /><circle cx="15" cy="6" r="1.6" /><circle cx="9" cy="12" r="1.6" /><circle cx="15" cy="12" r="1.6" /><circle cx="9" cy="18" r="1.6" /><circle cx="15" cy="18" r="1.6" /></svg>
      </span>
      {s?.rows.map((r) => <span key={r.id} style={{ fontSize: 12.5, lineHeight: 1.45, color: CL.ink6 }}>{r.text}</span>)}
    </>
  );
}
