/** Where a student is in Thử thách, from their run and the boxes they finished. Pure (client and scripts). */
export interface RunState {
  startedAt: number; deck: string[]; sampleId: string;
  copyDoneAt: number | null; paragraph: string | null; paraDoneAt: number | null;
  threadsUrl: string | null; threadsStatus: 'wait' | 'ok' | 'bad' | null; threadsReason?: string | null;
  giftDays?: number | null; giftActivatedAt?: number | null;
}
export type Dot = 'done' | 'cur' | 'lock';
export interface Progress {
  /** 1 first 4 boxes · 2 Chép mẫu · 3 last 4 boxes · 4 Viết đoạn · 5 share · 6 link waiting for review · 7 approved (gift). */
  step: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  firstDone: number; secondDone: number; copyDone: boolean;
  /** How far the green line runs, in columns of the 7 on the track (1 = Chép mẫu, 3 = the last 4 boxes, 6 = the gift). */
  p: number;
  dots: [Dot, Dot, Dot, Dot, Dot];
}

export function challengeProgress(run: RunState, done: ReadonlySet<string>): Progress {
  const firstDone = run.deck.slice(0, 4).filter((id) => done.has(id)).length;
  const secondDone = run.deck.slice(4).filter((id) => done.has(id)).length;
  const copyDone = !!run.copyDoneAt;
  const step: Progress['step'] = firstDone < 4 ? 1 : !copyDone ? 2 : secondDone < 4 ? 3 : !run.paraDoneAt ? 4
    : run.threadsStatus === 'ok' ? 7 : run.threadsStatus === 'wait' ? 6 : 5;
  const p = step === 1 ? firstDone * 0.25 : step === 2 ? 1 : step === 3 ? 3 + secondDone * 0.25 : step === 4 ? 4 : step === 5 ? 5 : step === 6 ? 5 : 6;
  const at = Math.min(step, 5);
  const dots = [1, 2, 3, 4, 5].map((n) => (step === 7 || n < at ? 'done' : n === at ? 'cur' : 'lock')) as Progress['dots'];
  return { step, firstDone, secondDone, copyDone, p, dots };
}

/** The gift can be activated until the end of 31/1/2027 (Vietnam time). */
export const GIFT_DEADLINE = Date.UTC(2027, 0, 31, 16, 59, 59);
export const GIFT_DEADLINE_TEXT = '31/1';
