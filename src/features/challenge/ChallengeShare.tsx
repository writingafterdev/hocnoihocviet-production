'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ProBeam } from '@/components/ui/pro-beam';
import { CL } from '@/core/chain/constants';
import { primaryBtn } from '@/features/task2/chain-coach/ui';
import { ChallengeTrack, STEP_OF, type TrackKey } from './ChallengeTrack';
import { challengeProgress, type RunState } from '@/core/challenge/progress';
import { buildRecap, renderRecap, type RecapItem } from './recap';
import './challenge.css';
import { Guide } from '@/features/guide/store';

interface Api { name?: string; run: RunState | null; done: string[]; recap: RecapItem[] }
const ghost: React.CSSProperties = { height: 40, padding: '0 16px', borderRadius: 10, border: '1px solid rgba(0,0,0,.12)', background: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,.05)', fontFamily: CL.sans, fontSize: 14, fontWeight: 600, color: '#171717', cursor: 'pointer', whiteSpace: 'nowrap' };

function save(url: string, name: string) { const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }

/** Step 5: the recap (four pictures to download), the Threads post's link, and where the review of that link stands. */
export function ChallengeShare() {
  const router = useRouter();
  const [api, setApi] = useState<Api | null>(null);
  const [slides, setSlides] = useState<string[]>([]);
  const [at, setAt] = useState(0);
  const [full, setFull] = useState(false);
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [again, setAgain] = useState(false);

  useEffect(() => {
    fetch('/api/challenge', { credentials: 'same-origin' }).then(async (r) => {
      if (r.status === 401) { location.href = '/login?next=/challenge/share'; return; }
      if (!r.ok) return router.replace('/challenge');
      const d: Api = await r.json();
      if (!d.run || !d.run.paraDoneAt) return router.replace('/challenge');
      setApi(d);
      setSlides(await renderRecap(buildRecap(d.recap, d.name || '', d.run.startedAt)));
    }, () => router.replace('/challenge'));
  }, [router]);
  useEffect(() => {
    if (!full) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setFull(false); if (e.key === 'ArrowRight') setAt((a) => Math.min(4, a + 1)); if (e.key === 'ArrowLeft') setAt((a) => Math.max(0, a - 1)); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [full]);

  if (!api) return <div style={{ minHeight: '100%', background: '#fff' }} />;
  const status = api.run!.threadsStatus;
  const P = challengeProgress(api.run!, new Set(api.done));
  const jump = async (k: TrackKey) => { try { await fetch('/api/challenge', { method: 'PATCH', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ skipTo: STEP_OF[k] }) }); } catch { /* go anyway */ } router.push('/challenge?view=' + k); };
  const form = !status || again || status === 'bad' && again;

  const send = async () => {
    if (busy || !link.trim()) return;
    setBusy(true); setError('');
    try {
      const r = await fetch('/api/challenge', { method: 'PATCH', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ threadsUrl: link.trim() }) });
      if (r.status === 409 && (await r.clone().json().catch(() => null))?.error === 'link_used') setError('Link này đã có bạn khác gửi rồi. Bạn dán link bài Threads của chính bạn giúp mình nha.');
      else if (r.status === 400) setError('Link chưa đúng dạng. Bạn dán lại link bài Threads (threads.net/…) giúp mình nha.');
      else if (!r.ok) setError('Chưa gửi được, bạn thử lại giúp mình nha.');
      else { setApi({ ...api, run: (await r.json()).run }); setAgain(false); setLink(''); }
    } catch { setError('Chưa gửi được, bạn thử lại giúp mình nha.'); }
    setBusy(false);
  };

  const nav = (d: number): React.CSSProperties => ({ position: 'absolute', bottom: 12, [d < 0 ? 'left' : 'right']: 10, width: 44, height: 44, borderRadius: 10, border: 0, background: 'rgba(255,255,255,.92)', boxShadow: '0 1px 6px rgba(0,0,0,.18)', cursor: 'pointer', fontSize: 20, fontWeight: 700 });
  const viewer = (
    <div style={{ position: 'relative', aspectRatio: '9 / 16', width: '100%', maxWidth: 360, margin: '0 auto', borderRadius: 14, overflow: 'hidden', border: '1px solid rgba(0,0,0,.1)', background: '#fff' }}>
      {slides[at] && <img src={slides[at]} alt={'Recap, ảnh ' + (at + 1)} style={{ display: 'block', width: '100%', height: '100%', objectFit: 'contain' }} />}
      {at > 0 && <button type="button" aria-label="Ảnh trước" onClick={() => setAt(at - 1)} style={nav(-1)}>‹</button>}
      {at < 4 && <button type="button" aria-label="Ảnh sau" onClick={() => setAt(at + 1)} style={nav(1)}>›</button>}
      <button type="button" aria-label="Xem toàn màn hình" onClick={() => setFull(true)} style={{ position: 'absolute', right: 10, top: 10, width: 36, height: 36, borderRadius: 9, border: 0, background: 'rgba(255,255,255,.92)', boxShadow: '0 1px 6px rgba(0,0,0,.18)', cursor: 'pointer', fontSize: 16 }}>⤢</button>
    </div>
  );

  return (
    <div style={{ minHeight: '100%', background: '#fff', display: 'flex', flexDirection: 'column' }}>
            <div style={{ width: '100%', maxWidth: 1120, margin: '0 auto', padding: '32px 32px 48px', display: 'flex', flexDirection: 'column', gap: 24 }}>
        <h1 style={{ margin: 0, fontSize: 28, lineHeight: 1.15, fontWeight: 800, letterSpacing: '-0.02em' }}>Thử thách 4 ngày, 8 mạch ý</h1>
        <ChallengeTrack P={P} go={jump} />
        <div className="ch-share" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 420px) minmax(0, 1fr)', gap: 36, alignItems: 'start' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {viewer}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="cl-btn" style={ghost} onClick={() => save(slides[at], `recap-${at + 1}.png`)}>Tải ảnh</button>
              <button type="button" className="cl-btn" style={ghost} onClick={() => slides.forEach((s, i) => setTimeout(() => save(s, `recap-${i + 1}.png`), i * 250))}>Tải cả 5 ảnh</button>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h2 style={{ margin: 0, fontSize: 28, fontWeight: 900, letterSpacing: '-.03em', color: '#171717' }}>Khoe chút xíu lên Threads nha (๑˃ᴗ˂)ﻭ</h2>
            {form && <>
              <p style={{ margin: 0, fontSize: 15, lineHeight: 1.6, color: '#525252' }}>Tải ảnh về rồi đăng lên Threads, nhớ tag <b style={{ color: '#2F62C4' }}>@hocnoihocviet</b> nha. Xong dán link bài vào đây, mình mở hộp quà cho bạn liền :D</p>
              {status === 'bad' && <p role="alert" style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: '#B33A1A' }}>{api.run!.threadsReason ? 'Mình chưa duyệt link này: ' + api.run!.threadsReason + ' Bạn sửa rồi gửi lại giúp mình nha.' : 'Mình chưa thấy bài đăng ở link này. Bạn kiểm tra lại link rồi gửi lại giúp mình nha.'}</p>}
              <Guide id="challenge-share" />
              <input data-tour="threads-link" value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') send(); }} placeholder="https://www.threads.net/@bạn/post/…" aria-label="Link bài Threads"
                style={{ height: 44, borderRadius: 10, border: '1px solid #77A1DD', boxShadow: '0 0 0 3px #EEF3FC', outline: 'none', padding: '0 14px', fontFamily: CL.sans, fontSize: 15 }} />
              {error && <span role="alert" style={{ fontSize: 13, color: '#B33A1A' }}>{error}</span>}
              <ProBeam><button type="button" className="cl-btn cl-primary" onClick={send} disabled={busy || !link.trim()} style={{ ...primaryBtn, height: 44, width: '100%', fontSize: 15, fontWeight: 800, opacity: busy || !link.trim() ? 0.5 : 1 }}>{busy ? 'Đang gửi…' : 'Gửi link'}</button></ProBeam>
            </>}
            {!form && status === 'wait' && <>
              <span style={{ alignSelf: 'flex-start', borderRadius: 8, padding: '4px 10px', background: '#FFF6DD', color: '#7A5B00', fontSize: 13, fontWeight: 700 }}>Đang chờ duyệt</span>
              <p style={{ margin: 0, fontSize: 15, lineHeight: 1.6, color: '#525252' }}>Mình nhận được link rồi nha. Bên mình xem xong là mở hộp quà cho bạn liền, thường trong 48 giờ.</p>
              <button type="button" disabled style={{ ...ghost, opacity: 0.45, height: 44, cursor: 'default' }}>Mở hộp quà</button>
              <button type="button" className="cl-btn" style={{ ...ghost, border: 0, boxShadow: 'none', alignSelf: 'flex-start', color: '#525252' }} onClick={() => setAgain(true)}>Gửi link khác</button>
            </>}
            {!form && status === 'ok' && <>
              <span style={{ alignSelf: 'flex-start', borderRadius: 8, padding: '4px 10px', background: '#E8F5E4', color: '#1F6B10', fontSize: 13, fontWeight: 700 }}>Đã duyệt</span>
              <p style={{ margin: 0, fontSize: 15, lineHeight: 1.6, color: '#525252' }}>Link của bạn đã được duyệt rồi. Hộp quà đang chờ bạn nè (ﾉ◕ヮ◕)ﾉ*:･ﾟ✧</p>
              <ProBeam><button type="button" className="cl-btn cl-primary" onClick={() => router.push('/challenge/gift')} style={{ ...primaryBtn, height: 44, width: '100%', fontSize: 15, fontWeight: 800 }}>Mở hộp quà</button></ProBeam>
            </>}
          </div>
        </div>
      </div>
      {full && (
        <div role="dialog" aria-label="Recap" onClick={() => setFull(false)} style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,.82)', display: 'grid', placeItems: 'center', padding: 24 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ position: 'relative', height: 'min(92vh, 960px)', aspectRatio: '9 / 16', maxWidth: '100%' }}>
            <img src={slides[at]} alt="" style={{ width: '100%', height: '100%', borderRadius: 12, objectFit: 'contain', background: '#fff' }} />
            {at > 0 && <button type="button" aria-label="Ảnh trước" onClick={() => setAt(at - 1)} style={nav(-1)}>‹</button>}
            {at < 4 && <button type="button" aria-label="Ảnh sau" onClick={() => setAt(at + 1)} style={nav(1)}>›</button>}
            <button type="button" aria-label="Đóng" onClick={() => setFull(false)} style={{ position: 'absolute', right: 10, top: 10, width: 36, height: 36, borderRadius: 9, border: 0, background: 'rgba(255,255,255,.92)', cursor: 'pointer', fontSize: 18 }}>×</button>
          </div>
        </div>
      )}
      <style>{'@media (max-width: 760px) { .ch-share { grid-template-columns: minmax(0, 1fr) !important; } }'}</style>
    </div>
  );
}
