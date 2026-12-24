'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Skeleton } from '@/components/ui/skeleton/skeleton';
import { findPrompt, TOPIC_ILLUSTRATION } from '@/content/prompts';
import type { Statement } from '@/content/statements';
import { handVocab, type VocabHandoff } from '@/core/vocab/handoff';
import { vocabHref } from '@/core/vocab/nav';
import { track } from '@/lib/track';
import { clearFromHistory } from '../attempts/origin';
import { attemptHref, startSampleAttempt } from '../attempts/start';
import type { Attempt } from '../attempts/store';
import { useDrillAccess } from '../drill/access';
import { Sentence } from '../drill/Sentence';
import { wordCount } from '../task2/grading/scoring';

const pick = <T,>(xs: T[]): T | undefined => xs[Math.floor(Math.random() * xs.length)];
const wordsOf = (a: Attempt) => Object.values(a.essay.drafts || {}).reduce((n, t) => n + wordCount(t), 0);
const get = <T,>(url: string, fallback: T): Promise<T> => fetch(url, { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : fallback), () => fallback);

/** One thing to do now: a picture, what it is, one button that goes straight into it. */
function Card({ img, tint, button, busy, onGo, children, tour }: { img: string; tint: string; button: string; busy?: boolean; onGo: () => void; children: ReactNode; tour: string }) {
  return (
    <div data-tour={tour} className="flex min-w-0 flex-col rounded-xl bg-white p-3 shadow-ring">
      <div className="flex h-[112px] items-center justify-center rounded-lg" style={{ background: tint }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={img} alt="" className="size-[92px] object-contain mix-blend-multiply" />
      </div>
      <div className="flex-1 px-1 pb-4 pt-3 text-sm leading-[1.55]">{children}</div>
      <button type="button" onClick={onGo} disabled={busy} className="h-10 w-full cursor-pointer rounded-[10px] border-0 bg-[#EEF3FC] px-4 text-sm font-semibold text-[#2F62C4] disabled:cursor-default disabled:opacity-60">{button}</button>
    </div>
  );
}

const Bone = () => (
  <div aria-hidden className="flex flex-col gap-3 rounded-xl bg-white p-3 shadow-ring">
    <Skeleton shape="text" className="h-[112px] rounded-lg" /><Skeleton shape="text" className="h-3.5 w-full" /><Skeleton shape="text" className="mb-6 h-3.5 w-2/3" /><Skeleton shape="text" className="h-10 rounded-[10px]" />
  </div>
);

/**
 * Trang chủ's three things to do now, one click each: the student's own essay (the newest unfinished one, else the last one graded; before
 * any essay, the graded sample), one mạch ý they have not proved yet, and the four phrases of one topic they have practised least.
 */
export function Today({ attempts }: { attempts: Attempt[] | null }) {
  const router = useRouter();
  const access = useDrillAccess();
  const [chain, setChain] = useState<Statement | null>(null);
  const [vocab, setVocab] = useState<(VocabHandoff & { ill?: string }) | null>(null);
  const [busy, setBusy] = useState(false);

  // Picked in the browser, once: what they may open, minus what they already did. The content is loaded here, not with the page.
  useEffect(() => {
    let on = true;
    Promise.all([import('@/content/macros'), get<{ ids?: string[] }>('/api/drill/done', {})]).then(([m, d]) => {
      const done = new Set(d.ids || []), open = m.MACRO_CHAINS.filter((c) => access.macro(c.macro));
      const left = open.filter((c) => !done.has(c.id));
      if (on) setChain(pick(left.length ? left : open) || null);
    }, () => {});
    Promise.all([import('@/core/vocab/data'), get<{ practiced?: Record<string, number> }>('/api/vocab', {})]).then(([v, d]) => {
      const count = d.practiced || {}, t = pick(v.VB_SKILLS.find((x) => x.id === 'task2')!.topics.filter((x) => x.items.length >= 4));
      if (on && t) setVocab({ skill: 'task2', topic: t.id, ill: t.ill, phrases: [...t.items].sort((a, b) => (count[a.en] || 0) - (count[b.en] || 0)).slice(0, 4).map((x) => x.en) });
    }, () => {});
    return () => { on = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const list = (attempts || []).filter((a) => findPrompt(a.promptId));
  const open = list.filter((a) => !a.essay.review);
  const essay = open.find((a) => wordsOf(a) > 0) || open[0] || list[0] || null;
  const prompt = essay && findPrompt(essay.promptId);
  const band = essay?.essay.review?.scores.band;
  const go = (what: string, href: string) => { track('home_today', { what }); router.push(href); };
  const sample = () => { setBusy(true); track('home_today', { what: 'sample' }); startSampleAttempt().then((href) => router.push(href), () => setBusy(false)); };

  return (
    <section aria-label="Làm ngay" data-tour="practice" className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
      {attempts === null ? <Bone /> : essay && prompt ? (
        <Card tour="today-essay" img={'/illustrations/' + TOPIC_ILLUSTRATION[prompt.topic] + '.svg'} tint="#EEF3FC" button={band != null ? 'Mở bài này' : 'Viết tiếp bài này'}
          onGo={() => { clearFromHistory(essay.id); go('essay', attemptHref(essay)); }}>
          <p className="m-0 line-clamp-3 font-medium">{prompt.text}</p>
          <p className="m-0 mt-2 text-[13px] text-ink-soft">{band != null ? <>Lần chấm gần nhất: <b className="font-semibold text-blue-deep">{band.toFixed(1)}</b></> : wordsOf(essay) ? 'Bạn viết được ' + wordsOf(essay) + ' từ rồi' : 'Bạn chọn đề này rồi mà chưa viết'}</p>
        </Card>
      ) : (
        <Card tour="today-essay" img="/illustrations/cv-of-a-perfect-candidate.svg" tint="#EEF3FC" button={busy ? 'Đang mở…' : 'Xem bài đã chấm'} busy={busy} onGo={sample}>
          <p className="m-0 font-medium">Bạn chưa có bài nào, xem thử một bài band 7 được chấm ra sao nha</p>
        </Card>
      )}
      {chain ? (
        <Card tour="today-chain" img="/illustrations/woman-brainstorming-and-choosing-ideas.svg" tint="#FFF0EB" button="Chứng minh câu này" onGo={() => go('chain', '/prove?s=' + encodeURIComponent(chain.id))}>
          <p className="m-0 text-[15px] font-medium [&_.co-hl]:p-0!"><Sentence s={chain} still /></p>
        </Card>
      ) : <Bone />}
      {vocab ? (
        <Card tour="today-vocab" img={vocab.ill || '/illustrations/person-typing-essay-on-laptop-digital-writing-or-blogging.svg'} tint="#EDF7EA" button={'Ôn ' + vocab.phrases.length + ' cụm này'} onGo={() => { handVocab(vocab); go('vocab', vocabHref(vocab.skill, vocab.topic)); }}>
          <div className="flex flex-wrap gap-1.5">{vocab.phrases.map((p) => <span key={p} className="rounded bg-[#F5F5F5] px-2 py-1 text-[13px] font-medium leading-[1.4]">{p}</span>)}</div>
        </Card>
      ) : <Bone />}
    </section>
  );
}
