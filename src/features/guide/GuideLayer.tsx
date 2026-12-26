'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { GuideId } from '@/core/guide/ids';
import { Button } from '@/components/ui/buttons/button';
import { LinkButton } from '@/components/ui/buttons/link-button';
import { useSession } from '@/lib/auth-client';
import { isPhone } from '@/lib/phone';
import { GUIDES, MOMENTS, type Popup, type Step, type Tip } from './guides';
import { guideState, loadGuides, markSeen, setHelp, useGuideState, type Offer } from './store';
import { Carousel } from './Carousel';
import { Words } from './Words';

const LAYER = 'guide-layer';
const PAD = 6, GAP = 16, W = 340;

const shown = (e: Element) => e.getClientRects().length > 0;
const nameOf = (t: Tip) => (isPhone() && t.phoneTarget) || t.target;
/** The places a tip points at, now on the page. Several with the same name are ringed together. */
const placesOf = (t: Tip) => [...document.querySelectorAll<HTMLElement>(`[data-tour="${nameOf(t)}"]`)].filter(shown);
/** The steps that can be shown now: a tip whose place isn't on the page is left out. */
const stepsOf = (id: GuideId): Step[] => GUIDES[id].filter((s) => s.kind !== 'tip' || placesOf(s).length > 0);
/** Another dialog is open (the login, a popup, the Pro welcome): a guide waits, unless it is about that dialog. */
function covered(steps: Step[]) {
  const first = steps[0], el = first?.kind === 'tip' ? placesOf(first)[0] : undefined;
  return [...document.querySelectorAll('[role="dialog"]')].some((d) => !d.closest('#' + LAYER) && shown(d) && !(el && d.contains(el)));
}

interface Run { offer: Offer; steps: Step[]; i: number; asked: boolean; queue: Offer[] }

/**
 * The first-time guides: one at a time over the whole app. A screen offers its guide with <Guide>; here the first one the
 * student hasn't seen opens once its place is on the page, and "?" (HelpButton) opens the screen's guides again.
 */
export function GuideLayer() {
  const { data } = useSession();
  const userId = (data as unknown as { user?: { id?: string } } | null)?.user?.id || '';
  const { offers, asked } = useGuideState();
  const [run, setRun] = useState<Run | null>(null);
  const [closing, setClosing] = useState(false);
  const live = useRef<Run | null>(null);
  live.current = run;
  /** Where the cursor was before the guide, given back after it (not on a phone: the keyboard would come up). */
  const before = useRef<HTMLElement | null>(null);

  useEffect(() => { if (userId) loadGuides(userId); }, [userId]);

  const open = useCallback((list: Offer[], byHand: boolean) => {
    for (let k = 0; k < list.length; k++) {
      const steps = stepsOf(list[k].id);
      if (!steps.length) continue;
      if (!live.current) before.current = document.activeElement as HTMLElement | null;
      markSeen(list[k].id);
      setClosing(false);
      setRun({ offer: list[k], steps, i: 0, asked: byHand, queue: list.slice(k + 1) });
      return true;
    }
    return false;
  }, []);

  /** `focus` false: the student clicked the place itself, so the cursor stays where they put it. */
  const leaving = useRef(false);
  const close = useCallback((focus = true) => {
    if (!live.current || leaving.current) return;
    leaving.current = true;
    setClosing(true);
    window.setTimeout(() => { leaving.current = false; setRun(null); setClosing(false); }, 160);
    const el = before.current;
    before.current = null;
    if (focus && el?.isConnected && !isPhone()) el.focus({ preventScroll: true });
  }, []);
  const next = () => {
    if (!run) return;
    // A place that left the page in the meantime is passed over.
    let i = run.i + 1;
    while (i < run.steps.length) { const s = run.steps[i]; if (s.kind !== 'tip' || placesOf(s).length) break; i++; }
    if (i < run.steps.length) setRun({ ...run, i });
    else if (!open(run.queue, true)) close();
  };

  useEffect(() => {
    if (!offers.length) { setHelp(false); if (live.current) close(false); return; }
    const look = () => {
      const now = guideState();
      if (live.current) { if (!now.offers.some((o) => o.id === live.current!.offer.id)) close(false); return; }
      const ready = now.offers.map((o) => ({ o, steps: stepsOf(o.id) })).filter((x) => x.steps.length);
      setHelp(ready.some((x) => !MOMENTS.has(x.o.id)));
      if (!now.known || document.hidden) return;
      const pick = ready.find(({ o, steps }) => o.auto && !now.seen.has(o.id) && Date.now() - o.since >= (o.delay ?? 500) && !covered(steps));
      if (pick) open([pick.o], false);
    };
    const t = window.setInterval(look, 300);
    return () => clearInterval(t);
  }, [offers, open, close]);

  const first = useRef(asked);
  useEffect(() => {
    if (asked === first.current) return;
    first.current = asked;
    if (!live.current) open(guideState().offers.filter((o) => !MOMENTS.has(o.id)), true);
  }, [asked, open]);

  useEffect(() => {
    if (!run) return;
    // Before the page's own Escape (a popup behind the guide would close with it).
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); close(); } };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [run, close]);

  if (!run) return null;
  const step = run.steps[run.i];
  const tips = run.steps.filter((s): s is Tip => s.kind === 'tip');
  const vars = guideState().offers.find((o) => o.id === run.offer.id)?.vars || run.offer.vars;
  const lastStep = run.i === run.steps.length - 1;
  return (
    <div id={LAYER} className={'pointer-events-none fixed inset-0 z-[70] font-sans t-modal-back' + (closing ? ' is-closing' : '')}>
      {step.kind === 'tip' ? <TipView key={run.offer.id} tip={step} vars={vars} at={tips.indexOf(step) + 1} total={tips.length} last={lastStep} onNext={next} onSkip={() => close()} onPlace={() => close(false)} />
        : step.kind === 'popup' ? <PopupView popup={step} alone={lastStep} onNext={next} onSkip={() => close()} />
        : <Middle label="Cách viết và tự sửa một bài" wide><Carousel task1={step.task1} start={run.asked ? 0 : run.offer.start || 0} last={run.offer.last || 'Hiểu rồi'} onClose={() => (open(run.queue, true) ? undefined : close())} /></Middle>}
    </div>
  );
}

/** Keeps Tab inside the guide, and puts the keyboard on its main button. */
function useCard(dep: unknown) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.querySelector<HTMLElement>('[data-main]')?.focus({ preventScroll: true }); }, [dep]);
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const all = [...(ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled)') || [])].filter(shown);
    const at = all.indexOf(document.activeElement as HTMLElement);
    e.preventDefault();
    all[(at + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus();
  };
  return { ref, onKeyDown };
}

function Middle({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  const card = useCard(label);
  return (
    <div className="pointer-events-auto absolute inset-0 flex items-center justify-center p-4" style={{ background: 'rgba(20,20,19,.5)' }}>
      <div {...card} role="dialog" aria-modal="true" aria-label={label} className="t-modal w-full overflow-y-auto overscroll-contain rounded-2xl bg-white" style={{ maxWidth: wide ? 720 : 460, maxHeight: 'calc(100dvh - 32px)', boxShadow: '0 24px 70px rgba(0,0,0,.25)' }}>{children}</div>
    </div>
  );
}

function PopupView({ popup: p, alone, onNext, onSkip }: { popup: Popup; alone: boolean; onNext: () => void; onSkip: () => void }) {
  return (
    <Middle label={p.title}>
      <div className="p-5 sm:p-[26px]">
        {p.art && (
          <div className="mb-[18px] flex h-32 items-center justify-center rounded-xl bg-[#F7F9FD] sm:h-[150px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={'/illustrations/' + p.art + '.svg'} alt="" className="h-28 object-contain mix-blend-multiply sm:h-[132px]" />
          </div>
        )}
        <h2 className="m-0 text-xl font-semibold leading-[1.3] tracking-[-0.01em] text-ink">{p.title}</h2>
        {p.lead && <p className="m-0 mt-2.5 text-[14.5px] leading-[1.6] text-[#404040]"><Words>{p.lead}</Words></p>}
        {p.steps && (
          <ol className="m-0 mt-3.5 flex list-none flex-col gap-2.5 p-0">
            {p.steps.map((s, i) => (
              <li key={s} className="flex gap-2.5 text-[14.5px] leading-[1.55] text-ink">
                <span className="flex size-[22px] shrink-0 items-center justify-center rounded-md bg-[#EEF3FC] text-[12.5px] font-semibold text-[#2F62C4]">{i + 1}</span><span>{s}</span>
              </li>
            ))}
          </ol>
        )}
        {p.chain && (
          <ol className="m-0 mt-4 flex list-none flex-col gap-3 rounded-xl bg-[#F7F9FD] px-[18px] py-4">
            {p.chain.map(([en, vi], i, all) => {
              const start = i === 0, end = i === all.length - 1;
              return (
                <li key={en} className="relative flex gap-3.5">
                  <span aria-hidden="true" className="mt-1.5 size-2.5 shrink-0" style={{ borderRadius: end ? 2 : 9, background: start ? '#2D881A' : end ? '#B8862B' : '#BFBFBF' }} />
                  {!end && <span aria-hidden="true" className="absolute left-[4.5px] top-4 w-px bg-[#DCDCDC]" style={{ bottom: -14 }} />}
                  <span>
                    <span className="block text-[14.5px] leading-normal" style={{ fontWeight: start || end ? 600 : 400, color: start ? '#2D881A' : end ? '#D2401B' : '#171717' }}>{en}</span>
                    <span className="block text-[13px] leading-normal text-[#737373]">{vi}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        )}
        {p.why && <p className="m-0 mt-3 rounded-xl bg-[#FFF4D6] px-4 py-[13px] text-[14.5px] leading-[1.6] text-ink"><Words>{p.why}</Words></p>}
        {p.foot && <p className="m-0 mt-3.5 text-sm leading-[1.6] text-[#5C5C5C]"><Words>{p.foot}</Words></p>}
        <div className="mt-5 flex items-center justify-between gap-3">
          {alone ? <span /> : <LinkButton variant="secondary" onClick={onSkip}>Bỏ qua</LinkButton>}
          <Button data-main onClick={onNext}>{alone ? p.alone || p.button : p.button}</Button>
        </div>
      </div>
    </Middle>
  );
}

interface Box { x0: number; y0: number; x1: number; y1: number }

/** One tip: the place ringed in blue, the rest dimmed, the sentence where there is room beside it. */
function TipView({ tip, vars, at, total, last, onNext, onSkip, onPlace }: { tip: Tip; vars?: Record<string, string>; at: number; total: number; last: boolean; onNext: () => void; onSkip: () => void; onPlace: () => void }) {
  const [box, setBox] = useState<Box | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const card = useCard(tip);
  /** On the last tip the place can be pressed straight away, which ends the guide ("?" would only open it again). */
  const press = last && tip.target !== 'help';

  useLayoutEffect(() => {
    let missing = 0;
    const el = placesOf(tip)[0];
    if (el) {
      const r = el.getBoundingClientRect(), h = window.innerHeight;
      if (r.top < 64 || r.bottom > h - 16) el.scrollIntoView({ block: r.height > h * 0.55 ? 'start' : 'center' });
    }
    const measure = () => {
      const all = placesOf(tip).map((e) => e.getBoundingClientRect());
      // Gone for good (not just redrawn): the guide moves on.
      if (!all.length) { if (++missing > 8) onNext(); return; }
      missing = 0;
      const vw = window.innerWidth, vh = window.innerHeight, phone = isPhone();
      const l = Math.min(...all.map((r) => r.left)), t = Math.min(...all.map((r) => r.top)), r = Math.max(...all.map((x) => x.right)), d = Math.max(...all.map((x) => x.bottom));
      const p = r - l > 70 || d - t > 60 ? PAD : 4;
      const b = { x0: Math.max(4, l - p), y0: Math.max(4, t - p), x1: Math.min(vw - 4, r + p), y1: Math.min(vh - 4, d + p) };
      const w = phone ? vw - 32 : W, h = card.ref.current?.offsetHeight || 150;
      const fits = { below: b.y1 + GAP + h <= vh - 10, above: b.y0 - GAP - h >= 10, right: b.x1 + GAP + w <= vw - 12, left: b.x0 - GAP - w >= 12 };
      const side = (b.y1 - b.y0 > 300 ? (['right', 'left', 'below', 'above'] as const) : (['below', 'above', 'left', 'right'] as const)).find((s) => fits[s]);
      const x = Math.min(Math.max(16, (b.x0 + b.x1) / 2 < vw * 0.6 || b.x1 - b.x0 > 400 ? b.x0 : b.x1 - w), vw - 16 - w);
      const y = Math.min(Math.max(16, b.y0), vh - 16 - h);
      const to = side === 'below' ? { left: x, top: b.y1 + GAP } : side === 'above' ? { left: x, top: b.y0 - GAP - h } : side === 'right' ? { left: b.x1 + GAP, top: y } : side === 'left' ? { left: b.x0 - GAP - w, top: y } : { left: x, top: vh - 16 - h };
      setBox((o) => (o && Math.abs(o.x0 - b.x0) + Math.abs(o.y0 - b.y0) + Math.abs(o.x1 - b.x1) + Math.abs(o.y1 - b.y1) < 1 ? o : b));
      setPos((o) => (o && Math.abs(o.left - to.left) + Math.abs(o.top - to.top) < 1 ? o : to));
    };
    measure();
    const t = window.setInterval(measure, 120);
    window.addEventListener('resize', measure); window.addEventListener('scroll', measure, true);
    return () => { clearInterval(t); window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true); };
  }, [tip]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!press) return;
    const click = (e: MouseEvent) => { if (placesOf(tip).some((p) => p.contains(e.target as Node))) onPlace(); };
    document.addEventListener('click', click, true);
    return () => document.removeEventListener('click', click, true);
  }, [press, tip]); // eslint-disable-line react-hooks/exhaustive-deps

  const b = box || { x0: 0, y0: 0, x1: 0, y1: 0 };
  const move = (...props: string[]) => props.map((x) => x + ' .55s cubic-bezier(.22,1,.36,1)').join(', ');
  return (
    <div style={{ opacity: box ? 1 : 0 }}>
      {/* Catches every press outside the card; with `press`, not the ones on the place itself. */}
      <div className="pointer-events-auto absolute inset-0" style={press && box ? { clipPath: `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${b.x0}px ${b.y0}px, ${b.x1}px ${b.y0}px, ${b.x1}px ${b.y1}px, ${b.x0}px ${b.y1}px, ${b.x0}px ${b.y0}px)` } : undefined} />
      <span aria-hidden="true" className="guide-move pointer-events-none absolute" style={{ left: b.x0, top: b.y0, width: b.x1 - b.x0, height: b.y1 - b.y0, borderRadius: 12, boxShadow: '0 0 0 3px #2F62C4, 0 0 0 9999px rgba(20,20,19,.5)', transition: move('left', 'top', 'width', 'height') }} />
      <div {...card} role="dialog" aria-label="Hướng dẫn" className="guide-move pointer-events-auto absolute box-border rounded-xl bg-white p-[18px] max-[700px]:w-[calc(100vw-32px)]" style={{ width: isPhone() ? undefined : W, left: pos?.left ?? 16, top: pos?.top ?? 16, boxShadow: '0 12px 40px rgba(0,0,0,.18)', transition: move('left', 'top') }}>
        <p aria-live="polite" className="m-0 text-[14.5px] leading-[1.6] text-ink"><Words vars={vars}>{(isPhone() && tip.phoneText) || tip.text}</Words></p>
        <div className="mt-3.5 flex items-center justify-end gap-4">
          {total > 1 && <span className="mr-auto text-[13px] tabular-nums text-[#8A8A8A]">{at}/{total}</span>}
          {!last && <LinkButton variant="secondary" onClick={onSkip}>Bỏ qua</LinkButton>}
          <Button data-main onClick={onNext}>{last ? 'Hiểu rồi' : 'Tiếp'}</Button>
        </div>
      </div>
    </div>
  );
}
