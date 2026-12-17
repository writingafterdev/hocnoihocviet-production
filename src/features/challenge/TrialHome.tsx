'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { findStatement, type Statement } from '@/content/statements';
import { ProBeam } from '@/components/ui/pro-beam';
import { MACROS } from '@/content/macros';
import { Dot, TrialTrack } from './ChallengeTrack';
import { StepCard, STEP_CARDS } from './ChallengeBits';
import { heroBtn, KAO, Tile } from './ChallengeBits';
import { trialProgress, type RunState } from './progress';
import './challenge.css';

/**
 * "Dùng thử cùng mình": what someone who bought the macro document sees in place of Thử thách. Three boxes, Chép mẫu, one paragraph,
 * a feedback form, then a gift. On the first visit the step card says the document is open for them, with the PDF, the web version and
 * "Tiếp tục dùng thử".
 */
export function TrialHome({ run, done, admin, go }: { run: RunState; done: string[]; admin: boolean; go: (step: number) => void }) {
  const [opened, setOpened] = useState<string[]>([]);
  const [notice, setNotice] = useState(false);
  const key = 'ch-open-' + run.startedAt, seen = 'ch-trial-hi-' + run.startedAt;
  useEffect(() => {
    try { setOpened(JSON.parse(localStorage.getItem(key) || '[]')); } catch { /* none */ }
    try { setNotice(localStorage.getItem(seen) !== '1'); } catch { setNotice(true); }
  }, [key, seen]);
  const flip = (id: string) => setOpened((o) => { const n = o.includes(id) ? o : [...o, id]; try { localStorage.setItem(key, JSON.stringify(n)); } catch { /* private mode */ } return n; });
  const dismiss = () => { setNotice(false); try { localStorage.setItem(seen, '1'); } catch { /* private mode */ } };

  const deck = useMemo(() => run.deck.map((id) => findStatement(id)).filter((x): x is Statement => !!x), [run]);
  const doneSet = useMemo(() => new Set(done), [done]);
  const P = trialProgress(run, doneSet);

  // One box open at a time: a box that is open and not finished keeps the others shut.
  const active = deck.find((x) => opened.includes(x.id) && !doneSet.has(x.id));
  const tileMode = (i: number): 'done' | 'closed' | 'locked' => (doneSet.has(deck[i]?.id) ? 'done' : active && active.id !== deck[i]?.id ? 'locked' : 'closed');
  const nextClosed = deck.find((x) => !opened.includes(x.id) && !doneSet.has(x.id));

  const ghostBtn = { ...heroBtn, background: '#fff', backgroundImage: 'none', color: '#171717', border: '1px solid rgba(0,0,0,.12)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' } as const;
  // One box is enough to move on; the others stay open for whoever wants more.
  const more = P.boxesDone < deck.length ? 'Bạn đi tiếp luôn hoặc làm nốt ' + (deck.length - P.boxesDone) + ' hộp còn lại cũng được nha (๑˃ᴗ˂)ﻭ' : '';
  const hero = (() => {
    if (P.step === 1 && notice) {
      return {
        n: 1, text: 'Bạn đã mua tài liệu rồi, nên mình mở hết cho bạn nha', kao: KAO.box1,
        sub: 'Bạn thử giúp tụi mình vài tính năng rùi góp ý nheeeeee, xong tụi mình có quà cảm ơn bạn hi.',
        btn: (
          <div className="ch-btns ch-wide" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <a className="cl-btn" href="/api/challenge/doc" style={ghostBtn}>Tải bản in</a>
            <Link className="cl-btn" href={'/tai-lieu/' + MACROS[0].code} style={ghostBtn}>Mở bản số</Link>
            <ProBeam always><button type="button" className="cl-btn cl-primary" onClick={dismiss} style={heroBtn}>Tiếp tục dùng thử</button></ProBeam>
          </div>
        ),
      };
    }
    switch (P.step) {
      case 1: return { n: 1, text: 'Làm 1 hộp bạn thích', kao: KAO.box1, sub: '', btn: <ProBeam always>{active
        ? <Link className="cl-btn cl-primary" href={'/prove?s=' + encodeURIComponent(active.id) + '&c=1'} style={heroBtn}>Làm hộp đã mở</Link>
        : <button type="button" className="cl-btn cl-primary" onClick={() => nextClosed && flip(nextClosed.id)} style={heroBtn}>Mở một hộp</button>}</ProBeam> };
      case 2: return { n: 2, text: 'Chép một bài mẫu', kao: KAO.copy, sub: more, btn: <ProBeam always><Link className="cl-btn cl-primary" href="/challenge/copy" style={heroBtn}>Chép mẫu</Link></ProBeam> };
      case 3: return { n: 3, text: 'Viết một đoạn', kao: KAO.write, sub: more, btn: <ProBeam always><Link className="cl-btn cl-primary" href="/challenge/write" style={heroBtn}>Viết đoạn</Link></ProBeam> };
      case 4: return { n: 4, text: 'Góp ý giúp tụi mình', kao: '(੭ˊᵕˋ)੭*:･ﾟ✧', sub: 'Cuối đường có bất ngờ cho bạn nha.', btn: <ProBeam always><Link className="cl-btn cl-primary" href="/challenge/feedback" style={heroBtn}>Góp ý</Link></ProBeam> };
      default: return { n: 4, text: 'Hộp quà Pro đang chờ bạn', kao: KAO.gift, sub: '', btn: <ProBeam always><Link className="cl-btn cl-primary" href="/challenge/gift" style={heroBtn}>Mở hộp quà</Link></ProBeam> };
    }
  })();

  return (
    <div style={{ minHeight: '100%', background: '#fff', fontFamily: 'var(--font-sans)', color: '#171717' }}>
      <div style={{ width: '100%', maxWidth: 1120, margin: '0 auto', padding: '32px', display: 'flex', flexDirection: 'column', gap: 24 }}>
        <h1 style={{ margin: 0, fontSize: 28, lineHeight: 1.15, fontWeight: 800, letterSpacing: '-0.02em' }}>Dùng thử cùng mình</h1>
        <TrialTrack P={P} go={admin ? go : undefined} />
        <div className="ch-hero" style={{ border: '1px solid rgba(0,0,0,.1)', borderRadius: 16, padding: '24px 28px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24, minHeight: 102 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <Dot state="cur" n={hero.n} size={44} />
            <div>
              <div className="ch-hero-t" style={{ fontSize: P.step === 1 && notice ? 26 : 36, lineHeight: 1.15, fontWeight: 900, letterSpacing: '-.03em' }}>{hero.text} <span style={{ fontSize: 24, fontWeight: 700, letterSpacing: 0, color: '#77A1DD', whiteSpace: 'nowrap' }}>{hero.kao}</span></div>
              {hero.sub && <div style={{ marginTop: 6, fontSize: 16, fontWeight: 600, color: '#525252', lineHeight: 1.45 }}>{hero.sub}</div>}
            </div>
          </div>
          {hero.btn}
        </div>
        <div className="ch-tiles" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
          {deck.map((s, i) => <Tile key={s.id} i={i} s={s} mode={tileMode(i)} open={opened.includes(s.id)} onFlip={() => flip(s.id)} />)}
        </div>
        {/* Chép mẫu, Viết một đoạn and Góp ý stay here (like the boxes) until the feedback is sent, each with its own button. */}
        {P.step < 5 && (
          <div className="ch-tiles" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
            {STEP_CARDS.map((c, k) => <StepCard key={c.href} card={c} state={P.dots[k + 1]} />)}
          </div>
        )}
      </div>
    </div>
  );
}
