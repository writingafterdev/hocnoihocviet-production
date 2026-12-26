'use client';

import { useRouter } from 'next/navigation';
import { useLayoutEffect, useRef, useState } from 'react';
import { Checkbox } from '@/components/ui/checkbox/checkbox';
import { Pagination } from '@/components/ui/pagination/pagination';
import { PageHeader } from '@/components/shell/BrandHeader';
import { sfx } from '@/lib/sfx';
import { ModePickerModal } from './ModePickerModal';
import { CATEGORIES_TASK1, CATEGORIES_TASK2, PROMPTS, TOPIC_ILLUSTRATION, TOPICS_TASK2, type Prompt, type Task } from '@/content/prompts';
import { attemptHref, startAttempt } from '../attempts/start';
import { RandomCard } from './RandomCard';
import { Guide } from '@/features/guide/store';
import { FilterFold } from '@/features/task2/essay/PhoneFold';
import { SAMPLE_IDS } from '@/content/samples';
import { formatExamDate } from '@/content/exam-dates';
import { clearFromHistory } from '../attempts/origin';

const PAGE = 20;
/** The "Đề thi thật" filter: every reported exam question, or those reported in a given year. */
export const EXAM_OPTIONS = ['all', '2026', '2025', '2024', '2023'] as const;
export const EXAM_LABELS: Record<string, string> = { all: 'Tất cả đề thi thật' };
export const EXAM_ICONS: Record<string, string> = { all: '', '2026': '', '2025': '', '2024': '', '2023': '' };


const ROLL_MS = 2200;
const ROW_H = 156;
const shuffle = <T,>(xs: T[]) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** A prompt as the library shows it at rest: the topic's drawing, the two tags and the text. Shared by the cards and the random reel. */
function PromptFace({ prompt }: { prompt: Prompt }) {
  return (
    <div style={{ display: 'flex', padding: 12 }}>
      <div style={{ width: 136, height: 132, borderRadius: 8, background: '#F5F5F5', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <img src={'/illustrations/' + TOPIC_ILLUSTRATION[prompt.topic] + '.svg'} alt="" style={{ width: 112, height: 112, objectFit: 'contain', mixBlendMode: 'multiply' }} />
      </div>
      <div style={{ flex: 1, minWidth: 0, padding: '4px 16px' }}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
          <span style={{ borderRadius: 4, background: '#F5F5F5', padding: '4px 8px', fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 600, color: '#525252' }}>{prompt.category}</span>
          <span style={{ borderRadius: 4, background: '#EDF7EA', padding: '4px 8px', fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 600, color: '#167A59' }}>{prompt.topic}</span>
        </div>
        <p style={{ fontFamily: 'var(--font-sans)', fontSize: 14, fontWeight: 500, lineHeight: 1.55, color: '#171717', margin: 0, display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{prompt.text}</p>
      </div>
    </div>
  );
}

/** "Đề ngẫu nhiên": prompt cards spin past in a window, slow down and settle on the chosen one, then `onDone` opens it. */
function RandomReel({ target, others, onDone }: { target: Prompt; others: Prompt[]; onDone: () => void }) {
  const reelRef = useRef<HTMLDivElement>(null);
  const [landed, setLanded] = useState(false);
  const items = [...others, target];
  useLayoutEffect(() => {
    const el = reelRef.current;
    if (!el) return;
    const dist = ROW_H * (items.length - 1);
    sfx.roll(ROLL_MS);
    const a = el.animate([
      { transform: 'translateY(0)', filter: 'blur(0px)' },
      { transform: 'translateY(' + -dist * 0.2 + 'px)', filter: 'blur(1.6px)', offset: 0.25 },
      { transform: 'translateY(' + -dist * 0.85 + 'px)', filter: 'blur(1px)', offset: 0.72 },
      { transform: 'translateY(' + -dist + 'px)', filter: 'blur(0px)' },
    ], { duration: ROLL_MS, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
    a.onfinish = () => { setLanded(true); sfx.pop(); setTimeout(onDone, 650); };
    return () => a.cancel();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div role="status" aria-live="polite" style={{ position: 'fixed', inset: 0, zIndex: 60, display: 'grid', placeContent: 'center', gap: 12, background: 'rgba(255,255,255,0.8)', backdropFilter: 'blur(4px)', padding: 24 }}>
      <span style={{ textAlign: 'center', fontFamily: 'var(--font-sans)', fontSize: 13, fontWeight: 500, color: '#737373' }}>{landed ? 'Đề của bạn' : 'Đang chọn đề…'}</span>
      <div className="co-rise" style={{ width: 'min(860px, calc(100vw - 48px))', height: ROW_H, overflow: 'hidden', borderRadius: 12, background: '#fff', boxShadow: landed ? '0 0 0 2px var(--brand-blue-deep), 0 8px 24px rgba(0,0,0,0.08)' : '0 0 0 1px rgba(0,0,0,0.1), 0 2px 8px rgba(0,0,0,0.05)', transition: 'box-shadow var(--duration-medium) var(--ease-smooth-out)' }}>
        <div ref={reelRef} style={{ willChange: 'transform' }}>
          {items.map((it, k) => <div key={k} style={{ height: ROW_H, overflow: 'hidden' }}><PromptFace prompt={it} /></div>)}
        </div>
      </div>
    </div>
  );
}

/** 'Government & Criminal Justice' -> 'government-and-criminal-justice': the file name of the option's icon in /icons/filters. */
const iconSlug = (label: string) => label.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** A checkbox filter column (title, then one row per option with its icon). `labels` and `icons` override an option's text and icon file (an empty icon: none). */
export function Filter({ title, options, selected, onToggle, labels, icons }: { title: string; options: readonly string[]; selected: string[]; onToggle: (v: string) => void; labels?: Record<string, string>; icons?: Record<string, string> }) {
  return (
    <fieldset style={{ marginBottom: 32, border: 'none', padding: 0, minWidth: 0 }}>
      <legend style={{ fontFamily: 'var(--font-sans)', fontSize: 18, fontWeight: 600, color: '#171717', marginBottom: 20, padding: 0 }}>{title}</legend>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {options.map((opt) => {
          const on = selected.includes(opt);
          return (
            <Checkbox key={opt} isSelected={on} onChange={() => onToggle(opt)} className="items-center">
              <span className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {(icons && opt in icons ? icons[opt] : iconSlug(opt)) && <img src={'/icons/filters/' + (icons && opt in icons ? icons[opt] : iconSlug(opt)) + '.png'} alt="" width={24} height={24} draggable={false} onError={(e) => { e.currentTarget.style.display = 'none'; }} style={{ flexShrink: 0 }} />}
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 15, fontWeight: 500, color: 'rgba(44,51,56,0.8)', lineHeight: 1.3 }}>{labels?.[opt] || opt}</span>
              </span>
            </Checkbox>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Prompt card: the picture, the tags and the prompt. The card itself is the button; no hover motion. */
function PromptCard({ prompt, onWrite, tour }: { prompt: Prompt; onWrite: () => void; label?: string; tour?: string }) {
  return (
    <button type="button" onClick={onWrite} data-tour={tour} className="pl-card" style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 10, width: '100%', textAlign: 'left', font: 'inherit', color: '#171717', cursor: 'pointer', border: 'none', borderRadius: 12, background: '#fff', boxShadow: '0 0 0 1px rgba(0,0,0,0.1), 0 1px 2px rgba(0,0,0,0.05)' }}>
      <div style={{ width: 84, height: 84, borderRadius: 8, background: '#F5F5F5', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <img src={'/illustrations/' + TOPIC_ILLUSTRATION[prompt.topic] + '.svg'} alt="" style={{ width: 70, height: 70, objectFit: 'contain', mixBlendMode: 'multiply' }} />
      </div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ borderRadius: 4, background: '#F5F5F5', padding: '2px 7px', fontSize: 11.5, fontWeight: 600, color: '#525252' }}>{prompt.category}</span>
          <span style={{ borderRadius: 4, background: '#EDF7EA', padding: '2px 7px', fontSize: 11.5, fontWeight: 600, color: '#167A59' }}>{prompt.topic}</span>
          {prompt.exams.length > 0 && <span style={{ borderRadius: 4, background: '#FFF0EB', padding: '2px 7px', fontSize: 11.5, fontWeight: 600, color: '#D2401B' }}>Thi {formatExamDate(prompt.exams[0])}{prompt.exams.length > 1 ? ` · +${prompt.exams.length - 1} lần` : ''}</span>}
        </div>
        <p style={{ fontFamily: 'var(--font-sans)', fontSize: 13.5, fontWeight: 500, lineHeight: 1.5, margin: 0, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{prompt.text}</p>
      </div>
    </button>
  );
}

/** Thư viện đề: Task 1 / Task 2 switch, type and topic filters, prompt cards. */
export function PromptLibrary({ mode = 'write' }: { mode?: 'write' | 'copy' }) {
  const router = useRouter();
  const task = 'task2' as Task; // Task 1 has its own library (/task1)
  const [cats, setCats] = useState<string[]>([]);
  const [topics, setTopics] = useState<string[]>([]);
  const [exams, setExams] = useState<string[]>([]);
  const [modalPrompt, setModalPrompt] = useState<Prompt | null>(null);
  const [page, setPage] = useState(0);
  const [reel, setReel] = useState<{ target: Prompt; others: Prompt[] } | null>(null);
  const toggle = (arr: string[], setArr: (a: string[]) => void, v: string) => { setArr(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]); setPage(0); };
  const filtered = PROMPTS.filter((p) => p.task === task && (mode === 'write' || SAMPLE_IDS.has(p.id)) && (cats.length === 0 || cats.includes(p.category)) && (topics.length === 0 || topics.includes(p.topic)) && (exams.length === 0 || p.exams.some((d) => exams.includes('all') || exams.includes(d.slice(0, 4)))));
  if (exams.length > 0) filtered.sort((a, b) => b.exams[0].localeCompare(a.exams[0]));

  /** Writing opens the start dialog; copying goes straight into the sample. */
  const pick = (p: Prompt) => { if (mode === 'copy') router.push('/copy/' + p.id); else setModalPrompt(p); };
  const randomize = () => {
    if (reel) return;
    const target = filtered[Math.floor(Math.random() * filtered.length)];
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || PROMPTS.length < 3) { pick(target); return; }
    setReel({ target, others: shuffle(PROMPTS.filter((p) => p.task === target.task && p.id !== target.id)).slice(0, 9) });
  };
  const pager = (className: string) => <Pagination className={className} previousLabel="Trang trước" nextLabel="Trang sau" aria-label="Chọn trang" page={page + 1} totalPages={Math.ceil(filtered.length / PAGE)} onChange={(n) => { setPage(n - 1); window.scrollTo({ top: 0 }); document.querySelector('main')?.scrollTo({ top: 0 }); }} />;

  return (
    <div style={{ minHeight: '100%', background: '#FFFFFF' }}>
      <PageHeader />
      <div style={{ maxWidth: 1560, margin: '0 auto', padding: '24px 32px 24px' }}>

        <div style={{ display: 'flex', alignItems: 'flex-start', flexWrap: 'wrap', gap: 24, marginBottom: 24 }}>
          <div style={{ width: 96, height: 96, borderRadius: 12, background: '#FFF0EB', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <img src="/illustrations/person-typing-essay-on-laptop-digital-writing-or-blogging.svg" style={{ width: 84, height: 84, objectFit: 'contain', mixBlendMode: 'multiply' }} alt="" />
          </div>
          <div style={{ paddingTop: 4 }}>
            <p style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 500, color: '#737373', margin: '0 0 12px' }}>Nghị luận xã hội</p>
            <h1 style={{ fontFamily: 'var(--font-sans)', fontSize: 32, fontWeight: 600, letterSpacing: '-0.01em', color: '#171717', margin: 0 }}>{mode === 'copy' ? 'Chép sample' : 'Thư viện đề thi'}</h1>
          </div>
        </div>

        <div style={{ borderBottom: '1px solid rgba(0,0,0,0.1)', marginBottom: 24 }} />

        <div className="pl-grid" style={{ display: 'flex', alignItems: 'flex-start', gap: 32 }}>
          <aside className="cl-scroll" style={{ width: 260, flexShrink: 0, position: 'sticky', top: 24, alignSelf: 'flex-start', maxHeight: 'calc(100vh - 104px)', overflowY: 'auto' }}>
            <FilterFold>
              {task === 'task2' && mode === 'write' && (
                <>
                  <Filter title="Đề thi thật" options={EXAM_OPTIONS} selected={exams} onToggle={(v) => toggle(exams, setExams, v)} labels={EXAM_LABELS} icons={EXAM_ICONS} />
                  <div style={{ height: 1, background: 'rgba(0,0,0,0.05)', marginBottom: 32 }} />
                </>
              )}
              <Filter title="Dạng đề" options={task === 'task1' ? CATEGORIES_TASK1 : CATEGORIES_TASK2} selected={cats} onToggle={(v) => toggle(cats, setCats, v)} />
              <div style={{ height: 1, background: 'rgba(0,0,0,0.05)', marginBottom: 32 }} />
              {task === 'task2' && <Filter title="Chủ đề" options={TOPICS_TASK2} selected={topics} onToggle={(v) => toggle(topics, setTopics, v)} />}
            </FilterFold>
          </aside>
          <div style={{ flex: 1, minWidth: 0, width: '100%', display: 'flex', flexDirection: 'column', gap: 12 }}>
            {filtered.length > 0 && (
              <>
                <p style={{ fontFamily: 'var(--font-sans)', fontSize: 13, color: '#737373', margin: '0 0 4px' }}>{filtered.length} đề</p>
                {filtered.length > PAGE && pager('mb-1')}
                <RandomCard label="Đề ngẫu nhiên" sub="Để mình chọn một đề cho bạn, theo bộ lọc đang chọn." onClick={randomize} disabled={!!reel} />
              </>
            )}
            {filtered.slice(page * PAGE, (page + 1) * PAGE).map((p, k) => <PromptCard key={p.id} prompt={p} tour={k === 0 ? 'library-card' : undefined} label={mode === 'copy' ? 'Chép sample' : 'Viết bài'} onWrite={() => pick(p)} />)}
            {filtered.length > PAGE && pager('mt-5')}
            {filtered.length === 0 && (
              <div style={{ borderRadius: 10, border: '1px dashed #E5E5E5', padding: '48px 24px', textAlign: 'center' }}>
                <p style={{ fontFamily: 'var(--font-sans)', fontSize: 15, fontWeight: 600, color: '#171717', margin: '0 0 6px' }}>{task === 'task1' ? 'Đề Task 1 đang được soạn' : 'Không có đề nào khớp bộ lọc'}</p>
                <p style={{ fontFamily: 'var(--font-sans)', fontSize: 13, color: '#737373', margin: 0 }}>{task === 'task1' ? 'Trong lúc chờ, bạn có thể luyện từ vựng Task 1 ở trang chủ.' : 'Thử bỏ bớt một vài lựa chọn.'}</p>
              </div>
            )}
          </div>
        </div>
      </div>
      <Guide id={mode === 'copy' ? 'samples' : 'library'} on={!reel} />
      {reel && <RandomReel target={reel.target} others={reel.others} onDone={() => { pick(reel.target); setReel(null); }} />}
      {modalPrompt && <ModePickerModal prompt={modalPrompt} onClose={() => setModalPrompt(null)} onStart={async (m) => router.push(await startAttempt(modalPrompt, m))} onResume={(a) => { clearFromHistory(a.id); router.push(attemptHref(a)); }} />}
    </div>
  );
}
