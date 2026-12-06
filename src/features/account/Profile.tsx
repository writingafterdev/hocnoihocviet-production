'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useSession } from '@/lib/auth-client';
import { usePro } from '@/lib/pro';
import { attemptStore } from '@/features/attempts/store';
import { task1Store } from '@/features/task1/store';
import { listAttempts } from '@/features/drill/drill-attempts';
import { bandOf } from '@/features/task2/desk/scoring';
import { AccountData } from './Account';
import './profile.css';

const DAY = 86400000;
const WEEKS = 30;
const dayKey = (t: number) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
const ddmm = (t: number) => { const d = new Date(t); return `${d.getDate()}/${d.getMonth() + 1}`; };
const initials = (name: string) => name.trim().split(/\s+/).slice(-2).map((w) => w[0]).join('').toUpperCase();

interface Data { essays: number; chains: number; grades: { t: number; band: number }[]; days: Map<number, number> }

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
      for (const a of t2) {
        hit(a.createdAt);
        const h = a.essay?.history ?? [];
        for (const g of h) { hit(g.at); grades.push({ t: g.at, band: bandOf(g.scores.tr, g.scores.cc, g.scores.lr, g.scores.gra) }); }
        const r = a.essay?.review;
        if (r && r.source === 'ai' && !h.length) { hit(a.updatedAt); grades.push({ t: a.updatedAt, band: bandOf(r.scores.tr, r.scores.cc, r.scores.lr, r.scores.gra) }); }
      }
      for (const a of t1) { hit(a.createdAt); if (a.review) { hit(a.updatedAt); grades.push({ t: a.updatedAt, band: a.review.scores.band }); } }
      for (const x of drills) hit(x.createdAt);
      for (const v of (vocab.items || []) as { createdAt?: number }[]) hit(v.createdAt);
      grades.sort((a, b) => a.t - b.t);
      const written = t2.filter((a) => (a.essay?.drafts && Object.values(a.essay.drafts).some((x) => typeof x === 'string' && x.trim())) || a.essay?.review).length
        + t1.filter((a) => a.review || a.step === 'write').length;
      setD({ essays: written, chains: drills.length, grades, days });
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

/** The last WEEKS weeks, a column per week (Monday on top), each day shaded by how much was done that day. */
function Heatmap({ days }: { days: Map<number, number> }) {
  const today = dayKey(Date.now());
  const monday = today - ((new Date(today).getDay() + 6) % 7) * DAY;
  const start = monday - (WEEKS - 1) * 7 * DAY;
  const cells = Array.from({ length: WEEKS * 7 }, (_, i) => {
    const t = dayKey(start + i * DAY + DAY / 2);
    const n = t > today ? -1 : days.get(dayKey(t)) || 0;
    return { t, n };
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
  const W = 640, H = 180, lo = 4, hi = 9;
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

/** "Trang cá nhân": who the student is, how much they have done and how their band has moved, then their account and data. */
export function Profile() {
  const { data: session, isPending } = useSession();
  const pro = usePro();
  const d = useProfileData();
  const user = (session as unknown as { user?: { name?: string; email?: string; image?: string | null } } | null)?.user;

  const stats = useMemo(() => {
    if (!d) return null;
    const best = d.grades.reduce((m, g) => Math.max(m, g.band), 0);
    return [
      [String(d.essays), 'Bài đã viết'],
      [best ? best.toFixed(1) : '–', 'Band cao nhất'],
      [String(d.chains), 'Mạch ý đã chứng minh'],
      [`${longestStreak(d.days)} ngày`, 'Chuỗi dài nhất'],
    ];
  }, [d]);

  if (!isPending && !session) {
    return <div className="pf"><p className="pf-out">Bạn cần đăng nhập để xem trang cá nhân. <Link href="/login?next=/account">Đăng nhập</Link></p></div>;
  }

  const last = d?.grades.at(-1)?.band;
  const first = d?.grades[0]?.band;
  const moved = last != null && first != null && d!.grades.length > 1 ? last - first : 0;

  return (
    <div className="pf">
      <section className="pf-card pf-me">
        <div className="pf-banner" aria-hidden="true">
          <img src="/illustrations/people-flying-on-a-rocket-and-reaching-stars.svg" alt="" style={{ right: 36, top: 14, width: 150 }} />
          <img src="/illustrations/man-coming-up-with-innovative-idea.svg" alt="" style={{ right: 210, bottom: -6, width: 112 }} />
        </div>
        <div className="pf-who">
          <span className="pf-avatar">{user?.image ? <img src={user.image} alt="" referrerPolicy="no-referrer" /> : initials(user?.name || user?.email || '?')}</span>
          <div className="pf-name">
            <h1>{user?.name || ' '}</h1>
            <p>{user?.email}{pro && <span className="pf-pro">PRO</span>}</p>
          </div>
        </div>
        <div className="pf-stats">
          {(stats ?? [['…', 'Bài đã viết'], ['…', 'Band cao nhất'], ['…', 'Mạch ý đã chứng minh'], ['…', 'Chuỗi dài nhất']]).map(([v, l]) => (
            <div key={l}><b>{v}</b><span>{l}</span></div>
          ))}
        </div>
        <div className="pf-act">
          <div className="pf-act-h"><span>Hoạt động</span><span className="pf-legend">Ít<i style={{ background: '#EEF1F6' }} /><i style={{ background: '#C9D8F3' }} /><i style={{ background: '#8CAEE8' }} /><i style={{ background: '#4F7FD6' }} /><i style={{ background: '#2F62C4' }} />Nhiều</span></div>
          <Heatmap days={d?.days ?? new Map()} />
        </div>
      </section>

      <section className="pf-card pf-soft">
        <div className="pf-soft-h">
          <span>Band qua các lần chấm</span>
          <p>{last != null ? <>{last.toFixed(1)}{moved !== 0 && <em data-up={moved > 0}>{moved > 0 ? '+' : ''}{moved.toFixed(1)}</em>}</> : '–'}</p>
        </div>
        {d && d.grades.length ? (
          <>
            <BandChart grades={d.grades} />
            <div className="pf-axis"><span>{ddmm(d.grades[0].t)}</span><span>{ddmm(d.grades.at(-1)!.t)}</span></div>
          </>
        ) : (
          <div className="pf-empty">
            <img src="/illustrations/climbing-a-ladder-to-achieve-dreams-and-goals.svg" alt="" />
            <p>{d ? 'Nộp bài đầu tiên là band của bạn hiện ở đây nè.' : 'Đang tải…'}</p>
            {d && <Link href="/writing" className="pf-btn">Viết bài</Link>}
          </div>
        )}
      </section>

      <div className="pf-card pf-data"><AccountData /></div>
    </div>
  );
}
