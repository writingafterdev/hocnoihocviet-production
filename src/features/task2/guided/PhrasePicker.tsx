'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
import { CL } from '../chainlab/constants';
import { GW_VOCAB_PALETTE, type Segment } from './data';

/** The colour of a sample's n-th cool phrase (the vocab practice palette, in turn). */
export const phraseColor = (k: number) => GW_VOCAB_PALETTE[k % GW_VOCAB_PALETTE.length];

/** Where each cool phrase sits in the sentence, as character ranges. */
export function phraseRanges(seg: Segment) {
  const out: { a: number; b: number; k: number }[] = [];
  (seg.phrases || []).forEach((p, k) => { const a = seg.en.indexOf(p.en); if (a >= 0) out.push({ a, b: a + p.en.length, k }); });
  return out;
}

type SaveState = 'saving' | 'saved' | 'full' | 'error';
const EDGE = /^[\s.,;:!?"“”‘’()]+|[\s.,;:!?"“”‘’()]+$/g;
const key = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** Phrases already in Từ đã lưu, read once per page, so a saved phrase shows as saved. */
let savedOnce: Promise<Set<string>> | null = null;
function loadSaved() {
  savedOnce ??= fetch('/api/vocab/mine', { credentials: 'same-origin' })
    .then((r) => (r.ok ? r.json() : { items: [] }))
    .then((d: { items?: { en: string }[] }) => new Set((d.items || []).map((x) => key(x.en))))
    .catch(() => new Set<string>());
  return savedOnce;
}

/**
 * A written sentence, word by word: its cool phrases in colour, and any run of words can be picked (tap the first word,
 * then the last) and saved to Từ đã lưu. The sentence's own phrases are listed under it with their meaning; a phrase
 * the student picks themselves gets its meaning from the AI when saved.
 */
export function PhrasePicker({ seg, topic }: { seg: Segment; topic?: string }) {
  const [sel, setSel] = useState<{ a: number; b: number } | null>(null);
  const [state, setState] = useState<Record<string, SaveState>>({});
  useEffect(() => { setSel(null); }, [seg.en]);
  useEffect(() => {
    let live = true;
    loadSaved().then((s) => { if (live) setState((st) => { const n = { ...st }; s.forEach((x) => { n[x] ??= 'saved'; }); return n; }); });
    return () => { live = false; };
  }, []);

  // Words with their character range, so a word can take the colour of the phrase it is in.
  const tokens = useMemo(() => {
    const out: { t: string; a: number; b: number }[] = [];
    const re = /\S+/g; let m: RegExpExecArray | null;
    while ((m = re.exec(seg.en))) out.push({ t: m[0], a: m.index, b: m.index + m[0].length });
    return out;
  }, [seg.en]);
  const ranges = useMemo(() => phraseRanges(seg), [seg]);
  const colourOf = (t: { a: number; b: number }) => ranges.find((r) => t.a < r.b && t.b > r.a);
  // Words grouped into runs that share one band: the pick, one cool phrase, or plain text.
  const runs = useMemo(() => {
    const out: { kind: 'none' | 'pick' | number; ids: number[] }[] = [];
    tokens.forEach((t, i) => {
      const kind = sel && i >= sel.a && i <= sel.b ? 'pick' : colourOf(t)?.k ?? 'none';
      const last = out[out.length - 1];
      if (last && last.kind === kind) last.ids.push(i); else out.push({ kind, ids: [i] });
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokens, ranges, sel]);

  const tap = (i: number) => setSel((s) => (!s ? { a: i, b: i } : s.a === s.b ? (i === s.a ? null : { a: Math.min(s.a, i), b: Math.max(s.a, i) }) : { a: i, b: i }));
  const picked = sel ? seg.en.slice(tokens[sel.a].a, tokens[sel.b].b).replace(EDGE, '') : '';
  const own = (seg.phrases || []).find((p) => key(p.en) === key(picked));

  const save = async (en: string, vi?: string) => {
    const k = key(en);
    if (state[k] === 'saving' || state[k] === 'saved') return;
    setState((s) => ({ ...s, [k]: 'saving' }));
    try {
      const r = await fetch('/api/vocab/mine', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ en, ...(vi ? { vi } : { ctx: seg.en }), skill: 'task2', topic }) });
      setState((s) => ({ ...s, [k]: r.ok ? 'saved' : r.status === 409 ? 'full' : 'error' }));
    } catch { setState((s) => ({ ...s, [k]: 'error' })); }
  };
  const label = (k: string) => {
    const st = state[key(k)];
    return st === 'saving' ? 'Đang lưu…' : st === 'saved' ? 'Đã lưu' : st === 'full' ? 'Sổ từ đã đầy' : st === 'error' ? 'Thử lại' : 'Lưu';
  };
  const btn = (en: string, primary: boolean): React.CSSProperties => {
    const done = state[key(en)] === 'saved';
    return { flexShrink: 0, height: 32, display: 'inline-flex', alignItems: 'center', padding: '0 12px', borderRadius: 8, border: primary && !done ? 'none' : '1px solid ' + CL.ink2, background: done ? CL.mintSoft : primary ? '#2F62C4' : '#fff', color: done ? CL.greenText : primary ? '#fff' : CL.ink8, fontFamily: CL.sans, fontSize: 13, fontWeight: 500, cursor: done ? 'default' : 'pointer' };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <p style={{ margin: 0, fontFamily: CL.serif, fontSize: 15.5, lineHeight: 2, color: CL.ink8, textAlign: 'left' }}>
        {runs.map((r, ri) => {
          const word = (i: number) => (
            <span key={i} role="button" tabIndex={0} onClick={() => tap(i)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(i); } }} style={{ cursor: 'pointer' }}>{tokens[i].t}</span>
          );
          const words = r.ids.flatMap((i, n) => (n ? [' ', word(i)] : [word(i)]));
          const gap = ri < runs.length - 1 ? ' ' : '';
          if (r.kind === 'none') return <Fragment key={ri}>{words}{gap}</Fragment>;
          // Same band as the vocab practice paragraphs: soft colour, small round corners. A pick is the soft brand blue with a blue underline.
          const band: React.CSSProperties = r.kind === 'pick'
            ? { background: '#DCE7F7', color: '#2F62C4', boxShadow: 'inset 0 -2px 0 #2F62C4' }
            : { background: phraseColor(r.kind).hl };
          return <Fragment key={ri}><span style={{ ...band, borderRadius: 3, padding: '0 2px', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}>{words}</span>{gap}</Fragment>;
        })}
      </p>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, padding: '6px 6px 6px 14px', borderRadius: 10, background: '#F7F9FD', border: '1px solid #DCE7F7' }}>
        {picked ? (
          <>
            <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontFamily: CL.serif, fontSize: 15, fontWeight: 600, color: CL.ink }}>{picked}</span>
              {own && <span style={{ fontFamily: CL.sans, fontSize: 12.5, color: CL.ink5 }}>{own.vi}</span>}
            </span>
            <button type="button" className="cl-btn" onClick={() => save(picked, own?.vi)} style={btn(picked, true)}>{label(picked)}</button>
          </>
        ) : <span style={{ fontFamily: CL.sans, fontSize: 13, color: CL.ink5 }}>Bấm từ đầu rồi từ cuối để chọn cụm muốn lưu</span>}
      </div>

      {!!seg.phrases?.length && (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column' }}>
          {seg.phrases.map((p, k) => (
            <li key={p.en} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderTop: '1px solid ' + CL.ink1 }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, flexShrink: 0, background: phraseColor(k).hl }} />
              <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontFamily: CL.serif, fontSize: 14.5, fontWeight: 600, color: CL.ink }}>{p.en}</span>
                <span style={{ fontFamily: CL.sans, fontSize: 12.5, color: CL.ink5 }}>{p.vi}</span>
              </span>
              <button type="button" className="cl-btn" onClick={() => save(p.en, p.vi)} style={btn(p.en, false)}>{label(p.en)}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
