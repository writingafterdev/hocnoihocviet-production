'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ProBeam } from '@/components/ui/pro-beam';
import { primaryBtn } from '@/features/task2/chain-coach/ui';
import { WaitLoader } from '@/components/ui/wait-loader';
import { GIFT_DEADLINE, GIFT_DEADLINE_TEXT, giftReady } from '@/core/challenge/progress';
import { isMuted, setMuted, sfxConfetti, sfxLand, sfxShake, sfxTick } from './sfx';

interface Run { threadsStatus: 'wait' | 'ok' | 'bad' | null; giftDays: number | null; giftActivatedAt: number | null; reviewedAt: number | null; trial?: boolean; feedbackDoneAt?: number | null }
const COLORS = ['#D2401B', '#FFC73C', '#2D881A', '#FFA0C1', '#2F62C4', '#77A1DD'];
const ghost: React.CSSProperties = { height: 48, padding: '0 22px', borderRadius: 10, border: '1px solid rgba(0,0,0,.12)', background: '#fff', fontSize: 15, fontWeight: 700, color: '#171717', cursor: 'pointer', fontFamily: 'inherit' };

/** Step 5's reward: the gift box. The days are rolled on the server when it opens; the number spins and slows down to them. */
export function ChallengeGift() {
  const router = useRouter();
  const [run, setRun] = useState<Run | null>(null);
  const [phase, setPhase] = useState<'closed' | 'roll' | 'open'>('closed');
  const [n, setN] = useState(7);
  const [delay, setDelay] = useState(0);
  const [fx, setFx] = useState(false);
  const [conf, setConf] = useState<React.CSSProperties[]>([]);
  const [busy, setBusy] = useState(false);
  const [shared, setShared] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [mute, setMute] = useState(false);
  useEffect(() => setMute(isMuted()), []);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (f: () => void, ms: number) => { timers.current.push(window.setTimeout(f, ms)); };

  useEffect(() => {
    fetch('/api/challenge', { credentials: 'same-origin' }).then(async (r) => {
      if (r.status === 401) { location.href = '/login?next=/challenge/gift'; return; }
      if (!r.ok) return router.replace('/challenge');
      const d = await r.json();
      if (!d.run || !giftReady(d.run)) return router.replace('/challenge');
      setRun(d.run);
      if (d.run.giftDays) { setN(d.run.giftDays); setPhase('open'); setFx(true); }
    }, () => router.replace('/challenge'));
  }, [router]);

  const confetti = () => Array.from({ length: 64 }, (_, i) => {
    const w = 6 + Math.random() * 8, d = Math.random() * 0.5, dur = 1.6 + Math.random() * 1.6;
    return { position: 'absolute', top: 0, left: Math.random() * 100 + '%', width: w, height: w * (0.5 + Math.random() * 1.4), background: COLORS[i % COLORS.length], borderRadius: i % 3 === 0 ? '50%' : 2,
      ['--dx' as string]: Math.round((Math.random() - 0.5) * 260) + 'px', ['--rot' as string]: Math.round((Math.random() - 0.5) * 1440) + 'deg', animation: `gf-fall ${dur.toFixed(2)}s ${d.toFixed(2)}s cubic-bezier(.2,.7,.4,1) both` } as React.CSSProperties;
  });

  const open = async () => {
    if (phase !== 'closed' || busy) return;
    sfxShake(); // inside the click, so the browser lets the sounds play
    setBusy(true);
    let days = 0, fixed = false;
    try {
      const r = await fetch('/api/challenge', { method: 'PATCH', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ gift: 'open' }) });
      if (r.ok) { const d = await r.json(); setRun(d.run); days = d.run.giftDays || 0; fixed = !!d.run.trial; } else if (r.status === 409 && (await r.json().catch(() => null))?.error === 'shared') setShared(true);
    } catch { /* below */ }
    setBusy(false);
    if (!days) return;
    // A buyer's gift is always 7 days: no rolling numbers, the box opens straight onto it.
    if (fixed) { setPhase('open'); setN(days); setDelay(0); sfxLand(); later(() => { setFx(true); setConf(confetti()); sfxConfetti(); }, 900); return; }
    setPhase('roll'); setDelay(35);
    let i = 0;
    const total = 30;
    const step = () => {
      i++;
      const d = 35 + Math.pow(i / total, 2.6) * 420 + Math.random() * 30;
      if (i >= total) { setPhase('open'); setN(days); setDelay(0); sfxLand(); later(() => { setFx(true); setConf(confetti()); sfxConfetti(); }, 900); return; }
      setN((v) => { let x = 1 + Math.floor(Math.random() * 21); if (x === v) x = (x % 21) + 1; return x; });
      setDelay(d); sfxTick(i / total);
      later(step, d);
    };
    later(step, 40);
  };

  // The days are claimed on the pricing page, where the Pro card shows this gift.
  const activate = () => { if (busy || leaving) return; setLeaving(true); router.push('/pricing'); };

  if (!run) return <div style={{ minHeight: '100%', background: '#fff' }} />;
  const rolling = phase === 'roll', blur = rolling ? Math.max(0, (190 - delay) / 38) : 0;
  const activated = !!run.giftActivatedAt, expired = !activated && Date.now() > GIFT_DEADLINE;
  return (
    <div className="gf-bg" style={{ minHeight: '100%', flex: 1, position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'center', backgroundColor: '#EAF0FB',
      backgroundImage: 'radial-gradient(60% 90% at 12% 25%,rgba(76,127,224,.55) 0%,transparent 70%),radial-gradient(50% 80% at 88% 20%,rgba(229,83,42,.42) 0%,transparent 70%),radial-gradient(45% 75% at 70% 95%,rgba(242,176,51,.5) 0%,transparent 70%),radial-gradient(55% 85% at 25% 95%,rgba(47,143,36,.4) 0%,transparent 70%)',
      backgroundSize: '170% 170%', animation: 'gf-drift 9s ease-in-out infinite alternate' }}>
      {leaving && <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(255,255,255,.88)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><WaitLoader label="Đang mở bảng giá" /></div>}
      <style>{`@keyframes gf-drift{0%{background-position:0% 30%}100%{background-position:100% 70%}}
@media (prefers-reduced-motion:reduce){.gf-bg{animation:none!important}}
@keyframes gf-shake{0%,100%{transform:translate(0,0) rotate(0)}20%{transform:translate(-5px,2px) rotate(-3deg)}40%{transform:translate(5px,-2px) rotate(3deg)}60%{transform:translate(-4px,-2px) rotate(-2deg)}80%{transform:translate(4px,2px) rotate(2deg)}}
@keyframes gf-hop{0%{transform:scale(1)}25%{transform:scale(1.18) translateY(-14px)}55%{transform:scale(.96)}100%{transform:scale(1)}}
@keyframes gf-fall{0%{transform:translate(0,-40px) rotate(0);opacity:1}100%{transform:translate(var(--dx),620px) rotate(var(--rot));opacity:1}}
@keyframes gf-ring{0%{transform:scale(.2);opacity:.9}100%{transform:scale(2.6);opacity:0}}
@keyframes gf-land{0%{transform:scale(.4);opacity:0}55%{transform:scale(1.25);opacity:1}100%{transform:scale(1);opacity:1}}
@media (max-width:640px){.gf-btns{flex-direction:column;align-items:stretch;width:100%}.gf-btns button{width:100%}}
@keyframes gf-rise{0%{transform:translateY(16px);opacity:0}100%{transform:none;opacity:1}}`}</style>
      <div style={{ position: 'absolute', top: 16, left: 16, right: 16, display: 'flex', justifyContent: 'space-between', zIndex: 6 }}>
        <button type="button" className="cl-btn" onClick={() => router.push('/challenge')} style={{ ...ghost, height: 40, padding: '0 16px', fontSize: 14 }}>{run?.trial ? '‹ Dùng thử' : '‹ Thử thách'}</button>
        <button type="button" className="cl-btn" onClick={() => { setMuted(!mute); setMute(!mute); }} style={{ ...ghost, height: 40, padding: '0 16px', fontSize: 14 }}>{mute ? 'Bật tiếng' : 'Tắt tiếng'}</button>
      </div>
      <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 5 }}>{conf.map((c, i) => <span key={i} style={c} />)}</div>
      <div style={{ maxWidth: 720, margin: '0 auto', padding: '36px 32px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22, textAlign: 'center', position: 'relative' }}>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', width: 300, height: 300 }}>
          {fx && <span style={{ position: 'absolute', width: 260, height: 260, borderRadius: '50%', border: '6px solid #FFC73C', animation: 'gf-ring .9s ease-out both' }} />}
          {fx && <span style={{ position: 'absolute', width: 260, height: 260, borderRadius: '50%', border: '4px solid #FFA0C1', animation: 'gf-ring 1.2s .15s ease-out both' }} />}
          <img src="/illustrations/scuba-diver-opening-treasure-chest-of-opportunities.svg" alt="" style={{ height: 300, width: 'auto', animation: rolling ? 'gf-shake .22s linear infinite' : phase === 'open' && !activated ? 'gf-hop .7s ease-out' : 'none' }} />
        </div>
        {phase === 'closed' && <ProBeam always={!!run?.trial}><button type="button" className="cl-btn cl-primary" onClick={open} disabled={busy} style={{ ...primaryBtn, height: 56, padding: '0 36px', fontSize: 18, fontWeight: 800 }}>Mở hộp quà</button></ProBeam>}
        {phase === 'closed' && shared && <div style={{ maxWidth: 440, fontSize: 15, fontWeight: 600, color: '#525252', lineHeight: 1.5 }}>Máy hoặc mạng này đã mở hộp quà rồi nên hộp này mình chưa mở được (｡•́︿•̀｡) Bạn nhắn mình để mình xem giúp nha.</div>}
        {phase !== 'closed' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
            <div style={{ fontSize: 88, lineHeight: 1, fontWeight: 900, letterSpacing: '-.04em', color: '#2853A8', minHeight: 96, display: 'flex', alignItems: 'baseline', gap: 10 }}>
              <span style={{ display: 'inline-block', minWidth: 110, textAlign: 'center', filter: blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : 'none', transform: rolling ? `translateY(${Math.round((Math.random() - 0.5) * 10)}px) scaleY(${(1 + blur * 0.07).toFixed(2)})` : 'none', animation: phase === 'open' && !run.giftDays ? 'none' : phase === 'open' ? 'gf-land .55s cubic-bezier(.2,1.4,.4,1) both' : 'none' }}>{n}</span>
              <span style={{ fontSize: 36, fontWeight: 800, letterSpacing: '-.02em' }}>ngày Pro</span>
            </div>
            {phase === 'open' && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, animation: 'gf-rise .5s 1.15s both' }}>
                <div style={{ fontSize: 22, fontWeight: 800, color: '#171717' }}>{activated ? 'Pro của bạn đã được cộng rồi nha (๑˃ᴗ˂)ﻭ' : expired ? `Hộp quà này đã hết hạn kích hoạt (${GIFT_DEADLINE_TEXT}) (｡•́︿•̀｡)` : run.trial ? 'Cảm ơn bạn đã dùng thử và góp ý nha (ﾉ◕ヮ◕)ﾉ*:･ﾟ✧' : 'Chúc mừng bạn nha! (ﾉ◕ヮ◕)ﾉ*:･ﾟ✧'}</div>
                {run.trial && !activated && !expired && <div style={{ maxWidth: 460, fontSize: 15, fontWeight: 600, color: '#525252', lineHeight: 1.5 }}>Bạn đã mua tài liệu rồi còn dành thời gian giúp tụi mình nữa. Đây là món quà nho nhỏ để cảm ơn bạn nha.</div>}
                {!activated && !expired && <div style={{ fontSize: 15, fontWeight: 600, color: '#525252' }}>Nhớ bấm kích hoạt trước {GIFT_DEADLINE_TEXT} {run.trial ? 'đó nhế (੭ˊᵕˋ)੭' : 'nha'}</div>}
                <div className="gf-btns" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                  {!activated && !expired && <ProBeam always={!!run?.trial}><button type="button" className="cl-btn cl-primary" onClick={activate} disabled={busy} style={{ ...primaryBtn, height: 48, padding: '0 26px', fontSize: 16, fontWeight: 700 }}>Kích hoạt ngay</button></ProBeam>}
                  <button type="button" className="cl-btn" onClick={() => router.push('/challenge')} style={ghost}>{activated ? (run.trial ? 'Về dùng thử' : 'Về thử thách') : 'Để sau'}</button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
