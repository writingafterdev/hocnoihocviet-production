import { Check } from 'lucide-react';
import { CL } from '@/core/chain/constants';
import type { NotePath } from '@/core/chain/types';

/** The number of a step, the same on the paragraph's mạch ý and on its comment. */
export const StepNo = ({ n, done, quiet }: { n: number; done?: boolean; quiet?: boolean }) => (
  <span aria-hidden="true" style={{ flexShrink: 0, width: 18, height: 18, marginTop: 1, borderRadius: 6, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontFamily: CL.sans, fontSize: 11.5, fontWeight: 700, background: done ? CL.mintSoft : quiet ? '#fff' : CL.redSoft, color: done ? CL.greenText : quiet ? CL.ink5 : CL.redText }}>{done ? <Check size={12} strokeWidth={3} /> : n}</span>
);

/** What one body paragraph has to show and the steps that get there: a step with a comment on it carries that comment's number. */
/** `alone`: beside one comment only (the phone's sheet), so the other steps are not ticked: they may have comments of their own. */
export function PathBox({ path, open, className, alone }: { path: NotePath; open: Set<number>; className?: string; alone?: boolean }) {
  return (
    <div className={className} style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 8, borderRadius: 10, padding: '12px 14px', background: '#F7F9FD', border: '1px solid #DCE7F7', fontFamily: CL.sans, cursor: 'default' }}>
      <span style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.45, color: CL.ink, textWrap: 'pretty' }}>Đoạn này cần cho thấy: {path.aim.replace(/^cho thấy( rằng)?\s+/i, '')}</span>
      <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
        {path.steps.map((s, i) => (
          <li key={i} style={{ display: 'flex', gap: 8, fontSize: 13.5, lineHeight: 1.5, color: open.has(i + 1) ? CL.ink : CL.ink6 }}>
            <StepNo n={i + 1} done={!alone && !open.has(i + 1)} quiet={alone && !open.has(i + 1)} />
            <span>{s}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** The mạch of each paragraph that has comments, with the steps still to be worked on. */
export function pathsOf(list: { section?: string; path?: NotePath; done?: boolean }[]) {
  const out = new Map<string, { path: NotePath; open: Set<number> }>();
  for (const x of list) {
    if (!x.section || !x.path) continue;
    const had = out.get(x.section) || { path: x.path, open: new Set<number>() };
    if (!x.done) for (const n of x.path.at) had.open.add(n);
    out.set(x.section, had);
  }
  return out;
}
