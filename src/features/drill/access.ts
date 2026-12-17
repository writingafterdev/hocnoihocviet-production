'use client';

import { useBuyer, usePro } from '@/lib/pro';

/**
 * What a student may practise in Phát triển ý (Tài liệu is read by the same rule on the server):
 *  - macro A: everyone;
 *  - macro B and C: only people who bought the document (their email is in the buyer list), Pro or not;
 *  - the app's own statements: only Pro.
 * A statement of the student's own Thử thách / Dùng thử is opened from the challenge (&c=1) and is not checked here.
 */
export function useDrillAccess() {
  const pro = usePro();
  const buyer = useBuyer();
  return {
    pro,
    buyer,
    /** Sections of the document the student may open, in order. */
    sections: (buyer ? ['A', 'B', 'C'] : ['A']) as ('A' | 'B' | 'C')[],
    /** Whether a macro of the document ("A1", "B18"...) is open. */
    macro: (code: string) => code.startsWith('A') || buyer,
    /** Whether the app's own statements are open. */
    own: pro,
  };
}
