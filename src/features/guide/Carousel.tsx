'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/buttons/button';
import { LinkButton } from '@/components/ui/buttons/link-button';
import { usePro } from '@/lib/pro/plan';
import { FixIdeas, FixWords, FourSteps, NewScore, Scores, WriteIt } from './art';
import { Words } from './Words';

const SLIDES = [
  { art: FourSteps, title: 'Một bài có 4 bước nè', text: 'Có điểm rồi khoan nghỉ nha! Tự sửa bài của chính mình mới là lúc học được nhiều nhất.' },
  { art: WriteIt, title: 'Viết bài trước đã', text: 'Đủ 250 từ là bấm **Nộp bài** được rồi. Quên từ tiếng Anh thì có **Dịch** kế bên nha.' },
  { art: Scores, title: 'AI chấm theo 4 tiêu chí của IELTS', text: 'Hơi lâu xíu, khoảng 2–3 phút, bạn đừng tắt trang này nha. AI cũng có lúc chấm sai, nên đừng tin điểm 100% nhó.' },
  { art: FixIdeas, title: 'Tự sửa ý trước', text: 'Mình chỉ chỗ người đọc chưa hiểu và nói vì sao. Còn viết lại là bạn tự viết, mình hông viết giùm đâu nha (¬‿¬) Bí quá thì bấm **Gợi ý**.', pro: true },
  { art: FixWords, title: 'Rồi tự sửa từ vựng với ngữ pháp', text: 'Sau khi nội dung đã okie dokie rồi thì chúng ta sẽ biến nó thành một bài "hoàn hảo" với các từ vựng hay hơn, ngữ pháp gọn gàng hơn,.....' },
  { art: NewScore, title: 'Chấm lại xem điểm mới nè', text: 'Câu nào đã đổi, tiêu chí nào tăng, bạn thấy hết luôn. Chưa ưng điểm thì tự sửa tiếp tới khi nào đạt aim thì thoaiii' },
];

/** The writing workflow in six slides: next, back, a swipe, or the arrow keys. */
export function Carousel({ start, last, onClose }: { start: number; last: string; onClose: () => void }) {
  const [i, setI] = useState(start);
  const pro = usePro();
  const end = i === SLIDES.length - 1;
  const go = (d: number) => setI((n) => Math.max(0, Math.min(SLIDES.length - 1, n + d)));
  const from = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  return (
    <>
      <div className="overflow-hidden rounded-t-2xl" style={{ touchAction: 'pan-y' }}
        onTouchStart={(e) => { from.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
        onTouchEnd={(e) => {
          if (!from.current) return;
          const dx = e.changedTouches[0].clientX - from.current.x, dy = e.changedTouches[0].clientY - from.current.y;
          from.current = null;
          if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
        }}>
        <div className="guide-move flex items-stretch" style={{ transform: `translateX(${-100 * i}%)`, transition: 'transform .38s cubic-bezier(.22,1,.36,1)' }}>
          {SLIDES.map((s, k) => (
            <section key={s.title} aria-hidden={k !== i} inert={k !== i} className="box-border min-w-0 shrink-0 grow-0 basis-full">
              <div aria-hidden="true" className="flex h-[360px] items-center justify-center bg-[#EEF3FC] p-4 sm:h-[312px] sm:p-8"><s.art /></div>
              <div className="px-5 pt-[18px] sm:px-8 sm:pt-[22px]">
                <h2 className="m-0 text-[19px] font-semibold leading-[1.3] tracking-[-0.01em] text-ink sm:text-[21px]">{s.title}</h2>
                <p className="m-0 mt-2 text-[14.5px] leading-[1.6] text-[#404040] sm:text-[15px]"><Words>{s.text}</Words></p>
                {s.pro && !pro && <p className="m-0 mt-1.5 text-sm font-semibold leading-[1.55] text-[#2F62C4]">Từ bước này là của Pro nha. Chưa có Pro thì bạn vẫn xem được điểm với nhận xét chung.</p>}
              </div>
            </section>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-3 px-5 pb-5 pt-4 sm:px-8 sm:pb-[26px]">
        <span className="mr-auto text-sm tabular-nums text-[#737373]" aria-live="polite">{i + 1}/{SLIDES.length}</span>
        {!end && <LinkButton variant="secondary" onClick={onClose}>Bỏ qua</LinkButton>}
        {i > 0 && <Button variant="secondary" onClick={() => go(-1)}>Trước</Button>}
        <Button data-main onClick={() => (end ? onClose() : go(1))}>{end ? last : 'Tiếp'}</Button>
      </div>
    </>
  );
}
