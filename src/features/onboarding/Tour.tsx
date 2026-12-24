'use client';

import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/buttons/button';
import { LinkButton } from '@/components/ui/buttons/link-button';
import { finishTour, useOnboarding } from './useOnboarding';
import { tourHas, tourTarget } from '@/lib/tour-target';
import { track } from '@/lib/track';

interface Stop { target: string; text: string; /** Said instead when the page is inside the folded menu. */ menuText?: string }

const PAD = 6;
const W = 340;

/** After the questions: the home page darkens, a blue outline moves over three places, then a short "xong rồi". Stops whose target is not on screen are skipped. */
export function Tour() {
  const { hard } = useOnboarding();
  const stops = useMemo<Stop[]>(() => [
    { target: 'practice', text: hard.some((h) => ['idea', 'dev', 'write'].includes(h))
      ? 'Mình thấy bạn hay vướng ở khâu ý, nên bấm Chứng minh câu này trước nha: tập chứng minh từng ý, từng bước một. Bài viết với từ vựng để ôn cũng ở đây :)'
      : 'Lần nào vào đây cũng có sẵn một bài viết, một mạch ý với vài cụm từ vựng cho bạn. Thích cái nào thì bấm cái đó là vào làm luôn nha :)' },
    { target: 'nav:/tai-lieu', text: 'Kho tài liệu của hocnoihocviet ở đây nha (cả của missbacxiu nữa).', menuText: 'Bấm vào đây là ra menu, kho tài liệu của hocnoihocviet nằm trong đó nha (cả của missbacxiu nữa).' },
    { target: 'avatar', text: 'Bài đã viết, những thứ cần nhớ và mục tiêu band ở Trang cá nhân. Hình đại diện hay mục tiêu, bạn đổi lúc nào cũng được nha.' },
  ], [hard]);
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [inMenu, setInMenu] = useState(false);
  const [live, setLive] = useState<Stop[] | null>(null);

  // Only the stops that are on this screen (a page in the folded menu is shown through the menu button).
  useEffect(() => { const t = window.setTimeout(() => setLive(stops.filter((s) => tourHas(s.target))), 400); return () => clearTimeout(t); }, [stops]);
  const stop = live && i < live.length ? live[i] : null;

  useLayoutEffect(() => {
    if (!stop) { setRect(null); return; }
    const name = stop.target;
    // Looked up each time: a resize can fold the menu away.
    const measure = () => { const t = tourTarget(name); setRect(t ? t.el.getBoundingClientRect() : null); setInMenu(!!t?.inMenu); };
    tourTarget(name)?.el.scrollIntoView({ block: 'center' });
    measure();
    const t = window.setTimeout(measure, 450);
    // The cards are still loading in: the outline follows their size.
    const el = tourTarget(name)?.el, grown = new ResizeObserver(measure);
    if (el) grown.observe(el);
    window.addEventListener('resize', measure); window.addEventListener('scroll', measure, true);
    return () => { clearTimeout(t); grown.disconnect(); window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true); };
  }, [stop]);

  if (!live) return null;
  const done = () => { track('tour_done', { at: i }); finishTour(); };
  const total = live.length;

  if (!stop) {
    return (
      <div className="fixed inset-0 z-[70] flex items-center justify-center p-6" style={{ background: 'rgba(20,20,19,.5)' }}>
        <div role="dialog" aria-modal="true" aria-label="Thì đó, có zậy thoai" className="co-rise flex w-full max-w-[420px] flex-col items-center gap-[18px] rounded-2xl bg-white p-7 text-center" style={{ boxShadow: '0 24px 60px -16px rgba(0,0,0,.4)' }}>
          <span className="flex size-[132px] items-center justify-center rounded-[14px] bg-[#F7F9FD]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/illustrations/people-flying-on-a-rocket-and-reaching-stars.svg" alt="" className="size-[112px] object-contain mix-blend-multiply" />
          </span>
          <h2 className="m-0 text-2xl font-semibold tracking-[-0.01em] text-ink">Thì đó, có zậy thoai (¬‿¬)</h2>
          <Button className="w-full" onClick={done}>Vào học thôi</Button>
        </div>
      </div>
    );
  }

  const vw = typeof window === 'undefined' ? 1280 : window.innerWidth;
  const box = rect ? { left: rect.left - PAD, top: rect.top - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 } : { left: 0, top: 0, width: 0, height: 0 };
  const left = Math.max(16, Math.min(vw - W - 16, box.left));
  const vh = typeof window === 'undefined' ? 800 : window.innerHeight;
  const below = box.top + box.height + 14;
  const top = below + 170 > vh ? Math.max(16, box.top - 14 - 150) : below;
  return (
    <div className="fixed inset-0 z-[70]" aria-live="polite">
      <span aria-hidden="true" className="pointer-events-none absolute" style={{ ...box, borderRadius: 12, boxShadow: '0 0 0 3px #2F62C4, 0 0 0 9999px rgba(20,20,19,.5)', transition: 'left .55s cubic-bezier(.22,1,.36,1), top .55s cubic-bezier(.22,1,.36,1), width .55s cubic-bezier(.22,1,.36,1), height .55s cubic-bezier(.22,1,.36,1)' }} />
      <div role="dialog" aria-label="Hướng dẫn" className="absolute flex flex-col gap-3.5 rounded-xl bg-white p-[18px]" style={{ left, top, width: W, maxWidth: 'calc(100vw - 32px)', boxSizing: 'border-box', boxShadow: '0 18px 44px -12px rgba(0,0,0,.35)', transition: 'left .55s cubic-bezier(.22,1,.36,1), top .55s cubic-bezier(.22,1,.36,1)' }}>
        <p className="m-0 text-[14.5px] leading-[1.6] text-ink">{(inMenu && stop.menuText) || stop.text}</p>
        <div className="flex items-center gap-3">
          <span className="mr-auto text-[13px] font-semibold tabular-nums text-ink-soft">{i + 1}/{total}</span>
          <LinkButton variant="secondary" onClick={done}>Bỏ qua</LinkButton>
          <Button size="small" onClick={() => setI(i + 1)}>Tiếp</Button>
        </div>
      </div>
    </div>
  );
}
