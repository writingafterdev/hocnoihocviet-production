'use client';

import Link from 'next/link';
import { FREE_LIMIT, MAX_ROUNDS, type AiKind } from '@/lib/ai/config';
import { useLeft } from './allowance';

type CardKind = 'essay' | 'task1' | 'guided' | 'chain' | 'hint';

/** Out-of-uses copy for the weekly and monthly allowances (shown as a card with "Xem gói Pro"). */
export const LIMIT_CARD: Record<CardKind, { title: string; text: string }> = {
  essay: { title: `Tháng này bạn chấm đủ ${FREE_LIMIT.essay.n} bài Task 2 rồi nè`, text: 'Bài vẫn được lưu nguyên đó. Đầu tháng sau mình chấm tiếp cho bạn nha, còn muốn chấm liền thì lên Pro nhế nhế nhế...' },
  task1: { title: `Tháng này bạn chấm đủ ${FREE_LIMIT.task1.n} bài Task 1 rồi nè`, text: 'Bài vẫn được lưu nguyên đó. Đầu tháng sau mình chấm tiếp cho bạn nha, còn muốn chấm liền thì lên Pro nhế nhế nhế...' },
  guided: { title: 'Bài có hướng dẫn tháng này bạn dùng rồi nè', text: 'Tự viết vẫn thoải mái nha, còn muốn mình dắt từng bước mọi bài thì lên Pro nhế nhế nhế' },
  chain: { title: `Tuần này bạn phát triển đủ ${FREE_LIMIT.chain.n} mạch ý rồi, giỏi ghê`, text: "Thứ Hai lượt mới về. Lên Pro thì phát triển bao nhiêu cũng được luôn :')" },
  hint: { title: `Tuần này bạn dùng hết ${FREE_LIMIT.hint.n} gợi ý rồi`, text: "Thứ Hai có gợi ý mới. Lên Pro thì gợi ý thả ga luôn :')" },
};

/** Out-of-uses line for the daily allowances (text only: a new day brings new uses). */
export const LIMIT_LINE: Partial<Record<AiKind | 'rounds' | 'sessions' | 'recap', string>> = {
  rounds: `Bài này bạn đã Viết lại đủ ${MAX_ROUNDS} lần rồi nè. Viết bài mới hoặc nộp lại từ đầu để chấm tiếp nha.`,
  recap: 'Tổng hợp những thứ cần nhớ dành cho gói Pro nè. Lên Pro để dùng nha.',
  sessions: 'Đề này bạn đã luyện hết lượt của gói rồi nè. Chọn đề khác để chấm tiếp nha.',
  translate: `Hôm nay bạn dịch hết ${FREE_LIMIT.translate.n} lượt rồi, mai quay lại nha.`,
  fix: `Hôm nay bạn sửa hết ${FREE_LIMIT.fix.n} câu rồi, mai sửa tiếp nha.`,
  vocab: `Hôm nay bạn tạo hết ${FREE_LIMIT.vocab.n} đoạn từ vựng rồi, mai làm tiếp nha.`,
  assist: 'Hôm nay mình trợ giúp hết lượt rồi, mai gặp lại nha.',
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

/** "Tháng này bạn còn N lượt chấm nha" beside a grading button, for free accounts. */
export function LeftNote({ kind, unit = 'lượt chấm' }: { kind: 'essay' | 'task1' | 'guided'; unit?: string }) {
  const left = useLeft(kind);
  if (left == null) return null;
  return (
    <span style={{ fontFamily: 'var(--font-sans)', fontSize: 12.5, color: '#737373', whiteSpace: 'nowrap' }}>
      {left > 0 ? <>Tháng này bạn còn <b style={{ color: '#171717' }}>{left}</b> {unit} nha</> : kind === 'guided' ? 'Hết bài có hướng dẫn tháng này rồi' : 'Hết lượt chấm tháng này rồi'}
    </span>
  );
}
