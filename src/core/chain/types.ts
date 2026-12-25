/** Question type inside a Task 2 prompt. Decides chips, rope/stance and solution links. */
export type Shape = 'verdict' | 'cause' | 'problem' | 'planproblem' | 'effect' | 'solution';
export type Side = 'left' | 'right' | null;
export type Tone = 'benefit' | 'cost' | null;
/** What a cause chain is about: what individuals do, or what the system behind them does. */
export type Level = 'Cá nhân' | 'Hệ thống';

export interface Question {
  n: number;
  shape: Shape;
  q: string;
  /** Rope end labels, verdict questions only: [left, right]. */
  sides?: [string, string];
}

export interface PromptSpec {
  id: string;
  label?: string;
  text: string;
  questions: Question[];
  reqs?: string[];
  driver?: string;
  /** Comparison prompts (two real options): the second option's driver. `driver` is option A, `driver2` is B. */
  driver2?: string;
  /** The prompt claims one option is "the best" or "the only" way: B is a rival the student can rename. */
  claim?: 'best' | 'only';
  stakeholders?: string[];
  chains?: Chain[];
}

export interface Finding {
  id: string;
  kind: string;
  text: string;
  side: Side;
  /** 'all' = the whole chain, a number = that Scope branch. */
  target: 'all' | number;
  empty?: boolean;
}

export interface Branch {
  label: string;
  steps: string[];
  side?: Side;
  effect?: string;
}

export interface Split {
  at: number;
  noun: string;
  branches: Branch[];
}

export interface JumpFlag { at: number; snap: string; q: string }
export interface VagueFlag { step: number; snap: string; word: string; q: string }

export interface ChainCheck {
  snapshot: string;
  flags: JumpFlag[];
  vague: VagueFlag[];
  note?: string;
  dismissed?: string[];
}

export interface Chain {
  id: string;
  /** Which question (①, ②…) this chain answers. */
  q: number;
  title: string;
  tone: Tone;
  pos?: number;
  area: string;
  /** Cause questions only, kept for chains made before the type was derived from the steps. See `levelOf`. */
  level?: Level | null;
  /** Cause questions: how many of the first steps are upstream (system) causes. The rest are the individual's. */
  sys?: number;
  /** Idea map: the cell this chain started from (row × column), the question it asked and, for solutions, the cause it addresses. */
  cell?: { r: string; c: string; q: string; label?: string } | null;
  steps: string[];
  /** Phản bác · Có cách tốt hơn: one paragraph with two chains. `steps` holds both in a row; this is the index where the second begins. */
  joint?: number;
  /** The fixed last line of the mạch ý, set by the chosen direction: "Vì vậy nên …" (side right) or "Vì vậy không nên …" (side left). */
  ending?: { yes: string; no: string };
  split: Split | null;
  findings: Finding[];
  side?: Side;
  /** Comparison prompts: which of the two drivers this chain starts from. Missing means A. */
  drv?: 'A' | 'B' | null;
  /** Solution chains: id of the cause/problem chain this solution addresses. */
  fixes?: string | null;
  check?: ChainCheck;
  /** ① Dựng mạch: which end the student writes; the other one the prompt suggests. */
  mine?: 'start' | 'end';
  /** ① Dựng mạch: false while the chain is still two boxes (start, end); true once the middle can be built. */
  built?: boolean;
  /** Viết có hướng dẫn: the job ① Chọn hướng bài gave this mạch ý (e.g. Công nhận · "Lợi ích của việc…"). */
  /** `alt`: the opposite job it can be switched to (Làm được ⇄ Không làm được…), which also flips its side. */
  role?: { id: string; tag: string; text: string; /** Added with "Thêm mạch ý": the student can retitle, switch and move it. */ extra?: boolean; /** What the box asks, in the prompt's words (benefit / drawback). */ ph?: string; /** The question in the first step, in the prompt's words. */ q?: string; /** Phản bác · Có cách tốt hơn: the first-step question (the cost of the way now) and the later ones (a way that avoids it). */ cq?: string; aq?: string; alt?: { id: string; tag: string; text: string } };
}

/** What a body paragraph has to show (`aim`) and the steps that get there; `at`: the steps (from 1) this comment is about. */
export interface NotePath { aim: string; steps: string[]; at: number[] }

/** One item of feedback in a review panel (chain review or essay review). */
export interface ReviewItem {
  key: string;
  where: string;
  text: string;
  chainId?: string;
  sectionId?: string;
  target?: 'stance';
  /** What `snap` captured, so the panel can tell when the student has changed it: two steps, one step, a whole chain, the stance. */
  snapKind?: 'flag' | 'vague' | 'chain' | 'stance';
  at?: number;
  snap?: string;
  /** Exact words the comment is about; underlined in the essay. */
  word?: string;
  /** Essay feedback: the quoted passage, shown above the comment. */
  quote?: string;
  /** Essay feedback: a short name for the error, shown as the comment's title. */
  label?: string;
  /** Essay feedback: the error type (an id from lib/error-types). */
  kind?: string;
  /** Essay feedback: a drop-in replacement for `quote`, when the fix fits inside it. */
  fix?: string;
  /** Essay feedback on ideas or flow: nothing is struck; a new sentence (`fix`) goes in right after the quoted sentence, so the essay shows a highlighted blank there. */
  add?: boolean;
  /** Essay feedback on ideas: the quoted sentence should go (it doesn't serve the paragraph, or repeats another); fixing it removes it. */
  cut?: boolean;
  /** `fix` comes from the band 8 version the student never sees: it is not shown anywhere, not even as first letters. "Kiểm tra" compares ideas with it, "Gợi ý" draws on it. */
  hidden?: boolean;
  /** Words and grammar, once ideas and flow are fixed: the student writes the sentence again; `fix` is the polished one, shown only through "Gợi ý" (its meaning `vi` and the first letters). */
  copy?: boolean;
  /** Essay feedback on ideas: the paragraph's mạch ý and where on it this comment sits. */
  path?: NotePath;
  /** Essay feedback: the Vietnamese meaning of `fix` (shown with its first-letter hints). */
  vi?: string;
  /** Essay feedback on ideas or flow: guiding questions that lead to `fix`, from the same grading call. */
  ask?: string[];
  /** Ideas and flow: what to do, as an instruction (newer gradings; older ones carry `ask` questions). */
  how?: string;
  /** Essay feedback on ideas or flow: an example sentence in the student's own idea, showing what the fix looks like. */
  example?: string;
  /** A guided fix (the sample review): questions, a sentence starter, and a model rewrite of the quote with its meaning (the copy-hints in "Gợi ý cách viết"). */
  task?: { title?: string; ask: string[]; starter?: string; ok?: string; model?: string; vi?: string };
  /**
   * Essay feedback, one thread per place in the essay: every comment on this sentence (ideas, flow, words, grammar) as a
   * reason. The thread's own `quote` is the sentence and its `fix` the one rewrite that covers all of them.
   */
  reasons?: { crit: string; label: string; text: string; kind?: string; word?: string; fix?: string; cut?: boolean }[];
  para?: boolean;
  fixed?: boolean;
}

export interface ReviewGroup {
  id: string;
  title: string;
  items: ReviewItem[];
}

