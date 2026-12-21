/** Where a student is in Thử thách, from their run and the boxes they finished. Pure (client and scripts). */
export interface RunState {
  startedAt: number; deck: string[]; sampleId: string;
  copyDoneAt: number | null; paragraph: string | null; paraDoneAt: number | null;
  threadsUrl: string | null; threadsStatus: 'wait' | 'ok' | 'bad' | null; threadsReason?: string | null;
  giftDays?: number | null; giftActivatedAt?: number | null;
  /** The shorter run of people who bought the macro document, and when they said they sent the feedback form. */
  trial?: boolean; feedbackDoneAt?: number | null;
}
export type Dot = 'done' | 'cur' | 'lock';
export interface Progress {
  /** 1 first 4 boxes (any four) · 2 Chép sample · 3 the other 4 boxes · 4 Viết đoạn · 5 share · 6 link waiting for review · 7 approved (gift). */
  step: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  firstDone: number; secondDone: number; copyDone: boolean;
  /** How far the green line runs, in columns of the 7 on the track (1 = Chép sample, 3 = the last 4 boxes, 6 = the gift). */
  p: number;
  dots: [Dot, Dot, Dot, Dot, Dot];
}

export function challengeProgress(run: RunState, done: ReadonlySet<string>): Progress {
  // The eight boxes are picked in any order: the first four finished are "the first four", the rest "the last four".
  const total = run.deck.filter((id) => done.has(id)).length;
  const firstDone = Math.min(4, total);
  const secondDone = Math.max(0, total - 4);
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

/** How many mạch ý a buyer must finish to move on (runs made when there were 3 boxes keep their 3; one is enough). */
export const TRIAL_BOXES_NEEDED = 1;
/** Where a buyer is in "Dùng thử cùng mình": 1 one mạch ý · 2 Chép sample · 3 Viết một đoạn · 4 Góp ý · 5 the gift. */
export interface TrialProgress {
  step: 1 | 2 | 3 | 4 | 5;
  boxesDone: number;
  /** How far the green line runs, in columns of the 5 on the track (the 4 steps and the gift). */
  p: number;
  dots: [Dot, Dot, Dot, Dot];
}
export function trialProgress(run: RunState, done: ReadonlySet<string>): TrialProgress {
  const boxesDone = Math.min(run.deck.length, run.deck.filter((id) => done.has(id)).length);
  const step: TrialProgress['step'] = boxesDone < TRIAL_BOXES_NEEDED ? 1 : !run.copyDoneAt ? 2 : !run.paraDoneAt ? 3 : !run.feedbackDoneAt ? 4 : 5;
  const p = step - 1;
  const dots = [1, 2, 3, 4].map((n) => (step === 5 || n < step ? 'done' : n === step ? 'cur' : 'lock')) as TrialProgress['dots'];
  return { step, boxesDone, p, dots };
}

/** Whether the gift box can be opened: a Threads link approved in Thử thách, or the feedback form sent in "Dùng thử cùng mình". */
export const giftReady = (run: Pick<RunState, 'trial' | 'feedbackDoneAt' | 'threadsStatus'>) => (run.trial ? !!run.feedbackDoneAt : run.threadsStatus === 'ok');
/** One answer counts when it has at least 3 words and 15 characters; the feedback needs 2 of the 3 (the gift is not for "djdjdj"). */
export const answerEnough = (t: string) => { const s = t.trim(); return s.length >= 15 && s.split(/\s+/).length >= 3; };
export const feedbackEnough = (answers: string[]) => answers.filter(answerEnough).length >= 2;
/** The days in a trial's gift: the same for everyone. */
export const TRIAL_GIFT_DAYS = 7;
