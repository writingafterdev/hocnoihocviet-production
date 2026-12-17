import { sentenceParts, type Statement } from '@/content/statements';
import { CL } from '@/core/chain/constants';
import { ENDS } from '@/features/task2/chain-coach/ends';

export const sentenceStyle: React.CSSProperties = { margin: 0, fontFamily: CL.serif, fontSize: 21, lineHeight: 1.5, color: CL.ink };

/** Highlights in the statement: the starting point, the stakeholder and the ending point, swept in in reading order. */
const MARK = {
  start: { fg: CL.greenText, bg: CL.mintSoft, delay: '.15s' },
  who: { fg: '#17667A', bg: '#E4F5FA', delay: '.45s' },
  end: { fg: '#B33A1A', bg: CL.yellowSoft, delay: '.75s' },
} as const;

/** The statement with its start (mint), stakeholder (sky) and end (yellow) highlighted; `still` skips the highlighter sweep. */
export function Sentence({ s, still }: { s: Statement; still?: boolean }) {
  return (
    <>
      {sentenceParts(s.sentence).map((part, k) => {
        if (!part.mark) return <span key={k}>{part.text}</span>;
        const m = MARK[part.mark];
        const title = part.mark === 'who' ? 'Nhóm người' : ENDS[s.kind][part.mark];
        return <span key={k} title={title} className={'co-hl' + (still ? ' still' : '')} style={{ color: m.fg, ['--d' as string]: m.delay }}>{part.text}</span>;
      })}
    </>
  );
}
