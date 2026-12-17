import type { ChainCheckOut, ChainNote } from '@/lib/ai/chain-coach';

/** A note placed on the chain the student sees: positions mapped back to indexes in `steps` (empty steps skipped). */
export interface PlacedNote extends ChainNote {
  /** Index in `steps` of the step the note is on (repeat, overclaim, trait, detail), or of the step before the arrow (jump); -1 = the starting point. */
  step: number;
  /** Jump into the ending point. */
  toEnd?: boolean;
  where: string;
}

export interface CheckResult extends ChainCheckOut { snap: string; placed: PlacedNote[] }
