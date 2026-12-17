'use client';

import { useBuyer, usePaidPro, usePro } from '@/lib/pro/plan';

/**
 * What a student may practise in Phát triển ý (Tài liệu is read by the same rule on the server):
 *  - macro A: everyone;
 *  - macro B and C: people who bought the document (their email is in the buyer list) and people whose Pro was paid for; a Pro given as a gift from the challenge does not open them;
 *  - the app's own statements: only Pro.
 * A statement of the student's own Thử thách / Dùng thử is opened from the challenge (&c=1) and is not checked here.
 */
export function useDrillAccess() {
  const pro = usePro();
  const buyer = useBuyer();
  const paid = usePaidPro();
  const docs = buyer || paid;
  return {
    pro,
    buyer,
    /** Whether macro B and C are open (bought the document, or a paid Pro). */
    docs,
    /** Sections of the document the student may open, in order. */
    sections: (docs ? ['A', 'B', 'C'] : ['A']) as ('A' | 'B' | 'C')[],
    /** Whether a macro of the document ("A1", "B18"...) is open. */
    macro: (code: string) => code.startsWith('A') || docs,
    /** Whether the app's own statements are open. */
    own: pro,
  };
}
