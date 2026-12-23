/** The shape of a student's saved work on one Task 2 prompt (stored as JSON; see features/attempts/store for the client). */
import type { Anchors } from '@/core/essay/anchors';
import type { Chain, ReviewItem } from '@/core/chain/types';
import type { CheckResult } from '@/core/chain/check';
import type { BetterEssay, EssayReview, CheckOut } from '@/core/essay/types';
import type { GuidedSentence } from '@/lib/ai/guided-essay';

export type WritingMode = 'free' | 'guided';

export interface EssayState {
  /** Ids of body paragraphs, in order. Each body paragraph is one chain: its id is the chain's id. */
  bodies: string[];
  /** Section id (intro, body…, conclusion) → text. */
  drafts: Record<string, string>;
  /** Time spent on the Writing Desk. */
  seconds: number;
  review: EssayReview | null;
  /** "Sửa bài": scores hidden, the student fixes each commented error, then submits again. */
  fixing?: boolean;
  /** Keys of the comments the student ticked "Đã sửa" in "Sửa bài". Their own to-do list; nothing is detected. */
  ticked?: string[];
  /**
   * The fix round after a review ("Sửa bài"): each comment that quotes the essay is fixed inside its card on the assessment
   * screen. `before` is the drafts when the round started; `edits` holds the rewrite typed for each comment key, shown after its
   * struck words and put in place of them at "Nộp lại"; `solved` holds the keys that passed "Kiểm tra" and `checks` the latest
   * verdict per key. (`view` and `step` are left from the old one-task-at-a-time screen.)
   */
  fix?: { /** The student opened the whole essay for typing before every comment was fixed. */ free?: boolean; view: 'fix' | 'diff' | 'paused'; step: number; solved: string[]; before: Record<string, string>; checks?: Record<string, CheckOut>; edits?: Record<string, string>; /** Comments whose new words already stand in the drafts (the student typed in the whole essay, then went back to the comments): never put in again. */ placed?: string[]; /** Where each comment's words stand in the drafts, and in `final`, once the student has typed in the whole essay (core/essay/anchors). */ at?: Anchors; finalAt?: Anchors; /** Once every comment is fixed the essay opens for free editing: each section's text as the student edits it. */ final?: Record<string, string> } | null;
  /**
   * "Viết có hướng dẫn": the sample essay from the chains, sentence by sentence (null while it is being made).
   * `at` is the sentence being written; each finished sentence is appended to its section's draft. `done` hands
   * the essay back to plain editing ("Tự viết phần còn lại", or after the last sentence).
   */
  guided?: { plan: GuidedSentence[] | null; at: number; level: 'frame' | 'detail'; done?: boolean; /** Gợi ý chữ cái đầu: every sentence opens on its first letters (Chi tiết) instead of the khung. */ letters?: boolean } | null;
  /** How the student chose to write after building the chains ("Tự viết" or "Viết có hướng dẫn"); opens ② Viết bài. */
  mode?: 'free' | 'guided';
  /** Tự viết: the student's own notes beside the essay (anything: ideas, an outline, Vietnamese). */
  notes?: string;
  /** What "Sửa bài cùng mình" keeps besides its comments. */
  better?: BetterEssay | null;
  /** Scores of the review before the latest one, to show how much a resubmission moved them. */
  prevScores?: EssayReview['scores'] | null;
  /** The band the student aims for (7–9, chosen on the score card); every grading's comments and fixes are written toward it. */
  target?: number;
  /** Earlier gradings of this essay, oldest first (up to 8): the essay they graded (its drafts key), the scores and the comments. */
  /** "Tổng hợp những thứ cần nhớ": the summary of every grading's comments, asked for once the essay reached its target band. */
  recap?: { at: number; saved?: boolean; things: { crit: 'tr' | 'cc' | 'lr' | 'gra'; title: string; note: string; bad: string; good: string }[] } | null;
  history?: { at: number; key: string; scores: EssayReview['scores']; target?: number; summary: string; comments: { crit: string; label: string; quote: string; text: string; fix: string; cut?: boolean }[]; sections?: { id: string; label: string; text: string }[]; items?: { crit: string; item: ReviewItem }[] }[];
}

export interface Attempt {
  id: string;
  promptId: string;
  /** Tự viết (no chains: straight to the essay) or Viết có hướng dẫn (chains first, then guided writing). */
  mode: WritingMode;
  createdAt: number;
  updatedAt: number;
  /** One chain per body paragraph, in essay order (see features/task2/essay/model). */
  chains: Chain[];
  /** Where the essay lands, from ① Chọn hướng bài (empty otherwise); read by the essay review and the guided writer. */
  stance: string;
  /**
   * Viết có hướng dẫn · ① Chọn hướng bài (prompts with a verdict question): the direction picked, and the key of the
   * direction the chains were last built for (a changed direction rebuilds them); `more`: what an added mạch ý does.
   */
  direction?: { route: 'left' | 'right' | 'balanced'; way: 'other' | 'own' | 'depends' | 'combine'; built?: string; more?: string } | null;
  /** Latest "Kiểm tra mạch" per chain id. */
  checks?: Record<string, CheckResult>;
  essay: EssayState;
}

export interface AttemptStore {
  get(id: string): Promise<Attempt | null>;
  save(attempt: Attempt): Promise<void>;
  /** Most recent first. */
  listForPrompt(promptId: string): Promise<Attempt[]>;
  /** All of the student's attempts, most recent first. */
  list(): Promise<Attempt[]>;
}
