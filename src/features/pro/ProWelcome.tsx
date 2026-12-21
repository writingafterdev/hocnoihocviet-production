'use client';

import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/buttons/button';
import { LinkButton } from '@/components/ui/buttons/link-button';
import { track } from '@/lib/track';
import { tourHas, tourTarget } from '@/lib/tour-target';
import { endProWelcome } from './welcome';

interface Stop { target?: string; text: string; /** Said instead when the page is inside the folded menu. */ menuText?: string }

/** The face, held together with word joiners so it never breaks over two lines. */
const HUG = [...'(づ｡◕‿‿◕｡)づ'].join('\u2060');

const STOPS: Stop[] = [
  { text: 'Chào mừng bạn đến với Pro! (ﾉ◕ヮ◕)ﾉ Mình dẫn bạn đi xem bạn vừa có gì nha.' },
  { text: 'Đầu tiên là cái nền chuyển màu này, chỉ Pro mới có thôi. Hết rồi đó. (¬‿¬)' },
  { target: 'write', text: 'Đùa thôi (¬‿¬) Giờ bạn viết thả ga luôn, không giới hạn nữa! \\(^o^)/' },
  { target: 'prove', text: 'Phát triển ý cũng vậy: Gợi ý và Dịch xài thoải mái, không đếm lượt nữa. (◕‿◕)' },
  { target: 'nav:/tro-chien', text: 'Sắp tới Pro sẽ có thêm đồ chơi ở Trò chiện (kiểu animoji của Telegram). Chưa có gì đâu, chờ nha. ' + HUG, menuText: 'Trò chiện nằm trong menu này nè. Sắp tới Pro sẽ có thêm đồ chơi ở đó (kiểu animoji của Telegram). Chưa có gì đâu, chờ nha. ' + HUG },
  { text: 'Vậy đó, hết rồi! Cảm ơn bạn đã ủng hộ hocnoihocviet nha. Chúc bạn học thật tốt và viết thật vui (ﾉ◕ヮ◕)ﾉ*:･ﾟ✧' },
];

const PAD = 6;
const W = 340;
const EASE = 'cubic-bezier(.22,1,.36,1)';

/** Right after going Pro: once the colours have spread over the home page, a blue outline walks over what Pro gives. Same look as the first-time tour. */
export function ProWelcome() {
  const [i, setI] = useState(0);
  const [live, setLive] = useState<Stop[] | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [inMenu, setInMenu] = useState(false);

  // Wait for the colours to finish spreading, then keep the stops whose target is on screen (a page in the folded menu is shown through the menu button).
  useEffect(() => {
    const t = window.setTimeout(() => setLive(STOPS.filter((s) => !s.target || tourHas(s.target))), 2000);
    return () => clearTimeout(t);
  }, []);
  const stop = useMemo(() => (live && i < live.length ? live[i] : null), [live, i]);

  useLayoutEffect(() => {
    if (!stop?.target) { setRect(null); return; }
    const name = stop.target;
    // Looked up each time: a resize can fold the menu away.
    const measure = () => { const t = tourTarget(name); setRect(t ? t.el.getBoundingClientRect() : null); setInMenu(!!t?.inMenu); };
    tourTarget(name)?.el.scrollIntoView({ block: 'center' });
    measure();
    const t = window.setTimeout(measure, 450);
    window.addEventListener('resize', measure); window.addEventListener('scroll', measure, true);
    return () => { clearTimeout(t); window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true); };
  }, [stop]);

  const end = (skipped: boolean) => { track('pro_welcome_done', { at: i, skipped: skipped ? 1 : 0 }); endProWelcome(); setLive([]); };
  if (!stop || !live) return null;
  const last = i === live.length - 1;
  const next = () => (last ? end(false) : setI(i + 1));

  const card = (style: React.CSSProperties) => (
    <div role="dialog" aria-label="Chào mừng đến với Pro" className="pro-card absolute flex flex-col gap-3.5 rounded-xl p-[18px]" style={{ width: W, maxWidth: 'calc(100vw - 32px)', boxSizing: 'border-box', boxShadow: '0 18px 44px -12px rgba(0,0,0,.35)', transition: `left .55s ${EASE}, top .55s ${EASE}`, ...style }}>
      <p className="m-0 text-[14.5px] leading-[1.6] text-ink">{(stop.target && inMenu && stop.menuText) || stop.text}</p>
      <div className="flex items-center gap-3">
        <span className="mr-auto text-[13px] font-semibold tabular-nums text-ink-soft">{i + 1}/{live.length}</span>
        {!last && <LinkButton variant="secondary" onClick={() => end(true)}>Bỏ qua</LinkButton>}
        <Button size="small" onClick={next}>{last ? 'Xong' : 'Tiếp'}</Button>
      </div>
    </div>
  );

  // Without a target the page is left undimmed, so the colours stay the star.
  if (!stop.target || !rect) {
    return <div className="fixed inset-0 z-[70]" style={{ pointerEvents: 'none' }} aria-live="polite">{card({ left: '50%', bottom: 32, transform: 'translateX(-50%)', pointerEvents: 'auto' })}</div>;
  }

  const vw = window.innerWidth, vh = window.innerHeight;
  const box = { left: rect.left - PAD, top: rect.top - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 };
  const left = Math.max(16, Math.min(vw - W - 16, box.left));
  const below = box.top + box.height + 14;
  const top = below + 170 > vh ? Math.max(16, box.top - 14 - 150) : below;
  return (
    <div className="fixed inset-0 z-[70]" aria-live="polite">
      <span aria-hidden="true" className="pointer-events-none absolute" style={{ ...box, borderRadius: 12, boxShadow: '0 0 0 3px #2F62C4, 0 0 0 9999px rgba(20,20,19,.5)', transition: `left .55s ${EASE}, top .55s ${EASE}, width .55s ${EASE}, height .55s ${EASE}` }} />
      {card({ left, top })}
    </div>
  );
}
