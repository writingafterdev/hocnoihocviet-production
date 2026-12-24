import type { ReactNode } from 'react';
import { CL } from '@/core/chain/constants';
import { CRITERIA } from '@/core/essay/criteria';
import { Skeleton } from '@/components/ui/skeleton/skeleton';
import { ThinkingLoader } from '@/components/ui/thinking-loader';

const GRADING_PHASES = ['Đang đọc bài', 'Đang chấm lập luận', 'Đang chấm độ mạch lạc', 'Đang chấm từ vựng', 'Đang chấm ngữ pháp', 'Đang viết nhận xét'];

/** A grey block that shimmers: stands in for text that is on its way. */
const Bone = ({ w = '100%', h = 11, r }: { w?: number | string; h?: number; r?: number }) => <Skeleton shape="text" style={{ width: w, height: h, ...(r ? { borderRadius: r } : {}) }} />;

/** A comment card that hasn't arrived yet: title, quote, two lines of text. */
export function CommentBone() {
  return (
    <div aria-hidden="true" style={{ flexShrink: 0, padding: '14px 14px', display: 'flex', flexDirection: 'column', gap: 9, borderRadius: 12, border: '1px solid ' + CL.ink1, background: '#fff' }}>
      <span style={{ display: 'flex', justifyContent: 'space-between' }}><Bone w="46%" h={12} /><Bone w="16%" h={10} /></span>
      <Bone w="92%" h={10} /><Bone w="70%" h={10} />
      <Bone w="100%" /><Bone w="84%" />
    </div>
  );
}

/** While the AI reads a whole essay: how long it takes, so the student doesn't close the page. */
export function WaitNote() {
  return (
    <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 12, borderRadius: 12, border: '1px solid #DCE7F7', background: '#F7F9FD', padding: '14px 16px', fontFamily: CL.sans, fontSize: 13, lineHeight: 1.5, color: '#404040' }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/illustrations/worker-having-a-coffee-break.svg" alt="" style={{ width: 56, height: 56, flexShrink: 0, objectFit: 'contain', mixBlendMode: 'multiply' }} />
      <span>AI đọc cả bài nên thường mất 2–3 phút. Bạn để trang này mở rồi đi uống miếng nước nha.</span>
    </div>
  );
}

/** The feedback panel while the essay is being graded and the scores haven't arrived: the layout, in grey, with a running timer. */
export function ReviewBone({ phases = GRADING_PHASES, note }: { phases?: string[]; /** Under the timer. */ note?: ReactNode }) {
  return (
    <>
      <section aria-hidden="true" style={{ flexShrink: 0, borderRadius: 12, border: '1px solid ' + CL.border, background: '#fff', overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '16px 18px 14px' }}>
          <Bone w={64} h={44} r={10} />
          <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}><Bone /><Bone w="88%" /><Bone w="60%" /></span>
        </div>
        <div style={{ display: 'flex', gap: 2, padding: '6px 6px 0', background: '#F5F5F5', borderTop: '1px solid ' + CL.ink1 }}>
          {CRITERIA.map(([id], k) => (
            <span key={id} style={{ flex: 1, borderRadius: '12px 12px 0 0', background: k === 0 ? '#fff' : 'transparent', padding: '12px 0 13px', display: 'flex', justifyContent: 'center' }}><Bone w={52} h={14} r={999} /></span>
          ))}
        </div>
        <div style={{ padding: '16px 18px 18px', display: 'flex', flexDirection: 'column', gap: 9 }}>
          <Bone w="76%" h={10} /><Bone /><Bone w="94%" /><Bone w="58%" h={10} /><Bone w="82%" />
        </div>
      </section>
      <span style={{ alignSelf: 'flex-start' }}><ThinkingLoader phases={phases} interval={2600} timer /></span>
      {note}
      <CommentBone /><CommentBone /><CommentBone />
    </>
  );
}
