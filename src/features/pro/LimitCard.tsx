'use client';

import Link from 'next/link';
import type { AiKind } from '@/lib/ai/config';
import { useLeft } from './allowance';

type CardKind = 'essay' | 'task1' | 'guided' | 'chain' | 'hint';

/** Out-of-uses copy for the shared allowances (shown as a card with "Xem gói Pro"). */
export const LIMIT_CARD: Record<CardKind, { title: string; text: string }> = {
  essay: { title: 'Hạn mức chấm bài của bạn đã đầy rồi nè', text: 'Bài vẫn được lưu nguyên đó. Vòng tròn ở góc trên cho bạn biết lúc nào hạn mức đặt lại, còn muốn chấm liền thì lên Pro nhế nhế nhế...' },
  task1: { title: 'Hạn mức chấm bài của bạn đã đầy rồi nè', text: 'Bài vẫn được lưu nguyên đó. Vòng tròn ở góc trên cho bạn biết lúc nào hạn mức đặt lại, còn muốn chấm liền thì lên Pro nhế nhế nhế...' },
  guided: { title: 'Hạn mức hỗ trợ viết của bạn đã đầy rồi nè', text: 'Tự viết vẫn thoải mái nha, còn muốn mình dắt từng bước mọi bài thì lên Pro nhế nhế nhế' },
  chain: { title: 'Hạn mức hỗ trợ viết của bạn đã đầy rồi, giỏi ghê', text: "Vòng tròn ở góc trên cho bạn biết lúc nào đặt lại. Lên Pro thì phát triển bao nhiêu cũng được luôn :')" },
  hint: { title: 'Hạn mức hỗ trợ viết của bạn đã đầy rồi nè', text: "Vòng tròn ở góc trên cho bạn biết lúc nào đặt lại. Lên Pro thì gợi ý thả ga luôn :')" },
};

/** Out-of-uses line for the other small jobs (text only: the ring in the header says when the allowance starts again). */
const FULL = 'Hạn mức hỗ trợ viết của bạn đã đầy rồi, vòng tròn ở góc trên cho bạn biết lúc nào đặt lại nha.';
export const LIMIT_LINE: Partial<Record<AiKind | 'rounds' | 'sessions' | 'recap', string>> = {
  rounds: `Bài này bạn đã dùng hết lượt chấm lại rồi nè. Viết bài mới hoặc nộp lại từ đầu để chấm tiếp nha.`,
  recap: 'Tổng hợp những thứ cần nhớ dành cho gói Pro nè. Lên Pro để dùng nha.',
  sessions: 'Đề này bạn đã luyện hết lượt của gói rồi nè. Chọn đề khác để chấm tiếp nha.',
  translate: FULL,
  fix: FULL,
  vocab: FULL,
  assist: FULL,
};

export const isCardKind = (k: string | undefined): k is CardKind => !!k && k in LIMIT_CARD;

export function ProLink({ height = 36 }: { height?: number }) {
  return <span className="pro-fill"><Link href="/pricing" style={{ display: 'inline-flex', alignItems: 'center', height, padding: '0 14px', borderRadius: 8, fontSize: 13.5, fontWeight: 600, whiteSpace: 'nowrap' }}>Xem gói Pro</Link></span>;
}

/** The soft Pro border around a white box. */
export const ringStyle = { background: 'linear-gradient(135deg,#FFD3BA 0%,#FFC9DA 35%,#E2CFF4 68%,#C9D9F8 100%)', padding: 1.5, borderRadius: 12 } as const;

/** The card shown in place of an action once its allowance is used up; nothing while uses are left (or for Pro). */
export function LimitCard({ kind, style }: { kind: CardKind; style?: React.CSSProperties }) {
  const left = useLeft(kind);
  if (left !== 0) return null;
  const c = LIMIT_CARD[kind];
  return (
    <div role="status" style={{ ...ringStyle, ...style }}>
      <div style={{ background: '#fff', borderRadius: 10.5, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', fontFamily: 'var(--font-sans)' }}>
        <div style={{ flex: '1 1 260px', minWidth: 0 }}>
          <b style={{ display: 'block', fontSize: 14, fontWeight: 600, color: '#171717' }}>{c.title}</b>
          <span style={{ display: 'block', marginTop: 3, fontSize: 13, lineHeight: 1.5, color: '#525252' }}>{c.text}</span>
        </div>
        <ProLink />
      </div>
    </div>
  );
}

/** Beside a grading button, for free accounts: nothing while there is allowance left (the ring in the header shows how much), a short line when it is used up. */
export function LeftNote({ kind }: { kind: 'essay' | 'task1' | 'guided'; unit?: string }) {
  const left = useLeft(kind);
  if (left !== 0) return null;
  return (
    <span style={{ fontFamily: 'var(--font-sans)', fontSize: 12.5, color: '#737373', whiteSpace: 'nowrap' }}>
      {kind === 'guided' ? 'Hết hạn mức hỗ trợ viết rồi' : 'Hết hạn mức chấm bài rồi'}
    </span>
  );
}
