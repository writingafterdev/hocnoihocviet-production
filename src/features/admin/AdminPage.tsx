'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '@/components/shell/BrandHeader';
import './admin.css';
import { AdminAi } from './AdminAi';
import { AdminChallenge } from './AdminChallenge';
import { AdminOverview, type OverviewData } from './AdminOverview';
import { AdminStudents } from './AdminStudents';
import { AdminBoard } from '@/features/chat/AdminBoard';

type Tab = 'overview' | 'students' | 'ai' | 'board' | 'challenge';
const TABS: { v: Tab; t: string }[] = [{ v: 'overview', t: 'Tổng quan' }, { v: 'students', t: 'Học viên' }, { v: 'ai', t: 'AI' }, { v: 'board', t: 'Góp ý' }, { v: 'challenge', t: 'Thử thách' }];

const VN = 7 * 3600_000;
const hhmm = (ms: number) => new Date(ms + VN).toISOString().slice(11, 16);

/** The admin: five pages, one underline tab bar. Each page keeps only what the owner acts on. */
export function AdminPage() {
  const router = useRouter();
  const [ov, setOv] = useState<(OverviewData & { generatedAt: number }) | null>(null);
  const [days, setDays] = useState(14);
  const [tab, setTab] = useState<Tab>('overview');
  const [user, setUserState] = useState<string | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  // /admin?tab=board opens a page straight away (Trò chiện links to the board). The old "buyers" link opens Học viên.
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search), t = sp.get('tab');
    if (sp.get('user')) setUserState(sp.get('user'));
    if (t === 'buyers') setTab('students'); else if (TABS.some((x) => x.v === t)) setTab(t as Tab);
  }, []);

  /** One student's work (null: the list); kept in the address, so a reload or a link opens the same student. */
  const setUser = (id: string | null) => {
    setUserState(id);
    window.history.replaceState(null, '', id ? '/admin?tab=students&user=' + encodeURIComponent(id) : '/admin?tab=students');
    document.querySelector('.adm')?.scrollIntoView({ block: 'start' });
  };

  const loadOverview = useCallback(async (d: number) => {
    try {
      const r = await fetch('/api/admin/overview?days=' + d, { credentials: 'same-origin' });
      if (r.status === 401) return router.replace('/login?next=/admin');
      if (r.status === 404) return setState('missing');
      if (!r.ok) return setState('error');
      setOv(await r.json()); setState('ready');
    } catch { setState('error'); }
  }, [router]);
  useEffect(() => { loadOverview(days); }, [days, loadOverview]);

  if (state === 'missing') {
    return <div style={{ minHeight: '100%', background: '#fff', display: 'grid', placeItems: 'center', fontFamily: 'var(--font-sans)', color: '#737373' }}>Không tìm thấy trang này.</div>;
  }
  const head = <PageHeader />;
  if (state !== 'ready' || !ov) {
    return <div className="adm" style={{ minHeight: '100%', background: '#fff' }}>{head}<p style={{ maxWidth: 1240, margin: '0 auto', padding: '8px 40px', fontSize: 14, color: state === 'error' ? '#B33A1A' : '#737373' }} role={state === 'error' ? 'alert' : undefined}>{state === 'error' ? 'Không tải được số liệu. Thử tải lại trang.' : 'Đang tải…'}</p></div>;
  }

  return (
    <div className="adm" style={{ minHeight: '100%', background: '#fff' }}>
      {head}
      <div style={{ borderBottom: '1px solid #E3E8F0' }}>
        <div style={{ maxWidth: 1240, margin: '0 auto', padding: '0 40px', display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 17, fontWeight: 700, letterSpacing: '-.01em', padding: '14px 0' }}>Quản trị</span>
          <div role="tablist" aria-label="Các trang" style={{ flex: '1 1 auto', display: 'flex', flexWrap: 'wrap' }}>
            {TABS.map((x) => (
              <button key={x.v} type="button" role="tab" aria-selected={tab === x.v} onClick={() => { setTab(x.v); if (user) setUser(null); }} style={{ border: 0, background: 'transparent', padding: '14px 4px', margin: '0 14px', fontSize: 15, fontWeight: 600, cursor: 'pointer', font: 'inherit', borderBottom: '2px solid ' + (tab === x.v ? '#2F62C4' : 'transparent'), color: tab === x.v ? '#2F62C4' : '#525C69' }}>{x.t}</button>
            ))}
          </div>
          <button type="button" className="adm-btn sm" onClick={() => loadOverview(days)} aria-label="Tải lại số liệu">Cập nhật {hhmm(ov.generatedAt)}</button>
        </div>
      </div>
      <main style={{ maxWidth: 1240, margin: '0 auto', padding: '32px 40px 72px', display: 'flex', flexDirection: 'column', gap: 24 }}>
        <h1 style={{ margin: 0, fontSize: 30, fontWeight: 700, letterSpacing: '-.025em' }}>{TABS.find((x) => x.v === tab)!.t}</h1>
        {tab === 'overview' ? <AdminOverview ov={ov} days={days} setDays={setDays} go={setTab} />
          : tab === 'students' ? <AdminStudents user={user} setUser={setUser} />
          : tab === 'ai' ? <AdminAi />
          : tab === 'board' ? <AdminBoard />
          : <AdminChallenge />}
      </main>
    </div>
  );
}
