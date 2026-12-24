'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { RiShuffleLine } from '@remixicon/react';
import { AppCredits } from '@/components/shell/AppCredits';
import { PROMPTS, TOPIC_ILLUSTRATION, type Prompt } from '@/content/prompts';
import { BandCard, gradesOf } from '../account/BandCard';
import { task1Store } from '../task1/store';
import { attemptStore, type Attempt } from '../attempts/store';
import { attemptHref, startAttempt } from '../attempts/start';
import { ModePickerModal } from '../library/ModePickerModal';
import { Today } from './Today';
import { cn } from '@/lib/utils';
import { usePro } from '@/lib/pro/plan';
import { ProBeam } from '@/components/ui/pro-beam';
import { ProWelcome } from '../pro/ProWelcome';
import { proWelcomeActive } from '../pro/welcome';
import { clearFromHistory } from '../attempts/origin';

const TASK2 = PROMPTS.filter((p) => p.task === 'task2');
const WEEKS = 52;
const DAY = 86_400_000;

const dayKey = (t: number) => { const d = new Date(t); return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); };
const shade = (n: number) => (n === 0 ? '#F0F0F0' : n === 1 ? '#D5E2F7' : n === 2 ? '#A9C3EC' : '#77A1DD');

/** App home, after the Cloudflare account home: a drawing and one line, a random prompt in place of the search bar, three things to do now (an essay, a mạch ý, some vocabulary), the band chart, then the days they wrote. */
export function Dashboard() {
  const router = useRouter();
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [starting, setStarting] = useState(false);
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);
  const [task1, setTask1] = useState<Awaited<ReturnType<typeof task1Store.list>> | null>(null);

  // Picked in the browser only, so the server and client renders agree.
  useEffect(() => { setPrompt(TASK2[Math.floor(Math.random() * TASK2.length)]); }, []);
  useEffect(() => { attemptStore.list().then(setAttempts, () => setAttempts([])); }, []);
  useEffect(() => { task1Store.list().then(setTask1, () => setTask1([])); }, []);

  // "Đổi đề": the card itself spins through prompts, slowing down until it settles on one.
  const [rolling, setRolling] = useState(false);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const shuffle = () => {
    if (rolling) return;
    const rest = TASK2.filter((p) => p.id !== prompt?.id);
    const target = rest[Math.floor(Math.random() * rest.length)];
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setPrompt(target); return; }
    setRolling(true);
    const steps = 14;
    let at = 0;
    for (let i = 0; i < steps; i++) {
      at += 55 + i * i * 2.2;
      const last = i === steps - 1;
      timers.current.push(window.setTimeout(() => {
        setPrompt(last ? target : TASK2[Math.floor(Math.random() * TASK2.length)]);
        if (last) setRolling(false);
      }, at));
    }
  };
  /** "Viết bài này" opens the same start popup as the library. */
  const start = () => { if (prompt && !rolling) setStarting(true); };

  // The numbers: writing days over the last weeks, the latest band scores, and counts.
  const stats = useMemo(() => {
    const list = attempts || [];
    const counts = new Map<string, number>();
    list.forEach((a) => { const k = dayKey(a.updatedAt); counts.set(k, (counts.get(k) || 0) + 1); });
    const today = new Date(); today.setHours(0, 0, 0, 0);
    // Columns are weeks (Monday first), the last column is this week.
    const monday = today.getTime() - ((today.getDay() + 6) % 7) * DAY;
    const cells = Array.from({ length: WEEKS * 7 }, (_, i) => {
      const t = monday - (WEEKS - 1) * 7 * DAY + i * DAY;
      return { t, n: t > today.getTime() ? -1 : counts.get(dayKey(t)) || 0 };
    });
    return { cells, days: cells.filter((c) => c.n > 0).length };
  }, [attempts]);

  const pro = usePro();
  const [welcome] = useState(proWelcomeActive);
  const grades = useMemo(() => (attempts && task1 ? gradesOf(attempts, task1) : null), [attempts, task1]);

  return (
    <div className="relative flex min-h-full flex-col bg-white text-ink">
      {/* Pro: the page sits on a slow, soft gradient in the brand colours. */}
      {pro && <div className={cn('pro-sky', welcome && 'reveal')} aria-hidden="true" suppressHydrationWarning />}
      {pro && welcome && <ProWelcome />}
      <div className="relative z-[1] mx-auto w-full max-w-[1560px] flex-1 px-8 pb-4 pt-6">
        <div className="mx-auto flex max-w-[1040px] flex-col">

          <div className="flex flex-col items-center gap-4 pt-[144px] text-center">
            <h1 className="m-0 text-[clamp(30px,3.2vw,42px)] font-semibold leading-[1.1] tracking-[-0.03em]">Hôm nay luyện gì đâyyyy (¬‿¬)</h1>
          </div>

          {/* A random prompt, as the same card as the library's, with a way to swap it. */}
          <div className="ph-card mt-8 flex items-stretch rounded-xl bg-white p-3 shadow-ring">
            <div className="ph-hide flex min-h-[116px] w-[136px] shrink-0 items-center justify-center rounded-lg bg-[#F5F5F5]">
              {prompt && (/* eslint-disable-next-line @next/next/no-img-element */
                <img src={'/illustrations/' + TOPIC_ILLUSTRATION[prompt.topic] + '.svg'} alt="" className="size-[100px] object-contain mix-blend-multiply" />
              )}
            </div>
            <div className="flex min-w-0 flex-1 flex-col px-4 py-1">
              {prompt ? (
                <>
                  <div className="mb-2.5 flex flex-wrap gap-2">
                    <span className="rounded bg-[#F5F5F5] px-2 py-1 text-xs font-semibold text-[#525252]">{prompt.category}</span>
                    <span className="rounded bg-[#EDF7EA] px-2 py-1 text-xs font-semibold text-[#167A59]">{prompt.topic}</span>
                  </div>
                  <p className={cn('m-0 line-clamp-3 text-left text-sm font-medium leading-[1.55] transition-opacity', rolling && 'opacity-50')}>{prompt.text}</p>
                </>
              ) : <p className="m-0 text-sm text-ink-soft">…</p>}
            </div>
            <div className="ph-actions flex w-36 shrink-0 flex-col items-stretch justify-center gap-2 p-2">
              <ProBeam className="pro-block"><button type="button" data-tour="write" onClick={start} disabled={!prompt || starting || rolling} className="cl-primary h-10 cursor-pointer rounded-[10px] border-0 px-4 text-sm font-semibold text-white">Viết bài này</button></ProBeam>
              <button type="button" onClick={shuffle} disabled={rolling} className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border-0 bg-[#F5F5F5] text-[13px] font-semibold text-ink-soft hover:text-ink"><RiShuffleLine size={15} className={rolling ? 'animate-spin' : undefined} />Đổi đề</button>
            </div>
          </div>

          <Today attempts={attempts} />

          <div className="mt-12 flex min-w-0"><BandCard grades={grades} /></div>

          {/* The heat map: the days the student wrote. */}
          <section aria-label="Hoạt động" className="mt-12 rounded-[18px] bg-black/[0.035] p-1.5">
            <div className="rounded-[14px] bg-white p-6 shadow-ring">
              <div className="mb-5 flex items-baseline justify-between">
                <h2 className="m-0 whitespace-nowrap text-[15px] font-semibold">Hoạt động</h2>
                <span className="text-xs text-ink-soft">{stats.days} ngày có viết bài trong năm qua</span>
              </div>
              <div className="heat-grid grid grid-flow-col grid-rows-7 gap-[3px]" style={{ gridTemplateColumns: 'repeat(' + WEEKS + ', minmax(0, 1fr))' }} role="img" aria-label={stats.days + ' ngày có viết bài trong ' + WEEKS + ' tuần'}>
                {stats.cells.map((c, i) => <span key={i} title={c.n >= 0 ? new Date(c.t).toLocaleDateString('vi-VN') + ' · ' + c.n + ' bài' : undefined} className="heat-cell aspect-square rounded-[3px]" style={{ background: c.n < 0 ? 'transparent' : shade(c.n), ['--d' as string]: Math.floor(i / 7) * 12 + 'ms' }} />)}
              </div>
            </div>
          </section>
        </div>
      </div>
      <footer className="shrink-0 pb-4 pt-8"><AppCredits /></footer>
      {starting && prompt && <ModePickerModal prompt={prompt} onClose={() => setStarting(false)} onStart={async (m) => router.push(await startAttempt(prompt, m))} onResume={(a) => { clearFromHistory(a.id); router.push(attemptHref(a)); }} />}
    </div>
  );
}
