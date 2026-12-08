'use client';

import { useMemo, useState } from 'react';
import { useErrorLibrary } from '@/features/errors/library';
import { CRITERION_STYLE } from '@/features/task2/desk/scoring';
import { errorType } from '@/lib/error-types';

type Period = 'week' | 'month';

/** Where this week (from Monday) or this month starts. */
function since(p: Period) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  if (p === 'month') d.setDate(1);
  else d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

/** "Thư viện lỗi": the error types the student saved from "Lần sau", most common first, by criterion and by week or month. */
export function ErrorLibrary() {
  const { items } = useErrorLibrary();
  const [crit, setCrit] = useState<'all' | 'tr' | 'cc' | 'lr' | 'gra'>('all');
  const [period, setPeriod] = useState<Period>('week');

  const rows = useMemo(() => {
    const from = since(period), by = new Map<string, { kind: string; crit: string; n: number; fixes: { bad: string; good: string }[] }>();
    for (const it of items || []) {
      if (it.at < from || (crit !== 'all' && it.crit !== crit) || !errorType(it.kind)) continue;
      const r = by.get(it.kind) || { kind: it.kind, crit: it.crit, n: 0, fixes: [] };
      r.n += it.n;
      if (it.good && r.fixes.length < 3 && !r.fixes.some((f) => f.bad === it.bad && f.good === it.good)) r.fixes.push({ bad: it.bad, good: it.good });
      by.set(it.kind, r);
    }
    return [...by.values()].sort((a, b) => b.n - a.n);
  }, [items, crit, period]);

  return (
    <section className="pf-card pf-box pf-lib">
      <div className="pf-box-h">
        <h2>Thư viện lỗi</h2>
        <div className="pf-lib-filters">
          <div role="tablist" aria-label="Tiêu chí" className="pf-tabs">
            {([['all', 'Tất cả'], ['tr', 'TR'], ['cc', 'CC'], ['lr', 'LR'], ['gra', 'GRA']] as const).map(([k, l]) => <button key={k} role="tab" type="button" aria-selected={crit === k} onClick={() => setCrit(k)}>{l}</button>)}
          </div>
          <div role="tablist" aria-label="Thời gian" className="pf-tabs">
            {([['week', 'Tuần này'], ['month', 'Tháng này']] as const).map(([k, l]) => <button key={k} role="tab" type="button" aria-selected={period === k} onClick={() => setPeriod(k)}>{l}</button>)}
          </div>
        </div>
      </div>
      {items === null ? <p className="pf-muted">Đang tải…</p> : !rows.length ? <p className="pf-muted">Chưa có lỗi nào ở đây nè.</p> : (
        <ul className="pf-lib-list">
          {rows.map((r) => {
            const st = CRITERION_STYLE[r.crit];
            return (
              <li key={r.kind}>
                <div className="pf-lib-row">
                  <span className="pf-lib-chip" style={{ background: st.soft, color: st.fg }}>{st.short}</span>
                  <span className="pf-lib-name">{errorType(r.kind)!.name}</span>
                  <span className="pf-lib-n">{r.n}</span>
                </div>
                {r.fixes.map((f, i) => <p key={i} className="pf-lib-fix">{f.bad} <i>→</i> <b>{f.good}</b></p>)}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
