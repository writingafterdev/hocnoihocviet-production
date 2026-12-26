'use client';

import { CL } from '@/core/chain/constants';
import { ClLabel } from '@/features/shared/chain/primitives';
import type { Task1Regroup } from '@/core/task1/types';

/** The one big comment: what goes wrong, how to group instead and why, and what to do with the next chart. */
export function RegroupCard({ regroup }: { regroup: Task1Regroup }) {
  const head = { fontSize: 13, fontWeight: 700, color: CL.ink } as const, body = { margin: 0, fontSize: 13, lineHeight: 1.6, color: CL.ink7 } as const;
  return (
    <section style={{ flexShrink: 0, borderRadius: 10, border: '1px solid ' + CL.border, background: '#fff', padding: '14px 16px 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <b style={{ fontSize: 14, color: CL.ink }}>Cách chia đoạn này làm người đọc không theo được</b>
        <p style={body}>{regroup.problem}</p>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span style={head}>Chia lại thế này</span>
        {regroup.bodies.map((b, i) => (
          <div key={i} style={{ borderRadius: 8, background: '#F7F9FD', border: '1px solid #DCE7F7', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ ...head, color: '#2F62C4' }}>Đoạn {i + 1}: {b.name}</span>
            <span style={body}>{b.aim}</span>
            <ol style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.6, color: CL.ink7 }}>{b.steps.map((t, k) => <li key={k}>{t}</li>)}</ol>
          </div>
        ))}
        <p style={body}>{regroup.why}</p>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={head}>Lần sau gặp biểu đồ khác</span>
        <p style={body}>{regroup.takeaway}</p>
      </div>
    </section>
  );
}

/** The report while the body is written again: what stays is read only, one empty box per new paragraph, the old ones below to take sentences from. */
export function RegroupEssay({ paragraphs, regroup, set }: { paragraphs: string[]; regroup: Task1Regroup; set: (patch: Partial<Task1Regroup>) => void }) {
  const text = { margin: 0, whiteSpace: 'pre-wrap', fontFamily: CL.serif, fontSize: 15, lineHeight: 1.75, color: CL.ink8 } as const;
  return (
    <section style={{ borderRadius: 12, border: '1px solid ' + CL.border, background: '#fff', minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', minHeight: 50, padding: '0 20px', borderBottom: '1px solid ' + CL.ink1, background: CL.panel }}>
        <ClLabel color={CL.ink}>Viết lại thân bài</ClLabel>
      </div>
      <div className="cl-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '18px 22px 26px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        {paragraphs.slice(0, regroup.old[0]).map((t, i) => <p key={i} style={{ ...text, color: CL.ink5 }}>{t}</p>)}
        {regroup.bodies.map((b, i) => {
          const check = regroup.checks?.[i];
          return (
            <label key={i} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <ClLabel color={CL.ink}>Đoạn {i + 1}: {b.name}</ClLabel>
              <textarea value={regroup.drafts[i] || ''} rows={6} spellCheck={false}
                onChange={(e) => set({ drafts: regroup.bodies.map((_, k) => (k === i ? e.target.value : regroup.drafts[k] || '')), checks: regroup.checks?.map((c, k) => (k === i ? { ok: false, reply: '' } : c)) })}
                style={{ ...text, width: '100%', boxSizing: 'border-box', resize: 'vertical', borderRadius: 10, border: '1px solid ' + (check?.reply ? (check.ok ? '#B9DDB0' : '#F5C7B8') : CL.ink2), padding: '10px 12px' }} />
              {check?.reply && <span role="status" style={{ fontSize: 12.5, lineHeight: 1.5, color: check.ok ? '#2D881A' : '#D2401B' }}>{check.reply}</span>}
            </label>
          );
        })}
        {paragraphs.map((t, i) => (i > regroup.old[0] && !regroup.old.includes(i) ? <p key={i} style={{ ...text, color: CL.ink5 }}>{t}</p> : null))}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, borderTop: '1px solid ' + CL.ink1, paddingTop: 14 }}>
          <ClLabel>Đoạn cũ của bạn</ClLabel>
          {regroup.old.map((i) => <p key={i} style={{ ...text, color: CL.ink5 }}>{paragraphs[i]}</p>)}
        </div>
      </div>
    </section>
  );
}
