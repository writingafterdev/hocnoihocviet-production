'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { findStatement, type Statement } from '@/content/statements';
import { ProBeam } from '@/components/ui/pro-beam';
import { ENDS } from '../task2/coach/ends';
import { primaryBtn } from '../task2/coach/ui';
import { ChallengeTrack, Dot, STEP_OF, Tick, type TrackKey } from './ChallengeTrack';
import { MACROS } from '@/content/macros';
import { challengeProgress, type RunState } from './progress';
import './challenge.css';

/** The run as /api/challenge sends it. */
interface Api { run: RunState | null; done: string[]; open?: boolean }

const PALETTE: [string, string][] = [['#D2401B', '#fff'], ['#FFC73C', '#2B2100'], ['#2D881A', '#fff'], ['#FFA0C1', '#3A0F22'], ['#2F62C4', '#fff'], ['#FFC73C', '#2B2100'], ['#D2401B', '#fff'], ['#FFA0C1', '#3A0F22']];
const KAO: Record<string, string> = { box1: '(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧', box2: '(๑˃ᴗ˂)ﻭ', copy: 'φ(．．)ノ', write: '✎ (•̀ᴗ•́ )', share: '٩(◕‿◕｡)۶', wait: '(｡•́︿•̀｡)', gift: '(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧' };

const heroBtn = { ...primaryBtn, height: 52, padding: '0 30px', borderRadius: 10, fontSize: 17, fontWeight: 800 } as const;

function Tile({ i, s, mode, open, onFlip }: { i: number; s: Statement; mode: 'done' | 'closed' | 'locked'; open: boolean; onFlip: () => void }) {
  const [bg, ink] = PALETTE[i];
  const ends = ENDS[s.kind];
  const kind = ends.start + ' → ' + ends.end;
  if (mode === 'done') {
    return (
      <div style={{ height: 150 }}>
        <div style={{ height: '100%', borderRadius: 12, border: '1px solid rgba(0,0,0,.1)', padding: 14, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#fff' }}>
          <span style={{ display: 'inline-flex', width: 26, height: 26, borderRadius: '50%', background: '#2D881A', alignItems: 'center', justifyContent: 'center' }}><Tick /></span>
          <div style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.3 }}>{kind}</div>
        </div>
      </div>
    );
  }
  return (
    <div className={'ch-fl' + (open && mode === 'closed' ? ' on' : '') + (mode === 'locked' ? ' locked' : '')}>
      <div className="ch-fi">
        <button type="button" className="ch-ff" style={{ background: bg, color: ink }} disabled={mode === 'locked'} onClick={onFlip} aria-label={'Lật hộp ' + (i + 1)}>?</button>
        <div className="ch-fb" style={{ background: '#fff', border: '2px solid ' + bg, padding: '12px 14px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}>
          {open && <>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#737373' }}>{kind}</div>
            <div style={{ fontSize: 14, fontWeight: 800, lineHeight: 1.3, marginTop: 4 }}>{s.start} → {s.end}</div>
          </div>
          <Link className="cl-btn cl-primary" href={'/prove?s=' + encodeURIComponent(s.id) + '&c=1'} style={{ ...primaryBtn, width: '100%', height: 36, borderRadius: 9, fontSize: 13, fontWeight: 800 }}>Làm hộp này</Link>
          </>}
        </div>
      </div>
    </div>
  );
}

export function ChallengeHome() {
  const [api, setApi] = useState<Api | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [joining, setJoining] = useState(false);
  const [opened, setOpened] = useState<string[]>([]);
  /** The step the student looked at on the track (its landing shows under the line); null = the step they are on. */
  const [view, setView] = useState<TrackKey | null>(null);
  useEffect(() => { const v = new URLSearchParams(location.search).get('view'); if (v) setView((/^[1-5]$/.test(v) ? Number(v) : v) as TrackKey); }, []);

  const load = useCallback(async (method: 'GET' | 'POST') => {
    try {
      const r = await fetch('/api/challenge', { method, credentials: 'same-origin' });
      if (r.status === 404) return setState('missing');
      if (r.status === 401) { window.location.href = '/login?next=/challenge'; return; }
      if (!r.ok) return setState('error');
      setApi(await r.json()); setState('ready');
    } catch { setState('error'); }
  }, []);
  useEffect(() => { load('GET'); }, [load]);

  const run = api?.run || null;
  const key = run ? 'ch-open-' + run.startedAt : '';
  useEffect(() => { if (!key) return; try { setOpened(JSON.parse(localStorage.getItem(key) || '[]')); } catch { /* none */ } }, [key]);
  /** Admin: a click on the track passes the steps before it and shows that step here (the page is admin-only for now). */
  const go = async (key: TrackKey) => {
    setView(key);
    const target = STEP_OF[key];
    try {
      const r = await fetch('/api/challenge', { method: 'PATCH', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ skipTo: target }) });
      if (r.ok) setApi(await r.json());
    } catch { /* stay here */ }
  };
  const flip = (id: string) => setOpened((o) => { const n = o.includes(id) ? o : [...o, id]; try { localStorage.setItem(key, JSON.stringify(n)); } catch { /* private mode */ } return n; });

  const deck = useMemo(() => (run ? run.deck.map((id) => findStatement(id)).filter((x): x is Statement => !!x) : []), [run]);
  const doneSet = useMemo(() => new Set(api?.done || []), [api]);
  const P = run ? challengeProgress(run, doneSet) : null;

  if (state === 'missing') return <div style={{ minHeight: '100%', background: '#fff', display: 'grid', placeItems: 'center', fontFamily: 'var(--font-sans)', color: '#737373' }}>Không tìm thấy trang này.</div>;
  if (state === 'loading') return <div style={{ minHeight: '100%', background: '#fff', padding: 40, fontFamily: 'var(--font-sans)', color: '#737373', fontSize: 14 }}>Đang tải…</div>;
  if (state === 'error' || !api) return <div role="alert" style={{ minHeight: '100%', background: '#fff', padding: 40, fontFamily: 'var(--font-sans)', color: '#B33A1A', fontSize: 14 }}>Chưa tải được thử thách. Bạn tải lại trang giúp mình nhé.</div>;

  const shell = (children: React.ReactNode, join = false) => (
    <div className={join ? 'cl-bg' : undefined} style={{ minHeight: '100%', background: join ? 'transparent' : '#fff', fontFamily: 'var(--font-sans)', color: '#171717' }}>
      <div style={{ width: '100%', maxWidth: 1120, margin: '0 auto', padding: '32px', display: 'flex', flexDirection: 'column', gap: 24 }}>
        {!join && <h1 style={{ margin: 0, fontSize: 28, lineHeight: 1.15, fontWeight: 800, letterSpacing: '-0.02em' }}>Thử thách 4 ngày, 8 mạch ý</h1>}
        {children}
      </div>
    </div>
  );

  if (!run && api.open === false) {
    return (
      <div style={{ minHeight: '100%', background: '#fff', fontFamily: 'var(--font-sans)', color: '#171717', display: 'grid', placeItems: 'center', padding: 32 }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22, textAlign: 'center' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/illustrations/relaxing-on-a-sofa-and-checking-phone.svg" alt="" draggable={false} style={{ height: 150, width: 'auto' }} />
          <div style={{ maxWidth: 520, fontSize: 20, lineHeight: 1.5, fontWeight: 600 }}>Hiện chưa có thử thách nào đang mở, bạn nghỉ một chút nha <span style={{ color: '#77A1DD', whiteSpace: 'nowrap' }}>{KAO.wait}</span></div>
        </div>
      </div>
    );
  }

  if (!run || !P) {
    return shell(
      <div className="cl-join">
        <h1 className="cl-h1" style={{ margin: 0, fontSize: 32, lineHeight: 1.15, fontWeight: 800, letterSpacing: '-0.02em' }}>Thử thách 4 ngày, 8 mạch ý</h1>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/illustrations/man-coming-up-with-innovative-idea.svg" alt="" draggable={false} style={{ height: 140, width: 'auto' }} />
        <div style={{ maxWidth: 520, fontSize: 20, lineHeight: 1.5, fontWeight: 600 }}>Một thử thách, cùng với 2 món quà <span style={{ whiteSpace: 'nowrap' }}>b-b-b-bí</span> <span style={{ whiteSpace: 'nowrap' }}>m-m-m-mật</span> dành riêng cho bạn nè <span style={{ color: '#77A1DD', whiteSpace: 'nowrap' }}>{KAO.box1}</span></div>
        <ProBeam><button type="button" className="cl-btn cl-primary" disabled={joining} onClick={async () => { setJoining(true); await load('POST'); setJoining(false); }} style={heroBtn}>Tham gia thử thách</button></ProBeam>
      </div>,
      true,
    );
  }

  // Any box can be opened, but one at a time: a box that is open and not finished keeps the others shut.
  const active = deck.find((x) => opened.includes(x.id) && !doneSet.has(x.id));
  const tileMode = (i: number): 'done' | 'closed' | 'locked' => (doneSet.has(deck[i]?.id) ? 'done' : active && active.id !== deck[i]?.id ? 'locked' : 'closed');
  const openedNext = active;
  const nextClosed = deck.find((x) => !opened.includes(x.id) && !doneSet.has(x.id));
  const left = P.step === 1 ? 4 - P.firstDone : 4 - P.secondDone;

  const ghostBtn = { ...heroBtn, background: '#fff', backgroundImage: 'none', color: '#171717', border: '1px solid rgba(0,0,0,.12)' } as const;
  const current = (() => {
    const boxBtn = openedNext
      ? <Link className="cl-btn cl-primary" href={'/prove?s=' + encodeURIComponent(openedNext.id) + '&c=1'} style={heroBtn}>Làm hộp đã mở</Link>
      : <button type="button" className="cl-btn cl-primary" onClick={() => nextClosed && flip(nextClosed.id)} style={heroBtn}>Mở một hộp</button>;
    switch (P.step) {
      case 1: return { n: 1, text: P.firstDone === 0 ? 'Mở 4 hộp bạn thích' : 'Mở thêm ' + left + ' hộp nữa', kao: KAO.box1, btn: <ProBeam>{boxBtn}</ProBeam> };
      case 2: return { n: 2, text: 'Chép một bài mẫu', kao: KAO.copy, btn: <ProBeam><Link className="cl-btn cl-primary" href="/challenge/copy" style={heroBtn}>Chép mẫu</Link></ProBeam> };
      case 3: return { n: 3, text: P.secondDone === 0 ? 'Mở 4 hộp còn lại' : 'Mở thêm ' + left + ' hộp nữa', kao: KAO.box2, btn: <ProBeam>{boxBtn}</ProBeam> };
      case 4: return { n: 4, text: 'Viết một đoạn', kao: KAO.write, btn: <ProBeam><Link className="cl-btn cl-primary" href="/challenge/write" style={heroBtn}>Viết đoạn</Link></ProBeam> };
      case 5: return { n: 5, text: 'Tải recap, chia sẻ lên Threads', kao: KAO.share, btn: <ProBeam><Link className="cl-btn cl-primary" href="/challenge/share" style={heroBtn}>Tải recap</Link></ProBeam> };
      case 6: return { n: 5, text: 'Đang chờ duyệt link Threads', kao: KAO.wait, btn: <Link className="cl-btn" href="/challenge/share" style={{ ...heroBtn, background: '#fff', backgroundImage: 'none', color: '#171717', border: '1px solid rgba(0,0,0,.12)' }}>Xem link đã gửi</Link> };
      default: return { n: 5, text: 'Hộp quà Pro đang chờ bạn', kao: KAO.gift, btn: <ProBeam><Link className="cl-btn cl-primary" href="/challenge/gift" style={heroBtn}>Mở hộp quà</Link></ProBeam> };
    }
  })();

  // A step picked on the track: a landing for it inside this page. A step still ahead was passed by the click, so only done ones and the one in turn show here.
  const landing = (() => {
    if (view === null) return null;
    const doneStep = (n: number, text: string, kao: string, btn: React.ReactNode) => ({ n, text, kao, btn, done: true });
    if (view === 'doc') return P.copyDone ? {
      n: 2, done: true, text: 'Tài liệu của missbacxiu', kao: '(๑˃ᴗ˂)ﻭ',
      btn: <div className="ch-btns" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <a className="cl-btn" href="/api/challenge/doc" style={{ ...ghostBtn, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>Tải PDF</a>
        <ProBeam><Link className="cl-btn cl-primary" href={'/tai-lieu/' + MACROS[0].code} style={heroBtn}>Xem bản số</Link></ProBeam>
      </div>,
    } : { n: 2, done: false, text: 'Chép xong một bài mẫu là mở Tài liệu', kao: KAO.copy, btn: null };
    if (view === 1) return P.step === 1 ? null : doneStep(1, 'Bạn đã mở xong 4 hộp đầu', KAO.box1, null);
    if (view === 2) return P.step === 2 ? null : doneStep(2, 'Bạn đã chép xong một bài mẫu', KAO.copy, <Link className="cl-btn" href="/challenge/copy" style={ghostBtn}>Chép lại</Link>);
    if (view === 3) return P.step === 3 ? null : doneStep(3, 'Bạn đã mở xong 4 hộp còn lại', KAO.box2, null);
    if (view === 4) return P.step === 4 ? null : doneStep(4, 'Bạn đã viết xong một đoạn', KAO.write, <Link className="cl-btn" href="/challenge/write" style={ghostBtn}>Viết lại</Link>);
    if (view === 5) return P.step === 5 || P.step === 6 ? null : doneStep(5, 'Bạn đã gửi link Threads', KAO.share, <Link className="cl-btn" href="/challenge/share" style={ghostBtn}>Xem recap</Link>);
    return null;
  })();
  const hero = landing || { ...current, done: false };

  return shell(
    <>
      <ChallengeTrack P={P} go={go} />
      <div className="ch-hero" style={{ border: '1px solid rgba(0,0,0,.1)', borderRadius: 16, padding: '24px 28px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24, minHeight: 102 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <Dot state={hero.done ? 'done' : 'cur'} n={hero.n} size={44} />
          <div className="ch-hero-t" style={{ fontSize: 36, lineHeight: 1.1, fontWeight: 900, letterSpacing: '-.03em' }}>{hero.text} <span style={{ fontSize: 24, fontWeight: 700, letterSpacing: 0, color: '#77A1DD', whiteSpace: 'nowrap', marginLeft: 6 }}>{hero.kao}</span></div>
        </div>
        {hero.btn}
      </div>
      <div className="ch-tiles" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 12 }}>
        {deck.map((s, i) => <Tile key={s.id} i={i} s={s} mode={tileMode(i)} open={opened.includes(s.id)} onFlip={() => flip(s.id)} />)}
      </div>
    </>,
  );
}
