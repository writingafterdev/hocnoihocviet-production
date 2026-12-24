'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Segmented } from './AdminKit';
import { CRITERIA } from '@/core/essay/criteria';
import { CUT } from '@/core/essay/cut';
import { quoteAt } from '@/core/essay/repeats';
import type { ChainWork, EssayRow, EssayVersion, EssayWork, ParagraphWork, StudentWork as Work, WorkNote } from '@/core/admin/work';
import { bandText, CRITERION_STYLE } from '@/features/task2/grading/scoring';

type Tab = 'essays' | 'chains' | 'paragraphs';
const when = (t: number) => new Date(t).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' });
const PLAN = { pro: 'Pro', macro: 'MACRO', free: 'Miễn phí' };
const chip = (bg: string, fg: string): React.CSSProperties => ({ borderRadius: 6, background: bg, color: fg, padding: '3px 8px', fontSize: 12.5, fontWeight: 700, whiteSpace: 'nowrap' });
const get = <T,>(q: Record<string, string>): Promise<T> => fetch('/api/admin/work?' + new URLSearchParams(q), { credentials: 'same-origin', cache: 'no-store' }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));

/** A card whose head opens what is under it in place; the content is only drawn once it has been opened. */
function Fold({ head, children, onOpen }: { head: ReactNode; children: ReactNode; onOpen?: () => void }) {
  const [open, setOpen] = useState(false), [drawn, setDrawn] = useState(false);
  return (
    <div className="adm-card" style={{ borderRadius: 14, overflow: 'hidden' }}>
      <button type="button" className="adm-row" aria-expanded={open} onClick={() => { setDrawn(true); setOpen(!open); if (!open) onOpen?.(); }}
        style={{ all: 'unset', boxSizing: 'border-box', width: '100%', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 16, padding: '16px 20px' }}>
        <span style={{ flex: 1, minWidth: 0 }}>{head}</span>
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style={{ flexShrink: 0, transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .3s ease' }}><path d="M4 6l4 4 4-4" fill="none" stroke="#737373" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <div className="co-fold" data-open={open ? '' : undefined} inert={!open}>
        <div style={{ overflow: 'hidden', minHeight: 0 }}><div style={{ borderTop: '1px solid #EEF1F6', padding: 20 }}>{drawn && children}</div></div>
      </div>
    </div>
  );
}

function Note({ n }: { n: Partial<WorkNote> & { label: string } }) {
  const st = n.crit ? CRITERION_STYLE[n.crit] : null;
  return (
    <div style={{ background: '#F7F9FD', borderRadius: 10, padding: '10px 12px', fontSize: 13.5, lineHeight: 1.55, display: 'flex', flexDirection: 'column', gap: 3, overflowWrap: 'anywhere' }}>
      <span style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>{st && <span style={chip(st.soft, st.fg)}>{st.short}</span>}<b style={{ fontWeight: 600 }}>{n.label}</b></span>
      {n.quote && <span style={{ color: '#6E7686' }}>“{n.quote}”</span>}
      {n.text && <span>{n.text}</span>}
      {n.fix && <span style={{ color: '#2D6E1E' }}>→ {n.fix}</span>}
      {n.mine && <span><b style={{ fontWeight: 600 }}>Bạn ấy viết lại: </b>{n.mine === CUT ? '(bỏ câu này)' : n.mine}</span>}
    </div>
  );
}

/** The paragraph with every place a comment quotes marked (or the student's own words there, once they stand in it). */
function Lit({ text, notes }: { text: string; notes: { quote?: string; mine?: string; crit?: string }[] }) {
  const at = notes.flatMap((n) => { const q = [n.quote, n.mine].find((x) => x && text.includes(x)), i = q ? quoteAt(text, { quote: q }) : -1; return i < 0 ? [] : [{ i, end: i + q!.length, st: CRITERION_STYLE[n.crit || 'cc'] || CRITERION_STYLE.cc }]; }).sort((a, b) => a.i - b.i);
  const out: ReactNode[] = [];
  let pos = 0;
  for (const m of at) {
    if (m.i < pos) continue;
    out.push(text.slice(pos, m.i), <mark key={m.i} style={{ background: m.st.soft, color: 'inherit', borderRadius: 3 }}>{text.slice(m.i, m.end)}</mark>);
    pos = m.end;
  }
  return <p style={{ margin: 0, fontSize: 15, lineHeight: 1.75, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{out}{text.slice(pos)}</p>;
}

const Steps = ({ start, end, steps }: { start?: string; end?: string; steps: string[] }) => {
  const rows = [...(start ? [{ t: start, c: '#2D881A' }] : []), ...steps.map((t) => ({ t: t.trim() || '(để trống)', c: t.trim() ? '#77A1DD' : '#D4D4D4' })), ...(end ? [{ t: end, c: '#D2401B' }] : [])];
  return (
    <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
      {rows.map((r, i) => (
        <li key={i} style={{ display: 'flex', gap: 10, fontSize: 14.5, lineHeight: 1.55 }}>
          <span aria-hidden="true" style={{ flexShrink: 0, width: 9, height: 9, borderRadius: 9, marginTop: 7, background: r.c }} />
          <span style={{ minWidth: 0, overflowWrap: 'anywhere', color: r.t === '(để trống)' ? '#A3A3A3' : undefined }}>{r.t}</span>
        </li>
      ))}
    </ol>
  );
};

const two: React.CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(340px, 100%), 1fr))', gap: 24, alignItems: 'start' };
const col: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 };
/** Why nothing came back: out of uses is not a fault of the AI. */
const errText = (code: string) => (code === 'limit' ? 'Bạn ấy hết lượt dùng nên chưa có nhận xét.' : 'AI bị lỗi, bạn ấy không nhận được nhận xét.');

function VersionView({ v }: { v: EssayVersion }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {v.scores && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <span style={{ fontSize: 28, fontWeight: 700, color: '#2F62C4', marginRight: 8 }}>{bandText(v.scores.band, true)}</span>
          {CRITERIA.map(([c]) => <span key={c} style={chip(CRITERION_STYLE[c].soft, CRITERION_STYLE[c].fg)}>{CRITERION_STYLE[c].short} {bandText(v.scores![c as 'tr'])}</span>)}
        </div>
      )}
      {v.summary && <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: '#404040' }}>{v.summary}</p>}
      <div style={v.notes.length ? two : undefined}>
        <div style={{ ...col, gap: 16 }}>
          {v.sections.filter((s) => s.text.trim()).map((s) => <div key={s.id}><div style={{ fontSize: 13, fontWeight: 600, color: '#6E7686', marginBottom: 4 }}>{s.label}</div><Lit text={s.text.trim()} notes={v.notes} /></div>)}
        </div>
        {!!v.notes.length && <div style={col}>{v.notes.map((n, i) => <Note key={i} n={n} />)}</div>}
      </div>
    </div>
  );
}

function EssayOpen({ e, failed }: { e: EssayWork | undefined; failed: boolean }) {
  const [at, setAt] = useState<string | null>(null);
  if (!e) return <p style={{ margin: 0, fontSize: 14, color: '#737373' }}>{failed ? 'Chưa tải được bài này. Đóng lại rồi mở lần nữa giúp mình nha.' : 'Đang tải…'}</p>;
  // Opens on the latest version with comments.
  const v = e.versions.find((x) => x.id === at) || [...e.versions].reverse().find((x) => x.notes.length) || [...e.versions].reverse().find((x) => x.scores) || e.versions[e.versions.length - 1];
  const chains = e.chains.filter((c) => c.length);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {e.versions.length > 1 && <div style={{ overflowX: 'auto' }}><Segmented<string> label="Phiên bản" value={v.id} onChange={setAt} options={e.versions.map((x) => ({ v: x.id, t: x.name + (x.scores ? ' · ' + bandText(x.scores.band, true) : '') }))} /></div>}
      {v && <VersionView v={v} />}
      {!!chains.length && <div style={{ ...col, borderTop: '1px solid #EEF1F6', paddingTop: 16 }}><b style={{ fontSize: 14 }}>Mạch ý trong bài</b><div style={two}>{chains.map((c, i) => <Steps key={i} steps={c} />)}</div></div>}
      {e.notes.trim() && <div style={{ ...col, borderTop: '1px solid #EEF1F6', paddingTop: 16 }}><b style={{ fontSize: 14 }}>Ghi chú của bạn ấy</b><p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{e.notes}</p></div>}
    </div>
  );
}

const title: React.CSSProperties = { display: 'block', fontSize: 14.5, fontWeight: 500, lineHeight: 1.5, overflowWrap: 'anywhere' };
const meta: React.CSSProperties = { display: 'block', fontSize: 13, color: '#6E7686', marginTop: 4 };
const right: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 16 };

function EssayCard({ user, e }: { user: string; e: EssayRow }) {
  const [full, setFull] = useState<EssayWork>(), [failed, setFailed] = useState(false);
  const load = () => { if (!full) { setFailed(false); get<EssayWork>({ user, essay: e.id }).then(setFull, () => setFailed(true)); } };
  const band = e.band === null ? 'Chưa chấm' : e.first !== null && e.first !== e.band ? bandText(e.first, true) + ' → ' + bandText(e.band, true) : bandText(e.band, true);
  return (
    <Fold onOpen={load} head={<span style={right}>
      <span style={{ flex: 1, minWidth: 0 }}><span style={title}>{e.prompt || e.promptId}</span>
        <span style={meta}>{[when(e.updatedAt), e.words + ' từ', e.mode === 'guided' ? 'Có hướng dẫn' : 'Tự viết', e.target ? 'mục tiêu ' + e.target : '', e.sample ? 'bài mẫu của web' : ''].filter(Boolean).join(' · ')}</span></span>
      <span style={e.band === null ? chip('#EEF1F6', '#525C69') : chip('#EEF3FC', '#2F62C4')}>{band}</span>
    </span>}><EssayOpen e={full} failed={failed} /></Fold>
  );
}

function ChainCard({ c }: { c: ChainWork }) {
  const last = c.tries[c.tries.length - 1], ok = c.tries.some((t) => t.good), n = c.tries.filter((t) => t.checked).length;
  return (
    <Fold head={<span style={right}>
      <span style={{ flex: 1, minWidth: 0 }}><span style={title}>{c.sentence || (c.start && c.end ? c.start + ' → ' + c.end : c.start || c.end || c.ref)}</span>
        <span style={meta}>{when(last.at)}{n ? ' · ' + n + ' lần Kiểm tra' : ''}</span></span>
      <span style={ok ? chip('#EDF7EA', '#2D6E1E') : chip('#FFF0EB', '#B33A1A')}>{ok ? 'Đã đạt' : 'Chưa đạt'}</span>
    </span>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {c.tries.map((t, i) => (
          <div key={i} style={{ ...col, ...(i ? { borderTop: '1px solid #EEF1F6', paddingTop: 20 } : {}) }}>
            <b style={{ fontSize: 14 }}>{(t.checked ? 'Lần ' + (i + 1) : 'Bản đã đạt') + ' · ' + when(t.at)}</b>
            <div style={t.notes.length || t.error ? two : undefined}>
              <Steps start={c.start} end={c.end} steps={t.steps} />
              {(!!t.notes.length || t.error) && <div style={col}>{t.error ? <Note n={{ label: errText(t.error) }} /> : t.notes.map((x, k) => <Note key={k} n={x} />)}</div>}
            </div>
          </div>
        ))}
      </div>
    </Fold>
  );
}

const ParagraphCard = ({ p }: { p: ParagraphWork }) => (
  <Fold head={<><span style={title}>{p.sentence || p.text.slice(0, 120)}</span><span style={meta}>{when(p.at)} · {p.text.trim().split(/\s+/).length} từ{p.error ? (p.error === 'limit' ? ' · hết lượt' : ' · AI bị lỗi') : p.notes.length ? ' · ' + p.notes.length + ' nhận xét' : ''}</span></>}>
    <div style={p.notes.length || p.error ? two : undefined}>
      <Lit text={p.text.trim()} notes={p.notes} />
      {(!!p.notes.length || p.error) && <div style={col}>{p.error ? <Note n={{ label: errText(p.error) }} /> : p.notes.map((x, k) => <Note key={k} n={x} />)}</div>}
    </div>
  </Fold>
);

/** Admin "Học viên" → one student: every essay with its versions, every mạch ý at each "Kiểm tra" (passed or not) and every paragraph, with what the AI said. Read only. */
export function StudentWork({ user, onBack }: { user: string; onBack: () => void }) {
  const [w, setW] = useState<Work | null>(null), [failed, setFailed] = useState(false), [tab, setTab] = useState<Tab>('essays');
  useEffect(() => {
    let on = true;
    get<Work>({ user }).then((d) => { if (!on) return; setW(d); setTab(d.essays.length ? 'essays' : d.chains.length ? 'chains' : d.paragraphs.length ? 'paragraphs' : 'essays'); }, () => on && setFailed(true));
    return () => { on = false; };
  }, [user]);
  const n = w ? w[tab].length : 0;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <button type="button" className="adm-btn sm" onClick={onBack} style={{ alignSelf: 'flex-start' }}>← Tất cả học viên</button>
      {!w && <p role={failed ? 'alert' : undefined} style={{ margin: 0, fontSize: 14, color: failed ? '#B33A1A' : '#737373' }}>{failed ? 'Chưa tải được bài của bạn này. Tải lại trang giúp mình nha.' : 'Đang tải…'}</p>}
      {w && <>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 12 }}>
          <h2 style={{ margin: 0, fontSize: 24, fontWeight: 700, letterSpacing: '-.02em', overflowWrap: 'anywhere' }}>{w.student.name}</h2>
          <span style={{ fontSize: 14, color: '#6E7686' }}>{w.student.email} · {PLAN[w.student.plan]}</span>
        </div>
        <div style={{ overflowX: 'auto' }}><Segmented<Tab> label="Loại bài" value={tab} onChange={setTab} options={[{ v: 'essays', t: 'Bài viết ' + w.essays.length }, { v: 'chains', t: 'Mạch ý ' + w.chains.length }, { v: 'paragraphs', t: 'Đoạn văn ' + w.paragraphs.length }]} /></div>
        <div key={tab} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {tab === 'essays' ? w.essays.map((e) => <EssayCard key={e.id} user={user} e={e} />)
            : tab === 'chains' ? w.chains.map((c) => <ChainCard key={c.key} c={c} />)
            : w.paragraphs.map((p) => <ParagraphCard key={p.at + p.text.slice(0, 20)} p={p} />)}
          {tab === 'essays' && w.more && <p style={{ margin: 0, fontSize: 13.5, color: '#737373' }}>Mình chỉ hiện {w.essays.length} bài mới nhất.</p>}
          {!n && <p style={{ margin: 0, padding: '28px 0', fontSize: 14, color: '#737373' }}>{tab === 'essays' ? 'Bạn ấy chưa viết bài nào.' : tab === 'chains' ? 'Bạn ấy chưa kiểm tra mạch ý nào.' : 'Bạn ấy chưa gửi đoạn văn nào.'}</p>}
        </div>
      </>}
    </div>
  );
}
