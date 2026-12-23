import type { EssayReview, EssaySection } from '@/features/task2/grading/scoring';
import { CL } from '@/core/chain/constants';
import { ClLabel } from '@/features/shared/chain/primitives';

/** The dashed row for Mở bài / Kết bài in the left panel, with what the essay says there when known. */
const EndRow = ({ label, text }: { label: string; text?: string }) => (
  <div style={{ flexShrink: 0, borderRadius: 10, border: '1px dashed ' + CL.ink2, padding: '9px 12px', display: 'flex', flexDirection: 'column', gap: 2 }}>
    <span style={{ fontFamily: CL.sans, fontSize: 12, color: CL.ink4 }}>{label}</span>
    {text && <span style={{ fontFamily: CL.sans, fontSize: 13, lineHeight: 1.5, color: CL.ink7 }}>{text}</span>}
  </div>
);

/**
 * "Khung bài của bạn" (Tự viết, after grading): each body's mạch ý as the essay actually argued it, from the claim to where it
 * lands. A body whose mạch ý is thin or jumps gets a light red background; the comments say why.
 */
export function SkeletonView({ skeleton, sections, onOpen }: { skeleton: NonNullable<EssayReview['skeleton']>; sections: EssaySection[]; onOpen: (id: string) => void }) {
  return (
    <>
      <ClLabel>Khung bài của bạn</ClLabel>
      <EndRow label="Mở bài" text={skeleton.thesis} />
      {skeleton.bodies.map((b, i) => {
        // The paragraphs may have been renumbered since the grading (a blank line taken out): then the bodies go by their order.
        const sec = sections.find((x) => x.id === b.sectionId) || sections.slice(1, -1)[i];
        const label = sec?.label || 'Thân bài';
        const line = b.weak ? '#F5C7B8' : CL.ink1;
        return (
          <button key={b.sectionId} type="button" className="cl-btn" onClick={() => onOpen(sec?.id || b.sectionId)}
            style={{ flexShrink: 0, textAlign: 'left', borderRadius: 12, border: '1px solid ' + (b.weak ? '#F5C7B8' : CL.ink2), background: b.weak ? CL.redSoft : '#fff', overflow: 'hidden', padding: 0, cursor: 'pointer' }}>
            <span style={{ display: 'block', padding: '10px 14px', borderBottom: '1px solid ' + line, fontFamily: CL.sans, fontSize: 13, fontWeight: 600, color: CL.ink }}>{label}</span>
            <ol style={{ listStyle: 'none', margin: 0, padding: '10px 10px 12px', display: 'flex', flexDirection: 'column' }}>
              {b.steps.map((t, k) => {
                const first = k === 0, end = k === b.steps.length - 1 && k > 0;
                return (
                  <li key={k} style={{ display: 'flex', gap: 10, padding: '4px 6px' }}>
                    {/* The thread: each dot joined to the next by a line, like the mạch ý everywhere else. */}
                    <span aria-hidden="true" style={{ position: 'relative', width: 9, flexShrink: 0 }}>
                      {k < b.steps.length - 1 && <span style={{ position: 'absolute', left: 4, top: 15, bottom: -15, width: 1, background: CL.ink3 }} />}
                      <span style={{ position: 'absolute', top: 6, left: 0, width: 9, height: 9, borderRadius: end ? 2 : 99, background: first ? CL.green : end ? '#B8862B' : '#D4D4D4' }} />
                    </span>
                    <span style={{ fontFamily: CL.sans, fontSize: 13, lineHeight: 1.5, fontWeight: end ? 600 : 400, color: first || end ? CL.ink8 : CL.ink6 }}>{t}</span>
                  </li>
                );
              })}
            </ol>
          </button>
        );
      })}
      <EndRow label="Kết bài" text={skeleton.conclusion} />
    </>
  );
}
