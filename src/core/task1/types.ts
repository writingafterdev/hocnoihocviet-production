import type { Anchors, Texts } from '@/core/essay/anchors';
import type { NotePath } from '@/core/chain/types';
import type { Row } from '@/core/task1/engine';
import type { EssayState } from '@/core/attempt/types';
/** What the AI says about a Task 1 report (shared by the grading route and the screens). */
export type Task1Crit = 'ta' | 'cc' | 'lr' | 'gra';
/** One comment on the report: the criterion, a short name, which paragraph (1-based), the exact words, why, and a fix. */
export interface Task1Comment { /** A word or grammar fix: the student writes the sentence again, "Gợi ý" shows its meaning and first letters. */ copy?: boolean; crit: Task1Crit; label: string; section: number; quote: string; text: string; fix: string; /** Đoạn này cần cho thấy gì, and the step(s) of its mạch this comment is about. */ path?: NotePath; /** Cách sửa: what to do, in Vietnamese (reviews from 26/11 on). */ how?: string; /** The fix's meaning in Vietnamese. */ vi?: string; /** Chart cells the comment is about, lit on the chart when it is picked. */ marks?: string[] }

/** When the body paragraphs are grouped so the chart can't be followed: one explanation, then every body paragraph written again. */
export interface Task1Regroup {
  problem: string;
  why: string;
  takeaway: string;
  /** The new body paragraphs: who goes in it, what it has to show, and its mạch. */
  bodies: { name: string; aim: string; steps: string[] }[];
  /** Which of the graded paragraphs were body paragraphs (from 0): the new ones take their place. */
  old: number[];
  drafts: string[];
  checks?: { ok: boolean; reply: string }[];
}

/** The AI's assessment of a Task 1 report, shaped like Task 2's: band, summary, per-criterion analysis, comments that quote the essay. */
export interface Task1Review {
  scores: { band: number; ta: number; cc: number; lr: number; gra: number };
  summary: string;
  praise: string;
  /** Per criterion: why this band, what is missing, the next step, and the descriptor phrases for this band and the next. */
  criteria: Record<Task1Crit, { why: string; gap: string; next: string; bandQuote: string; nextQuote: string }>;
  comments: Task1Comment[];
  /** The prompt's key features (from the checks) and whether the report covers each one. */
  features: { label: string; covered: boolean; note: string }[];
  /** "Khung bài của bạn": what the introduction and overview say, and each body paragraph's points (weak when thin or only listing numbers). */
  skeleton: { intro: string; overview: string; bodies: { section: number; points: string[]; weak: boolean }[] };
  /** Sửa bài the way Task 2 does it: 'sum' = graded, no comments yet; 'ideas' = TA and CC comments; 'words' = the sentences to write again. */
  stage?: 'sum' | 'group' | 'ideas' | 'words';
  regroup?: Task1Regroup;
  /** How many times comments were asked for (three at most), and the hidden band 8 version every round is measured by. */
  rounds?: number;
  sample?: string;
  /** The paragraphs that were graded, so highlights match what was read. */
  paragraphs: string[];
  /** Set after Sửa bài: the re-score's one-line notes (the criteria analysis above is from the grading before). */
  rescore?: { notes: { criterion: Task1Crit; text: string }[] };
}

/** 'compare' is the old chip-building step (attempts from before 30/11): it opens as 'overview'. */
export type Task1Step = 'overview' | 'main' | 'items' | 'plan' | 'write' | 'compare';

export interface ChooseState {
  /** Every option picked, right or wrong (wrong picks stay marked so the student sees what they tried). */
  picks: string[];
  /** Mục chính: the units chosen to get their own sentences, and whether they were checked. */
  mainSel: string[];
  mainChecked: boolean;
  /** Viết thành câu: what the student typed per right option. */
  typed: Record<string, string>;
  /** Chia đoạn: walk key → body paragraph (1-based); 0 or missing = not placed. */
  paras: Record<string, number>;
  paraN: number;
}

export interface Task1Attempt {
  id: string;
  promptId: string;
  createdAt: number;
  updatedAt: number;
  step: Task1Step;
  /** The old flow (before 30/11): findings built from chips and where they went. Read only for attempts written that way. */
  found: { row: Row }[];
  place: Record<number, string>;
  ov: number[];
  order: string[] | null;
  /** The choose flow (content/task1-choose): options picked, Mục chính, Viết thành câu, Chia đoạn. */
  choose?: ChooseState;
  /** Chosen in the start popup: Tự viết goes straight to writing; Viết có hướng dẫn goes ① → ② → ③. Older attempts may hold null (treated as guided). */
  mode: 'guided' | 'free' | null;
  essay: EssayState;
  review: Task1Review | null;
  /** Sửa bài: the paragraphs before the round, each comment's rewrite (key = comment index), the checks and the comments fixed. */
  fix?: { before: string[]; edits: Record<string, string>; checks: Record<string, { solved: boolean; reply: string; ask: string }>; solved: string[];
    /** The student typed straight into the report (features/task2/essay/write/round): the paragraphs (by number, from "1") as they stand now, and where each comment stands in them. */
    texts?: Texts; placed?: string[]; free?: boolean; final?: Texts; at?: Anchors; finalAt?: Anchors } | null;
  /** The scores before the last re-score, for the ↑ beside a criterion that went up. */
  prevScores?: Task1Review['scores'] | null;
}
