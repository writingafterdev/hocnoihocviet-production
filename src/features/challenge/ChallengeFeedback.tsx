'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ProBeam } from '@/components/ui/pro-beam';
import { Dot, TRIAL_PAGES, TrialTrack } from './ChallengeTrack';
import { heroBtn } from './ChallengeBits';
import { feedbackEnough, answerEnough as enough, trialProgress, type RunState } from './progress';
import './challenge.css';

const ASKS = [
  { key: 'good', label: 'Chỗ nào bạn thấy hay nhất nè?', hint: 'Một chỗ thôi cũng được nha (◕‿◕)' },
  { key: 'stuck', label: 'Có chỗ nào làm bạn vướng hoặc khó hiểu hông?', hint: 'Cứ nói thẳng nha, tụi mình sửa liền (•̀ᴗ•́)و' },
  { key: 'want', label: 'Bạn muốn tụi mình thêm gì nữa nè?', hint: 'Tính năng, bài tập, hay gì cũng được nhế (੭ˊᵕˋ)੭' },
] as const;
const LEVELS = ['Chưa ổn lắm (｡•́︿•̀｡)', 'Tạm tạm thôi (・_・;)', 'Ổn ổn nè (◕‿◕)', 'Khá ổn luôn (๑˃ᴗ˂)ﻭ', 'Quá ổn luôn (ﾉ◕ヮ◕)ﾉ*:･ﾟ✧'];
/** The colour of each stop (brand palette): the track fills with a gradient through them, up to the one picked. */
const STOPS = ['#FF5C33', '#FFC73C', '#2D881A', '#2F62C4', '#FFA0C1'];
/** The same hues, a bit darker, for the words under the slider. */
const INK = ['#D2401B', '#A8740A', '#2D881A', '#2F62C4', '#D6457A'];
type Key = (typeof ASKS)[number]['key'];

/** Step 4 of "Dùng thử cùng mình": a short form of our own (a rating and three questions); sending it opens the gift. */
export function ChallengeFeedback() {
  const router = useRouter();
  const [d, setD] = useState<{ run: RunState; done: string[] } | null>(null);
  const [rating, setRating] = useState(4);
  const [text, setText] = useState<Record<Key, string>>({ good: '', stuck: '', want: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [short, setShort] = useState(false);
  useEffect(() => {
    fetch('/api/challenge', { credentials: 'same-origin' }).then(async (r) => {
      if (r.status === 401) { location.href = '/login?next=/challenge/feedback'; return; }
      if (!r.ok) return router.replace('/challenge');
      const j = await r.json();
      // Only the buyer's run has this step, and only once the paragraph is done.
      if (!j.run || !j.run.trial || !j.run.paraDoneAt) return router.replace('/challenge');
      setD(j);
    }, () => router.replace('/challenge'));
  }, [router]);

  if (!d) return <div style={{ minHeight: '100%', background: '#fff' }} />;
  const P = trialProgress(d.run, new Set(d.done));
  const sent = !!d.run.feedbackDoneAt;
  const send = async () => {
    if (!feedbackEnough([text.good, text.stuck, text.want])) { setShort(true); return; }
    setShort(false);
    setBusy(true); setError(false);
    try {
      const r = await fetch('/api/challenge', { method: 'PATCH', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ feedback: { rating, ...text } }) });
      if (r.ok) { router.push('/challenge'); return; }
    } catch { /* below */ }
    setBusy(false); setError(true);
  };
  const small = { ...heroBtn, height: 40, padding: '0 22px', fontSize: 15 } as const;
  const box = { width: '100%', minHeight: 92, padding: '12px 14px', borderRadius: 10, border: '1px solid rgba(0,0,0,.15)', fontSize: 15, fontFamily: 'inherit', lineHeight: 1.5, resize: 'vertical', background: '#fff', color: '#171717' } as const;
  return (
    <div style={{ minHeight: '100%', background: '#fff', fontFamily: 'var(--font-sans)', color: '#171717' }}>
      <div style={{ width: '100%', maxWidth: 1120, margin: '0 auto', padding: '32px', display: 'flex', flexDirection: 'column', gap: 24 }}>
        <h1 style={{ margin: 0, fontSize: 28, lineHeight: 1.15, fontWeight: 800, letterSpacing: '-0.02em' }}>Dùng thử cùng mình</h1>
        <TrialTrack P={P} visit={(n) => router.push(TRIAL_PAGES[n - 1])} />
        <div style={{ border: '1px solid rgba(0,0,0,.1)', borderRadius: 16, padding: '20px 28px', display: 'flex', alignItems: 'center', gap: 18 }}>
          <Dot state={sent ? 'done' : 'cur'} n={4} size={44} />
          <div style={{ fontSize: 28, lineHeight: 1.15, fontWeight: 900, letterSpacing: '-.03em' }}>Góp ý giúp tụi mình, cuối đường có bất ngờ nha <span style={{ fontSize: 22, fontWeight: 700, letterSpacing: 0, color: '#77A1DD', whiteSpace: 'nowrap' }}>(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧</span></div>
        </div>
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div>
            <div style={{ fontSize: 17, fontWeight: 800, marginBottom: 10 }}>Bạn thấy dùng thử thế nào nè?</div>
            <input type="range" min={1} max={5} step={1} value={rating} aria-label="Điểm" aria-valuetext={LEVELS[rating - 1]} className="fb-range" style={{ ['--p' as string]: (rating - 1) * 25 + '%', ['--c' as string]: STOPS[rating - 1], ['--fill' as string]: STOPS.slice(0, Math.max(2, rating)).join(', ') } as React.CSSProperties} onChange={(e) => setRating(Number(e.target.value))} />
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 2, fontSize: 13, fontWeight: 600, color: '#737373' }}>{[1, 2, 3, 4, 5].map((n) => <span key={n} style={{ width: 22, textAlign: 'center', color: n === rating ? INK[rating - 1] : undefined, fontWeight: n === rating ? 800 : 600 }}>{n}</span>)}</div>
            <div style={{ marginTop: 8, fontSize: 15, fontWeight: 700, color: INK[rating - 1] }}>{LEVELS[rating - 1]}</div>
          </div>
          {ASKS.map((a) => (
            <label key={a.key} style={{ display: 'block' }}>
              <div style={{ fontSize: 17, fontWeight: 800, marginBottom: 10 }}>{a.label}</div>
              <textarea value={text[a.key]} maxLength={1500} placeholder={a.hint} onChange={(e) => { setShort(false); setText((t) => ({ ...t, [a.key]: e.target.value })); }} style={box} />
              <div style={{ marginTop: 6, fontSize: 13, fontWeight: 600, color: enough(text[a.key]) ? '#2D881A' : '#737373' }}>{enough(text[a.key]) ? 'Đủ rồi nè ✓' : 'Viết khoảng một câu, ít nhất 3 từ nha'}</div>
            </label>
          ))}
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <ProBeam always><button type="button" className="cl-btn cl-primary" disabled={busy} onClick={send} style={small}>Gửi góp ý</button></ProBeam>
            <button type="button" className="cl-btn" onClick={() => router.push('/challenge')} style={{ ...small, background: '#fff', backgroundImage: 'none', color: '#171717', border: '1px solid rgba(0,0,0,.12)' }}>Để sau</button>
            {short && <span role="alert" style={{ fontSize: 14, color: '#B33A1A', fontWeight: 600 }}>Bạn viết thêm chút nữa giúp tụi mình nha, ít nhất 2 ô, mỗi ô vài chữ thôi (｡•́︿•̀｡)</span>}
            {error && <span role="alert" style={{ fontSize: 14, color: '#B33A1A', fontWeight: 600 }}>Chưa lưu được rùi, bạn thử lại nha (｡•́︿•̀｡)</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
