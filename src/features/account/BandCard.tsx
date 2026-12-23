'use client';

import { bandOf } from '@/features/task2/grading/scoring';
import type { Attempt } from '@/features/attempts/store';
import type { task1Store } from '@/features/task1/store';
import './profile.css';

type Task1Attempt = Awaited<ReturnType<typeof task1Store.list>>[number];
export interface Grade { t: number; band: number }
const ddmm = (t: number) => { const d = new Date(t); return `${d.getDate()}/${d.getMonth() + 1}`; };

/** Every grading the student had, oldest first: each round of a Task 2 essay (or its only review), and each Task 1 review. */
export function gradesOf(t2: Attempt[], t1: Task1Attempt[]): Grade[] {
  const out: Grade[] = [];
  for (const a of t2) {
    const h = a.essay?.history ?? [], r = a.essay?.review;
    for (const g of h) out.push({ t: g.at, band: bandOf(g.scores.tr, g.scores.cc, g.scores.lr, g.scores.gra) });
    if (r && r.source === 'ai' && !h.length) out.push({ t: a.updatedAt, band: bandOf(r.scores.tr, r.scores.cc, r.scores.lr, r.scores.gra) });
  }
  for (const a of t1) if (a.review) out.push({ t: a.updatedAt, band: a.review.scores.band });
  return out.sort((a, b) => a.t - b.t);
}

/** Each grading's overall band in order, as a line over a soft blue fill (4 to 9 on the scale). */
function BandChart({ grades }: { grades: Grade[] }) {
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

/** "Band qua các lần chấm": the latest band, how far it moved since the first one, and the line of all of them. On the profile and the home page. `grades` is null while loading. */
export function BandCard({ grades }: { grades: Grade[] | null }) {
  const first = grades?.[0]?.band, last = grades?.at(-1)?.band;
  const moved = first != null && last != null ? last - first : 0;
  return (
    <section className="pf-card pf-box pf-band">
      <div className="pf-box-h"><h2>Band qua các lần chấm</h2></div>
      <p className="pf-big">{last != null ? <>{last.toFixed(1)}{moved !== 0 && <em data-up={moved > 0}>{moved > 0 ? '+' : ''}{moved.toFixed(1)}</em>}</> : '–'}</p>
      {grades?.length ? (
        <>
          <BandChart grades={grades} />
          <div className="pf-axis"><span>{ddmm(grades[0].t)}</span><span>{ddmm(grades.at(-1)!.t)}</span></div>
        </>
      ) : <p className="pf-muted">{grades ? 'Nộp bài đầu tiên là band của bạn hiện ở đây nè.' : 'Đang tải…'}</p>}
    </section>
  );
}
