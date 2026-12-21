import type { ReviewGroup } from '@/core/chain/types';

export interface BandScores { band: number; tr: number; cc: number; lr: number; gra: number }

export interface EssayReview {
  key: string;
  /** One group per criterion: tr, cc, lr, gra. */
  groups: ReviewGroup[];
  scores: BandScores;
  /** 'ai' = Claude; 'sample' = the worked sample; missing or 'mock' = rule-based checks. */
  source?: 'ai' | 'mock' | 'sample';
  /** Overall assessment across the four criteria (AI only). */
  summary?: string;
  /** Per criterion: the official descriptor phrase for its band and for the next band, why it got this band, what is missing, and what would raise it (AI only). May contain **bold**. */
  criteria?: Record<string, { why: string; gap?: string; next: string; bandQuote?: string; nextQuote?: string }>;
  /** One sentence praising something specific to keep (AI only). */
  praise?: string;
  /** Set by "Nộp lại" after a fix round: the scores changed against the last grading, with a line per criterion that moved (or didn't despite fixes). */
  rescore?: { notes: { criterion: string; text: string }[] };
  /** Criteria whose detailed comments failed to load (AI only); they can be retried once with `ticket`. */
  failed?: string[];
  /** The grading's ticket: for retrying failed comments, and sent by the next Viết lại so its round is counted. */
  ticket?: string;
  /** Viết lại rounds this grading's session has used so far, and whether the account has a cap on them (the button greys out at the cap). */
  rounds?: number;
  capped?: boolean;
  /** Viết lại rounds this account gets after its Nộp bài (the server's cap; free accounts get fewer). */
  maxRounds?: number;
  /** The band the comments were written toward (chosen on the score card). */
  target?: number;
  /**
   * Tự viết (no chains): the skeleton the AI read from the essay, from the same "scores" call: the position, each body's
   * mạch ý as argued (claim first, where it lands last) with `weak` when it is thin or jumps, and the conclusion.
   */
  skeleton?: { thesis: string; bodies: { sectionId: string; steps: string[]; weak: boolean }[]; conclusion: string };
  /**
   * The essay answers a different question from the prompt (misread, or one side of a comparison only): what the prompt
   * really asks and which of the student's ideas still serve it. TR is 5 at most, no sentence rewrites for ideas are shown
   * (the student rewrites it), and the next Viết lại is graded as a new essay (no floor).
   */
  misread?: { asks: string; reuse: string };
  /** The essay is on the right question but misses a word that limits it (all, only, regularly…): what the prompt asks. */
  missed?: string;
  /**
   * The grading stopped after the scores because the overall band reached the target: the comments are not written yet. The card
   * under the score offers them ("Xem thêm lỗi"); `completeEssayReview` fetches them under `ticket`.
   */
  partial?: boolean;
  /**
   * Chấm theo 5 tầng: the grading gave only the overall band and comment, and the comments come layer by layer ("Sửa bài cùng mình", Pro).
   * `layer` = the layer being worked on (0 = not started, 6 = all five done), `done` = the layers finished, `news` = those finished by the last call
   * (shown once as congratulations).
   */
  cascade?: { layer: number; /** The fixes already checked and passed, kept for the rest of the grading so no later round raises them again. */ settled?: SettledFix[]; done: number[]; news: number[]; /** The essay as it was first graded, given to every later layer as context. */ original?: string; /** The scores of that first grading, for the two-version comparison. */ first?: { tr: number; cc: number; lr: number; gra: number; band: number }; /** The comments each finished layer had (label and text), kept so the student can read them again. */ notes?: Record<number, { label: string; text: string; before?: string; after?: string }[]> };
  /** The essay as it was graded, section by section: the Các phiên bản view shows each grading with its comments on this text. */
  sections?: { id: string; label: string; text: string }[];
  /** While grading (never saved): criteria whose comments haven't arrived yet. */
  loading?: string[];
}

export interface CheckOut { solved: boolean; reply: string; ask: string }

/** One fix the student made that "Kiểm tra" passed: the problem, the words before and after, and why it passed. Later gradings treat it as done. */
export interface SettledFix { layer: number; label: string; problem: string; before: string; after: string; reply: string }
