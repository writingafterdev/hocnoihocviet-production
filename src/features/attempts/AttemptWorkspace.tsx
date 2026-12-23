'use client';

import { WorkspaceBone } from '@/components/ui/page-bone';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { WorkspaceHeader } from '@/components/shell/BrandHeader';
import { findPrompt } from '@/content/prompts';
import { StepNav } from '@/features/shared/chain/StepNav';
import type { Chain } from '@/core/chain/types';
import { backLinkStyle, ClIcon } from '@/features/shared/chain/primitives';
import type { CheckResult } from '@/features/task2/chain-coach/useCoach';
import { BuildScreen, NEED } from '../task2/essay/BuildScreen';
import { chainsFor, directionKey, directionQuestion, stanceOf, withExtra, wordingOf, type Direction } from '@/core/essay/direction';
import { DirectionScreen } from '../task2/essay/DirectionScreen';
import { WriteScreen } from '../task2/essay/WriteScreen';
import { MODE_LABEL } from '../library/ModePickerModal';
import { guest } from '../guest/guest';
import { attemptStore, modeOf, SignedOutError, type Attempt, type EssayState } from './store';
import { contentKey } from './content-key';
import { dropUnsaved, keepUnsaved, takeUnsaved } from './unsaved';
import { trackOnce } from '@/lib/track';
import { useFromHistory } from './origin';
import { LoginLink } from '@/features/auth/LoginLink';

type Status = 'loading' | 'ready' | 'missing' | 'error';
type SaveState = 'saved' | 'saving' | 'failed';

const SAVE_DELAY = 1500;

/** ② Viết bài is open once the student chose how to write (or the essay already has text, a review or a guided round). */
const essayOpen = (a: Attempt) => modeOf(a) === 'free' || !!a.essay.mode || !!a.essay.guided || !!a.essay.review || Object.values(a.essay.drafts).some((t) => t.trim());

const SAVE_LABEL: Record<SaveState, string> = { saved: 'Đã lưu', saving: 'Đang lưu…', failed: 'Chưa lưu được · thử lại' };
/** What a failed save says when the server answered: the status code, so a report of "it won't save" says why (413 too long, 404 not this account's, 5xx the server). */
const failLabel = (code: string) => (code ? 'Chưa lưu được (' + code + ') · thử lại' : SAVE_LABEL.failed);

/** One attempt. Viết có hướng dẫn: ① Dựng mạch at /write/[id]/chains, ② Viết bài at /essay. Tự viết: only /essay. Autosaves. */
export function AttemptWorkspace({ attemptId }: { attemptId: string }) {
  const router = useRouter();
  const fromHistory = useFromHistory(attemptId);
  const [libHref, libLabel] = fromHistory ? ['/attempts', 'Bài đã viết'] : ['/writing', 'Thư viện đề'];
  const path = usePathname();
  const view = path.endsWith('/essay') ? 'essay' : path.endsWith('/direction') ? 'direction' : 'chains';
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [save, setSave] = useState<SaveState>('saved');
  const [saveCode, setSaveCode] = useState('');
  const savedKey = useRef<string | null>(null);
  /** The last version sent: the server may hold it even when its answer never came. */
  const sentKey = useRef<string | null>(null);
  const latest = useRef<Attempt | null>(null);
  latest.current = attempt;

  // A full page load: after a soft one the browser still believes the ended session, never opens the card and comes straight back.
  const toLogin = () => { location.href = '/login?next=' + encodeURIComponent(location.pathname); };

  useEffect(() => {
    let alive = true;
    attemptStore.get(attemptId).then(
      (a) => {
        if (!alive) return;
        savedKey.current = a ? contentKey(a) : null;
        // What the server didn't take last time goes back in, and is saved like any change.
        setAttempt(a && !guest.on ? takeUnsaved<Attempt>(a.id, contentKey(a)) || a : a); setStatus(a && findPrompt(a.promptId) ? 'ready' : 'missing');
      },
      (e) => { if (!alive) return; if (e instanceof SignedOutError) toLogin(); else setStatus('error'); },
    );
    return () => { alive = false; };
  }, [attemptId]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Kept in this browser until the server has it. */
  const keep = (a: Attempt) => { if (!guest.on && contentKey(a) !== savedKey.current) keepUnsaved(a, [savedKey.current, sentKey.current]); };
  const saved = (key: string) => { savedKey.current = key; if (!guest.on && latest.current && contentKey(latest.current) === key) dropUnsaved(latest.current.id); };
  const persist = (a: Attempt) => {
    const key = contentKey(a);
    setSave('saving');
    sentKey.current = key;
    attemptStore.save(a).then(
      () => { saved(key); if (latest.current && contentKey(latest.current) === key) setSave('saved'); },
      (e) => { keep(latest.current || a); if (e instanceof SignedOutError) toLogin(); else { setSaveCode(/save_failed_(\d+)/.exec(String((e as Error)?.message))?.[1] || ''); setSave('failed'); } },
    );
  };

  // Debounced autosave whenever the content changes (the Desk timer alone doesn't trigger a save).
  const key = attempt ? contentKey(attempt) : null;
  useEffect(() => {
    if (!attempt || key === savedKey.current) return;
    const t = setTimeout(() => persist(latest.current), SAVE_DELAY);
    return () => clearTimeout(t);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  // Save on leaving the page or hiding the tab (also stores the Desk timer).
  useEffect(() => {
    const flush = () => { const a = latest.current; if (!a) return; const key = contentKey(a); keep(a); sentKey.current = key; attemptStore.save(a).then(() => saved(key), () => {}); };
    const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onHide);
    return () => { flush(); window.removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', onHide); };
  }, []);

  // Opening ② Viết bài by its address before it is open goes back to ① Dựng mạch; Tự viết has no ① Dựng mạch.
  // Which step of the flow the student reaches (where they drop off): Chọn hướng bài, Dựng mạch ý, Viết bài.
  useEffect(() => {
    if (status !== 'ready' || !attempt) return;
    trackOnce('step:' + attempt.id + ':' + view, 'writing_step', { step: view, mode: modeOf(attempt) });
  }, [status, view]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (status !== 'ready' || !attempt) return;
    if (view === 'essay' && !essayOpen(attempt)) router.replace('/write/' + attempt.id + '/chains');
    if (view !== 'essay' && modeOf(attempt) === 'free') router.replace('/write/' + attempt.id + '/essay');
    // ① Chọn hướng bài comes first while there are no chains yet; prompts without a verdict question have no such step.
    const pick = modeOf(attempt) === 'guided' && !!directionQuestion(findPrompt(attempt.promptId)!);
    if (view === 'chains' && pick && !attempt.chains.length) router.replace('/write/' + attempt.id + '/direction');
    if (view === 'direction' && (!pick || (!attempt.direction && attempt.chains.length))) router.replace('/write/' + attempt.id + '/chains');
  }, [status, view]); // eslint-disable-line react-hooks/exhaustive-deps

  if (status !== 'ready') {
    return (
      <div style={{ height: '100%', background: '#fff', display: 'flex', flexDirection: 'column' }}>
        <WorkspaceHeader />
        {status === 'loading' && <WorkspaceBone />}
        {status === 'error' && (
          <main style={{ maxWidth: 520, margin: '96px auto 0', padding: '0 24px', fontFamily: 'var(--font-sans)', color: '#171717' }}>
            <h1 style={{ fontSize: 22, fontWeight: 600, margin: '0 0 10px' }}>Chưa tải được bài viết</h1>
            <p style={{ fontSize: 14.5, lineHeight: 1.6, color: '#525252', margin: '0 0 24px' }}>Có thể mạng đang chập chờn. Bài của bạn vẫn được lưu trên máy chủ.</p>
            <button type="button" onClick={() => location.reload()} style={{ height: 42, padding: '0 18px', borderRadius: 10, border: 'none', background: '#171717', color: '#fff', fontSize: 13.5, fontWeight: 600, cursor: 'pointer' }}>Tải lại</button>
          </main>
        )}
        {status === 'missing' && (
          <main style={{ maxWidth: 520, margin: '96px auto 0', padding: '0 24px', fontFamily: 'var(--font-sans)', color: '#171717' }}>
            <h1 style={{ fontSize: 22, fontWeight: 600, margin: '0 0 10px' }}>{guest.on ? 'Bạn đăng nhập để mở lại bài này nha' : 'Không tìm thấy bài viết này'}</h1>
            <p style={{ fontSize: 14.5, lineHeight: 1.6, color: '#525252', margin: '0 0 24px' }}>{guest.on ? 'Bài nào đã lưu trong tài khoản của bạn thì đăng nhập xong là viết tiếp được liền.' : 'Bài này không có trong tài khoản của bạn. Có thể bạn đang đăng nhập bằng một tài khoản Google khác.'}</p>
            {guest.on
              ? <button type="button" onClick={toLogin} className="cl-primary" style={{ height: 42, padding: '0 18px', borderRadius: 10, border: 'none', color: '#fff', fontSize: 13.5, fontWeight: 600, cursor: 'pointer' }}>Đăng nhập</button>
              : <Link href="/writing" className="cl-primary" style={{ display: 'inline-flex', alignItems: 'center', height: 42, padding: '0 18px', borderRadius: 10, color: '#fff', fontSize: 13.5, fontWeight: 600 }}>Về thư viện đề</Link>}
          </main>
        )}
      </div>
    );
  }

  const prompt = findPrompt(attempt.promptId);
  // Body paragraphs follow the chains: same ids, same order.
  const setChains = (fn: (cs: Chain[]) => Chain[]) =>
    setAttempt((a) => { const chains = fn(a.chains); return { ...a, chains, essay: { ...a.essay, bodies: chains.map((c) => c.id) }, updatedAt: Date.now() }; });
  const setCheck = (id: string, r: CheckResult | null) =>
    setAttempt((a) => { const checks = { ...(a.checks || {}) }; if (r) checks[id] = r; else delete checks[id]; return { ...a, checks, updatedAt: Date.now() }; });
  const setEssay = (fn: (e: EssayState) => EssayState) => setAttempt((a) => ({ ...a, essay: fn(a.essay), updatedAt: Date.now() }));
  const base = '/write/' + attempt.id;
  // ② Viết bài opens only through "Viết bài" on ① Dựng mạch (two built chains, then the Tự viết / có hướng dẫn choice),
  // or once the essay has started. Until then the step is shown locked.
  const started = essayOpen(attempt);
  // A prompt with a verdict question (and an attempt that started there) has ① Chọn hướng bài before the chains.
  const picks = !!attempt.direction || (attempt.mode === 'guided' && !!directionQuestion(prompt) && !attempt.chains.length);
  const steps = [
    ...(picks ? [{ label: '① Chọn hướng bài', href: base + '/direction' }] : []),
    { label: (picks ? '②' : '①') + ' Dựng mạch ý', href: base + '/chains', locked: picks && !attempt.chains.length, title: 'Chọn một hướng bài trước.' },
    { label: (picks ? '③' : '②') + ' Viết bài', href: base + '/essay', locked: !started, title: 'Dựng xong ít nhất ' + NEED + ' mạch rồi bấm "Viết bài".' },
  ];
  const at = (k: number) => k + (picks ? 1 : 0);
  /** Changing the direction rebuilds the chains; it only matters once the student has written something in them. */
  const willRebuild = (d: Direction) => !!attempt.direction?.built && attempt.direction.built !== directionKey(d)
    && attempt.chains.some((c) => c.steps.some((x, k) => k !== (c.mine === 'start' ? c.steps.length - 1 : 0) && x.trim()));
  const free = modeOf(attempt) === 'free';
  const freeLeft = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
      <Link href={libHref} className="cl-link ws-back" aria-label={libLabel} style={backLinkStyle}><ClIcon name="left" size={14} /><span className="ph-hide">{libLabel}</span></Link>
      <span className="ph-hide" style={{ borderRadius: 6, padding: '2px 8px', background: '#F5F5F5', color: '#404040', fontFamily: 'var(--font-sans)', fontSize: 12, fontWeight: 500 }}>{MODE_LABEL.free}</span>
    </div>
  );
  const left = (back: string, label: string, k: number) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
      <Link href={back} className="cl-link" style={backLinkStyle}><ClIcon name="left" size={14} />{label}</Link>
      <StepNav steps={steps} current={k} />
    </div>
  );

  return (
    <div style={{ height: '100%', background: '#fff', display: 'flex', flexDirection: 'column' }}>
      <WorkspaceHeader status={guest.on ? (
        <LoginLink next={base + '/' + view} className="cl-link" style={{ fontFamily: 'var(--font-sans)', fontSize: 12, fontWeight: 500, color: '#2F62C4' }}>Đăng nhập để lưu bài</LoginLink>
      ) : (
        <button type="button" className="cl-btn" disabled={save !== 'failed'} onClick={() => persist(attempt)} aria-live="polite" style={{ fontFamily: 'var(--font-sans)', fontSize: 12, fontWeight: 500, color: save === 'failed' ? '#B33A1A' : '#A3A3A3', cursor: save === 'failed' ? 'pointer' : 'default' }}>{save === 'failed' ? failLabel(saveCode) : SAVE_LABEL[contentKey(attempt) !== savedKey.current ? 'saving' : 'saved']}</button>
      )} />
      <div style={{ flex: 1, minHeight: 0 }}>
        {view === 'direction' && !free && directionQuestion(prompt) ? (
          <DirectionScreen prompt={prompt} direction={attempt.direction ? { route: attempt.direction.route, way: attempt.direction.way } : null}
            setDirection={(d) => setAttempt((a) => ({ ...a, direction: { ...a.direction, ...d }, updatedAt: Date.now() }))}
            willRebuild={willRebuild}
            onNext={(d, wording) => {
              const key = directionKey(d);
              if (attempt.direction?.built !== key || !attempt.chains.length) {
                const w = wordingOf(wording, d);
                const chains = chainsFor(prompt, d, w, wording.two, wording);
                setAttempt((a) => ({ ...a, chains, checks: {}, stance: stanceOf(prompt, d, w), direction: { ...d, built: key, more: w.more }, essay: { ...a.essay, bodies: chains.map((c) => c.id) }, updatedAt: Date.now() }));
              }
              router.push(base + '/chains');
            }}
            toolbarLeft={left(libHref, libLabel, 0)} />
        ) : free ? (
          view === 'essay' && <WriteScreen prompt={prompt} chains={[]} setChains={setChains} essay={attempt.essay} setEssay={setEssay} toolbarLeft={freeLeft} chainsHref={base + '/essay'} free />
        ) : view === 'chains' ? (
          <BuildScreen prompt={prompt} chains={attempt.chains} setChains={setChains} checks={attempt.checks || {}} setCheck={setCheck}
            toolbarLeft={left(picks ? base + '/direction' : libHref, picks ? 'Chọn hướng bài' : libLabel, at(0))}
            started={started} guidedOnly={attempt.mode === 'guided'}
            addExtra={attempt.direction?.more && !started ? () => setChains((cs) => withExtra(prompt, attempt.direction!, attempt.direction!.more!, cs)) : undefined}
            onNext={(mode) => {
              if (mode) setEssay((e) => ({ ...e, mode, ...(mode === 'guided' ? { guided: { plan: null, at: 0, level: 'frame' as const } } : {}) }));
              router.push(base + '/essay');
            }} />
        ) : (
          <WriteScreen prompt={prompt} chains={attempt.chains} setChains={setChains} essay={attempt.essay} setEssay={setEssay}
            toolbarLeft={left(base + '/chains', 'Dựng mạch ý', at(1))} chainsHref={base + '/chains'} stance={attempt.stance} />
        )}
      </div>
    </div>
  );
}
