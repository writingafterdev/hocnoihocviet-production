'use client';

import { SavedRecaps } from './SavedRecaps';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { authClient, useSession } from '@/lib/auth-client';
import { useBuyer, usePro } from '@/lib/pro/plan';
import { VerifiedBadge } from '@/components/ui/verified-badge';
import { useGoal } from '@/features/goal/useGoal';
import { attemptStore } from '@/features/attempts/store';
import { task1Store } from '@/features/task1/store';
import { fromTask1, fromTask2, type Item } from '@/features/attempts/AttemptHistory';
import { listAttempts } from '@/core/drill/attempts';
import { bandOf } from '@/features/task2/grading/scoring';
import { Avatar, AvatarPicker } from './Avatar';
import { shrink, useLook } from './look';
import './profile.css';
import { LoginLink } from '@/features/auth/LoginLink';

const DAY = 86400000;
const WEEKS = 26;
const dayKey = (t: number) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
const ddmm = (t: number) => { const d = new Date(t); return `${d.getDate()}/${d.getMonth() + 1}`; };

interface Data { targets: Map<string, number>; t2: Item[]; t1: Item[]; chains: number; grades: { t: number; band: number }[]; days: Map<number, number> }

/** Everything the profile shows, read from the stores the app already has: Task 2 and Task 1 essays (with each grading),
 *  proved mạch ý, and the saved words. A store that fails to load just counts as empty. */
function useProfileData(): Data | null {
  const [d, setD] = useState<Data | null>(null);
  useEffect(() => {
    Promise.all([
      attemptStore.list().catch(() => []),
      task1Store.list().catch(() => []),
      listAttempts().then((l) => (l === 'signed-out' ? [] : l), () => []),
      fetch('/api/vocab/mine', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : { items: [] }), () => ({ items: [] })),
    ]).then(([t2, t1, drills, vocab]) => {
      const days = new Map<number, number>();
      const hit = (t?: number) => { if (t) { const k = dayKey(t); days.set(k, (days.get(k) || 0) + 1); } };
      const grades: Data['grades'] = [];
      const targets = new Map<string, number>();
      for (const a of t2) {
        hit(a.createdAt);
        const h = a.essay?.history ?? [];
        for (const g of h) { hit(g.at); grades.push({ t: g.at, band: bandOf(g.scores.tr, g.scores.cc, g.scores.lr, g.scores.gra) }); }
        const r = a.essay?.review;
        const tg = r?.target ?? a.essay?.target;
        if (tg) targets.set(a.id, tg);
        if (r && r.source === 'ai' && !h.length) { hit(a.updatedAt); grades.push({ t: a.updatedAt, band: bandOf(r.scores.tr, r.scores.cc, r.scores.lr, r.scores.gra) }); }
      }
      for (const a of t1) { hit(a.createdAt); if (a.review) { hit(a.updatedAt); grades.push({ t: a.updatedAt, band: a.review.scores.band }); } }
      for (const x of drills) hit(x.createdAt);
      for (const v of (vocab.items || []) as { createdAt?: number }[]) hit(v.createdAt);
      grades.sort((a, b) => a.t - b.t);
      const recent = (l: (Item | null)[]) => (l.filter(Boolean) as Item[]).sort((a, b) => b.updatedAt - a.updatedAt);
      setD({ targets, t2: recent(t2.map(fromTask2)), t1: recent(t1.map(fromTask1)), chains: drills.length, grades, days });
    });
  }, []);
  return d;
}

function longestStreak(days: Map<number, number>) {
  const keys = [...days.keys()].sort((a, b) => a - b);
  let best = 0, run = 0, prev = 0;
  for (const k of keys) { run = prev && Math.round((k - prev) / DAY) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = k; }
  return best;
}

const Pen = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></svg>;
const Camera = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>;

/** The last WEEKS weeks, a column per week (Monday on top), each day shaded by how much was done that day. */
function Heatmap({ days }: { days: Map<number, number> }) {
  const today = dayKey(Date.now());
  const monday = today - ((new Date(today).getDay() + 6) % 7) * DAY;
  const start = monday - (WEEKS - 1) * 7 * DAY;
  const cells = Array.from({ length: WEEKS * 7 }, (_, i) => {
    const t = dayKey(start + i * DAY + DAY / 2);
    return { t, n: t > today ? -1 : days.get(t) || 0 };
  });
  const tone = (n: number) => (n < 0 ? 'transparent' : n === 0 ? '#EEF1F6' : n === 1 ? '#C9D8F3' : n <= 3 ? '#8CAEE8' : n <= 6 ? '#4F7FD6' : '#2F62C4');
  return (
    <div className="pf-heat" role="img" aria-label={`Hoạt động ${WEEKS} tuần qua`}>
      {cells.map((c) => <span key={c.t} title={c.n >= 0 ? `${ddmm(c.t)}: ${c.n}` : undefined} style={{ background: tone(c.n) }} />)}
    </div>
  );
}

/** Each grading's overall band in order, as a line over a soft blue fill (4 to 9 on the scale). */
function BandChart({ grades }: { grades: Data['grades'] }) {
  const W = 640, H = 160, lo = 4, hi = 9;
  const x = (i: number) => (grades.length === 1 ? W / 2 : (i / (grades.length - 1)) * W);
  const y = (b: number) => H - 8 - ((Math.min(hi, Math.max(lo, b)) - lo) / (hi - lo)) * (H - 24);
  const line = grades.map((g, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(g.band).toFixed(1)}`).join('');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="pf-chart" aria-hidden="true">
      <defs><linearGradient id="pf-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2F62C4" stopOpacity="0.22" /><stop offset="100%" stopColor="#2F62C4" stopOpacity="0" /></linearGradient></defs>
      {[5, 6, 7, 8].map((b) => <line key={b} x1="0" x2={W} y1={y(b)} y2={y(b)} stroke="#E7EAF0" strokeDasharray="3 5" vectorEffect="non-scaling-stroke" />)}
      {grades.length > 1 && <path d={`${line}L${W},${H}L0,${H}Z`} fill="url(#pf-fill)" />}
      {grades.length > 1 && <path d={line} fill="none" stroke="#2F62C4" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />}
      {grades.length === 1 && <circle cx={x(0)} cy={y(grades[0].band)} r="4" fill="#2F62C4" />}
    </svg>
  );
}

/** "Bài gần đây": the latest essays, Task 2 or Task 1, each opening where it was left. */
function Recent({ d }: { d: Data | null }) {
  const [tab, setTab] = useState<'t2' | 't1'>('t2');
  const list = d ? d[tab].slice(0, 6) : [];
  const { band: goal } = useGoal();
  return (
    <section className="pf-card pf-box pf-recent">
      <div className="pf-box-h">
        <h2>Bài gần đây</h2>
        <div role="tablist" aria-label="Bài viết" className="pf-tabs">
          {([['t2', 'Task 2'], ['t1', 'Task 1']] as const).map(([k, l]) => <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}
        </div>
      </div>
      {!d ? <p className="pf-muted">Đang tải…</p> : !list.length ? (
        <div className="pf-none"><p>Chưa có bài {tab === 't2' ? 'Task 2' : 'Task 1'} nào nè.</p><Link href={tab === 't2' ? '/writing' : '/task1'} className="pf-btn">Viết bài</Link></div>
      ) : (
        <ul>
          {list.map((it) => (
            <li key={it.id}>
              <Link href={it.href}>
                <span className="pf-r-text">{it.text}</span>
                <span className="pf-r-meta">{it.category} · {ddmm(it.updatedAt)}</span>
                <b data-none={it.band == null} data-pro={(it.band != null && goal != null && it.band >= (d!.targets.get(it.id) ?? goal)) || undefined}>{it.band != null ? it.band.toFixed(1) : 'Đang viết'}</b>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {d && d[tab].length > 6 && <Link href="/attempts" className="pf-more">Xem tất cả {d[tab].length} bài</Link>}
    </section>
  );
}

/** "Trang cá nhân": who the student is (picture and cover they can change), how much they have done, how their band has
 *  moved and their latest essays, then their account and data. */
export function Profile() {
  const { data: session, isPending } = useSession();
  const pro = usePro();
  const buyer = useBuyer();
  const d = useProfileData();
  const [picking, setPicking] = useState(false);
  const pickRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!picking) return;
    const close = (e: MouseEvent) => { if (!pickRef.current?.contains(e.target as Node)) setPicking(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setPicking(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [picking]);
  const { look, save, failed } = useLook();
  const avatarIn = useRef<HTMLInputElement>(null);
  const coverIn = useRef<HTMLInputElement>(null);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const rename = async () => {
    const n = name.trim();
    if (!n) return;
    setBusy(true);
    const r = await authClient.updateUser({ name: n }).catch(() => null);
    setBusy(false);
    if (r && !r.error) setNaming(false);
  };
  // The username (@name) others tag them with, shown where the email used to be.
  const [handle, setHandle] = useState<string | null>(null);
  const [hEdit, setHEdit] = useState(false);
  const [hVal, setHVal] = useState('');
  const [hErr, setHErr] = useState('');
  useEffect(() => { fetch('/api/me/handle', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((x) => x && setHandle(x.username)).catch(() => {}); }, []);
  const saveHandle = async () => {
    setBusy(true); setHErr('');
    const r = await fetch('/api/me/handle', { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: hVal }) }).catch(() => null);
    setBusy(false);
    if (r?.ok) { setHandle((await r.json()).username); setHEdit(false); return; }
    setHErr(r?.status === 409 ? 'Tên này có người dùng rồi' : r?.status === 400 ? '3–20 ký tự: chữ không dấu, số, dấu chấm hoặc gạch dưới' : 'Chưa lưu được, thử lại nhé');
  };
  const user = (session as unknown as { user?: { name?: string; email?: string; image?: string | null } } | null)?.user;

  const stats = useMemo(() => {
    if (!d) return null;
    const best = d.grades.reduce((m, g) => Math.max(m, g.band), 0);
    return [[String(d.t2.length + d.t1.length), 'Bài đã viết'], [best ? best.toFixed(1) : '–', 'Band cao nhất'], [String(d.chains), 'Mạch ý đã chứng minh'], [`${longestStreak(d.days)} ngày`, 'Chuỗi dài nhất']];
  }, [d]);

  if (!isPending && !session) {
    return <div className="pf"><p className="pf-out">Bạn cần đăng nhập để xem trang cá nhân. <LoginLink next="/account">Đăng nhập</LoginLink></p></div>;
  }

  const pick = (kind: 'avatar' | 'cover') => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    const url = await shrink(f, kind === 'avatar' ? 256 : 1600, kind === 'avatar' ? 256 : 400).catch(() => null);
    if (url) save({ [kind]: url });
  };

  const last = d?.grades.at(-1)?.band;
  const first = d?.grades[0]?.band;
  const moved = last != null && first != null && d!.grades.length > 1 ? last - first : 0;

  return (
    <div className="pf">
      <section className="pf-card pf-me">
        <div className="pf-cover" style={look.cover ? { backgroundImage: `url(${look.cover})` } : undefined}>
          <div className="pf-cover-btns">
            {look.cover && <button type="button" className="pf-chip" onClick={() => save({ cover: null })}>Bỏ ảnh bìa</button>}
            <button type="button" className="pf-chip" onClick={() => coverIn.current?.click()}><Camera />Đổi ảnh bìa</button>
          </div>
        </div>
        <div className="pf-me-in">
          <div className="pf-who">
            <div ref={pickRef} className="pf-av-wrap">
              <button type="button" className="pf-avatar" aria-label="Đổi ảnh đại diện" aria-expanded={picking} onClick={() => setPicking((v) => !v)}>
                <Avatar image={user?.image} look={look} />
                <span className="pf-avatar-cam"><Camera /></span>
              </button>
              <div className="co-fold pf-av-pop" data-open={picking ? '' : undefined}>
                <div inert={!picking} aria-hidden={!picking} style={{ minHeight: 0, overflow: 'hidden' }}>
                  <div className="pf-av-card"><AvatarPicker look={look} image={user?.image} save={save} onUpload={() => { setPicking(false); avatarIn.current?.click(); }} /></div>
                </div>
              </div>
            </div>
            {naming ? (
              <form className="pf-rename" onSubmit={(e) => { e.preventDefault(); rename(); }}>
                <input autoFocus value={name} maxLength={60} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setNaming(false); }} aria-label="Tên của bạn" />
                <button type="submit" className="pf-save" disabled={!name.trim() || busy}>Lưu</button>
                <button type="button" className="pf-cancel" onClick={() => setNaming(false)}>Huỷ</button>
              </form>
            ) : (
              <div className="pf-nameline">
                <h1>{user?.name || ' '}</h1>
                {(pro || buyer) && (look.badge === 'verified'
                  ? <button type="button" className="pf-badge" title={`Đổi sang huy hiệu ${pro ? 'PRO' : 'MACRO'}`} aria-label={`Huy hiệu đã xác minh. Bấm để đổi sang ${pro ? 'PRO' : 'MACRO'}`} onClick={() => save({ badge: null })}><VerifiedBadge decorative tone={pro ? 'pro' : 'buyer'} size={24} /></button>
                  : <button type="button" className="pf-badge" title="Đổi sang dấu tích xanh" aria-label={`Huy hiệu ${pro && buyer ? 'PRO và MACRO' : pro ? 'PRO' : 'MACRO'}. Bấm để đổi sang dấu tích xanh`} onClick={() => save({ badge: 'verified' })}>
                      {pro && <span className="pf-pro">PRO</span>}
                      {buyer && <span className="lab-buy" style={{ marginLeft: pro ? 4 : 0 }}>MACRO</span>}
                    </button>)}
                <button type="button" className="pf-pen" aria-label="Đổi tên" onClick={() => { setName(user?.name || ''); setNaming(true); }}><Pen /></button>
              </div>
            )}
            {hEdit ? (
              <form className="pf-rename pf-handle-form" onSubmit={(e) => { e.preventDefault(); saveHandle(); }}>
                <span className="pf-at" aria-hidden="true">@</span>
                <input autoFocus value={hVal} maxLength={20} onChange={(e) => { setHVal(e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, '')); setHErr(''); }} onKeyDown={(e) => { if (e.key === 'Escape') setHEdit(false); }} aria-label="Tên người dùng" />
                <button type="submit" className="pf-save" disabled={hVal.length < 3 || busy}>Lưu</button>
                <button type="button" className="pf-cancel" onClick={() => setHEdit(false)}>Huỷ</button>
              </form>
            ) : (
              <p className="pf-handle">{handle ? '@' + handle : ' '}{handle && <button type="button" className="pf-pen" aria-label="Đổi tên người dùng" onClick={() => { setHVal(handle); setHErr(''); setHEdit(true); }}><Pen /></button>}</p>
            )}
            {hErr && <p role="alert" className="pf-err">{hErr}</p>}
            {look.avatar && <button type="button" className="pf-link" onClick={() => save({ avatar: null })}>Dùng lại ảnh Google</button>}
            {failed && <p role="alert" className="pf-err">Chưa lưu được ảnh. Thử lại nhé.</p>}
          </div>
          <div className="pf-stats">
            {(stats ?? [['…', 'Bài đã viết'], ['…', 'Band cao nhất'], ['…', 'Mạch ý đã chứng minh'], ['…', 'Chuỗi dài nhất']]).map(([v, l]) => (
              <div key={l}><b>{v}</b><span>{l}</span></div>
            ))}
          </div>
        </div>
        <input ref={avatarIn} type="file" accept="image/*" hidden onChange={pick('avatar')} />
        <input ref={coverIn} type="file" accept="image/*" hidden onChange={pick('cover')} />
      </section>

      <SavedRecaps />

      <div className="pf-grid">
        <div className="pf-col">
          <section className="pf-card pf-box">
            <div className="pf-box-h"><h2>Hoạt động</h2><span className="pf-legend">Ít<i style={{ background: '#EEF1F6' }} /><i style={{ background: '#C9D8F3' }} /><i style={{ background: '#8CAEE8' }} /><i style={{ background: '#4F7FD6' }} /><i style={{ background: '#2F62C4' }} />Nhiều</span></div>
            <Heatmap days={d?.days ?? new Map()} />
          </section>
          <section className="pf-card pf-box pf-band">
            <div className="pf-box-h"><h2>Band qua các lần chấm</h2></div>
            <p className="pf-big">{last != null ? <>{last.toFixed(1)}{moved !== 0 && <em data-up={moved > 0}>{moved > 0 ? '+' : ''}{moved.toFixed(1)}</em>}</> : '–'}</p>
            {d && d.grades.length ? (
              <>
                <BandChart grades={d.grades} />
                <div className="pf-axis"><span>{ddmm(d.grades[0].t)}</span><span>{ddmm(d.grades.at(-1)!.t)}</span></div>
              </>
            ) : <p className="pf-muted">{d ? 'Nộp bài đầu tiên là band của bạn hiện ở đây nè.' : 'Đang tải…'}</p>}
          </section>
        </div>
        <div className="pf-col">
          <Recent d={d} />
        </div>
      </div>
    </div>
  );
}
