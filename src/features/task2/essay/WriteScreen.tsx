'use client';

import { GOAL_BANDS } from '@/features/goal/bands';
import { saveGoal, useGoal } from '@/features/goal/useGoal';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Prompt } from '@/content/prompts';
import { SignedOutError, type EssayState } from '../../attempts/store';
import { refreshAllowance, useLeft } from '../../pro/allowance';
import { LeftNote, LimitCard } from '../../pro/LimitCard';
import { aiErrorText } from '../../shared/ai/request';
import { CL } from '@/core/chain/constants';
import type { Chain, ReviewItem } from '@/core/chain/types';
import { ClLabel, PromptText, toolbarBtn } from '@/features/shared/chain/primitives';
import { CoachGrid, SidePanel } from '@/features/task2/chain-coach/CoachGrid';
import { TranslatorChat } from '@/features/task2/chain-coach/TranslatorChat';
import { primaryBtn } from '@/features/task2/chain-coach/ui';
import { CRITERION_STYLE, draftsKey, requestEssayRecap, requestEssayReview, requestLayers, requestLengthen, retryEssayPart, saveEssayReview, wordCount, type EssayReview, type EssaySection, type GradeGoal } from '@/features/task2/grading/scoring';
import { touches } from '@/features/task2/grading/threads';
import { applyLayerFixes, applyLengthen, LAYER_COUNT, personalExamples, tabOfLayer } from '@/features/task2/grading/layers';
import { usePro } from '@/lib/pro/plan';
import { getTrialModel, setTrialModel, TRIAL_MODELS } from '@/features/task2/grading/trial-model';
import { applyEdits, CUT } from './InlineFix';
import { GuidedHeader, GuidedWriter, useGuidedPlan } from './GuidedWriter';
import { MiniChain } from './MiniChain';
import { ScanText, wordCount as scanWords } from '@/components/ui/scan-text';
import { ThinkingLoader } from '@/components/ui/thinking-loader';
import { ProBeam } from '@/components/ui/pro-beam';
import { CommentBone, ReviewBone } from './write/bones';
import { Versions, type Version } from './write/Versions';
import { Compare } from './write/Compare';
import { Marked, type Note } from './write/Marked';
import { NoteCard } from './write/NoteCard';
import { Recap, recapNotes } from './write/Recap';
import { Remembered, RECAPS_CHANGED } from './write/Remembered';
import { ScoreCard } from './write/ScoreCard';
import { bodiesText, freeSectionsFor, sectionsFor, withBodies } from './write/sections';
import { SkeletonView } from './write/SkeletonView';
import { fixKey, useFixRound } from './write/useFixRound';
import { MAX_ROUNDS, MIN_ESSAY_WORDS, MIN_LAYER_WORDS } from '@/lib/ai/config';
import { track, trackOnce } from '@/lib/track';

export interface WriteProps {
  prompt: Prompt;
  chains: Chain[];
  setChains: (fn: (cs: Chain[]) => Chain[]) => void;
  essay: EssayState;
  setEssay: (fn: (e: EssayState) => EssayState) => void;
  toolbarLeft: ReactNode;
  /** ① Dựng mạch, for chains that aren't built yet. */
  chainsHref: string;
  /** Tự viết: no chains. The left panel holds the student's notes, then after grading the skeleton the AI read from the essay. */
  free?: boolean;
  /** Where the essay lands (from ① Chọn hướng bài), for the grading and the guided writer. */
  stance?: string;
}


/** A past grading, kept small: the essay it graded (its drafts key), the scores, the summary and each comment. */
/** What the Các phiên bản view needs of a comment, without the bulky parts (hints, examples). */
const compact = (it: ReviewItem): ReviewItem => ({
  key: it.key, where: it.where, text: it.text, sectionId: it.sectionId, quote: it.quote, word: it.word, label: it.label, kind: it.kind, fix: it.fix,
  ...(it.cut ? { cut: true } : {}), ...(it.add ? { add: true } : {}), ...(it.reasons ? { reasons: it.reasons } : {}),
});
const snapshot = (r: EssayReview) => ({
  at: Date.now(), key: r.key, scores: r.scores, target: r.target, summary: r.summary || '',
  comments: r.groups.flatMap((g) => g.items.map((it) => ({ crit: g.id, label: it.label || '', quote: it.quote || '', text: it.text, fix: it.fix || '', ...(it.cut ? { cut: true } : {}) }))),
  ...(r.sections ? { sections: r.sections, items: r.groups.flatMap((g) => g.items.map((item) => ({ crit: g.id, item: compact(item) }))) } : {}),
});

/** The advice of the last grading, for the call that drops new comments contradicting it (the essay already carries the older fixes). */
const pastAdvice = (last: EssayReview) => last.groups.flatMap((g) => g.items.map((it) => ({ crit: g.id, quote: (it.quote || '').slice(0, 400), text: it.text.replace(/\*\*/g, '').slice(0, 600), ...(it.fix ? { fix: it.fix.slice(0, 600) } : {}) }))).slice(-60);

const mmss = (s: number) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');

/**
 * ② Viết bài, in three panels: the prompt and the chains (the essay's skeleton) on the left, the essay in the middle,
 * and the translator or, after "Nộp bài", the band, scores and comments on the right. Comments point at the essay and the chain.
 */
/** On a phone the part inside is a dropdown, closed to start with; on a laptop it is just shown (see .ws-fold in globals.css). */
function PhoneFold({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="ws-fold" data-open={open || undefined}>
      <button type="button" className="cl-btn ws-fold-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>{label}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .3s' }}><path d="m6 9 6 6 6-6" /></svg>
      </button>
      <div className="ws-fold-body"><div className="ws-fold-in">{children}</div></div>
    </div>
  );
}

export function WriteScreen({ prompt, chains, setChains, essay, setEssay, toolbarLeft, chainsHref, free, stance = '' }: WriteProps) {
  const sections = free ? freeSectionsFor(essay.drafts) : sectionsFor(chains);
  const review = essay.review;
  const pro = usePro();
  const editing = !review || !!essay.fixing;
  // The guided writer needs the room: the translator starts closed there.
  // Tự viết keeps the room for the essay (prompt, notes and essay side by side): the translator opens on "Dịch".
  const [chat, setChat] = useState(!review && !free && !(essay.guided && !essay.guided.done));
  // On a phone the translator slides out before the review comes back: for a moment after closing it is still a (shut) drawer.
  const [closing, setClosing] = useState(false);
  const wasChat = useRef(chat);
  useEffect(() => {
    if (wasChat.current && !chat) { setClosing(true); const t = setTimeout(() => setClosing(false), 450); wasChat.current = chat; return () => clearTimeout(t); }
    wasChat.current = chat;
  }, [chat]);
  /** The body paragraph being written (its chain is highlighted on the left). */
  const [focus, setFocus] = useState<string | null>(null);
  const paraRefs = useRef<Record<string, HTMLElement | null>>({});
  const [sending, setSending] = useState(false);
  // Admin only: the model to try for the next grading, chosen above the grading button.
  const [isAdmin, setIsAdmin] = useState(false);
  const [trial, setTrial] = useState('');
  useEffect(() => {
    setTrial(getTrialModel());
    fetch('/api/admin/me', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((d) => setIsAdmin(!!d?.admin)).catch(() => {});
  }, []);
  // A first Nộp bài needs a grading left this month (a Viết lại doesn't count).
  const out = useLeft('essay') === 0 && !review;
  /** The session's Viết lại rounds are used up (accounts with a cap only): the button greys out. */
  const roundsOut = !!review?.capped && (review.rounds ?? 0) >= (review.maxRounds ?? MAX_ROUNDS);
  const roundsMsg = 'Bạn đã dùng hết ' + (review?.maxRounds ?? MAX_ROUNDS) + ' lần Viết lại của bài này rồi nha.';
  /** While grading: the review so far (scores first, then each criterion's comments as they land). Never saved. */
  const [live, setLive] = useState<EssayReview | null>(null);
  const [error, setError] = useState('');
  const [active, setActive] = useState<Note | null>(null);
  // The comment inside a merged card that is open (its explanation shown, its line thick in the essay); only counts while that card is the picked one.
  const [reason, setReason] = useState<{ note: Note; i: number } | null>(null);
  const reasonAt = reason && reason.note === active ? reason.i : null;
  const [retrying, setRetrying] = useState(false);
  const [recapping, setRecapping] = useState(false);
  const [pickGoal, setPickGoal] = useState(false);
  const [savingRecap, setSavingRecap] = useState(false);
  const [recapSaveFailed, setRecapSaveFailed] = useState(false);
  /** The criterion tab open in the feedback panel; the essay highlights only its comments. */
  const [tab, setTab] = useState(() => (review?.cascade ? (review.cascade.layer === 0 ? 'sum' : tabOfLayer(Math.min(review.cascade.layer, LAYER_COUNT))) : 'tr'));
  /** Lexical Resource and Grammar share one tab ('lg'). */
  const tabOf = (crit: string) => (crit === 'lr' || crit === 'gra' ? 'lg' : crit);
  /** What the feedback panel shows: the review, or while grading, what has arrived so far (null = all skeleton). */
  const panel = sending ? live : review;
  /** "Viết có hướng dẫn" is running: the middle panel writes one sentence at a time. */
  const guidedOn = !!essay.guided && !essay.guided.done && !review;
  const guided = useGuidedPlan(prompt, chains, essay, setEssay, undefined, stance);
  const gPlan = essay.guided?.plan || null;
  const gNow = guidedOn && gPlan ? gPlan[essay.guided!.at] : null;
  /** Handed over with "Tự viết phần còn lại": sentences are still left in the plan, so the student can go back to them. */
  const canResume = !review && !!essay.guided?.done && !!gPlan && essay.guided!.at < gPlan.length;
  // Timer: runs while the student is writing.
  const tick = useRef(setEssay);
  tick.current = setEssay;
  useEffect(() => {
    if (!editing) return;
    const t = setInterval(() => tick.current((e) => ({ ...e, seconds: (e.seconds || 0) + 1 })), 1000);
    return () => clearInterval(t);
  }, [editing]);

  /** The band the student chose at onboarding (8 until they choose): every grading aims at it. */
  const { target } = useGoal();
  const words = sections.reduce((n, s) => n + wordCount(essay.drafts[s.id]), 0);
  // Milestones of the writing: started typing, reached the 250-word minimum.
  useEffect(() => {
    if (words > 0) trackOnce('typing:' + prompt.id, 'essay_typing');
    if (words >= MIN_ESSAY_WORDS) trackOnce('min:' + prompt.id, 'essay_min_words');
  }, [words]); // eslint-disable-line react-hooks/exhaustive-deps
  const notes: Note[] = useMemo(() => {
    if (!panel) return [];
    let n = 0;
    return panel.groups.flatMap((g) => g.items.map((item) => ({ item, crit: g.id, n: ++n })));
  }, [panel]);
  const { tasks, taskOf, edits, solvedN, fixing, setEdit, checkTask, helpTask, openFix, setOpenFix, checkingFix, fixError, setFixError } = useFixRound({ notes, sending, essay, setEssay, review, prompt, chains });
  // The Sửa bài steps: the first comment fixed, and every comment fixed.
  useEffect(() => {
    const round = prompt.id + ':' + (review?.ticket || '');
    if (solvedN > 0) trackOnce('fix1:' + round, 'comment_fixed');
    if (notes.length > 0 && solvedN >= notes.length) trackOnce('fixall:' + round, 'all_comments_fixed');
  }, [solvedN, notes.length]); // eslint-disable-line react-hooks/exhaustive-deps
  /**
   * A comment that has just been fixed (Enter, check, done): move on to the next one that isn't, in reading order. It is only
   * selected, not opened: its sentence is highlighted and brought into view, and "Sửa" stays the student's to press.
   */
  const solvedKeys = essay.fix?.solved;
  const seen = useRef<string[] | null>(null);
  useEffect(() => {
    const now = solvedKeys || [];
    const before = seen.current;
    seen.current = now;
    if (!before || sending) return;
    const just = now.find((k) => !before.includes(k));
    if (!just) return;
    const at = tasks.findIndex((t) => t.item.key === just);
    const next = [...tasks.slice(at + 1), ...tasks.slice(0, Math.max(at, 0))].find((t) => !now.includes(t.item.key));
    const note = next && notes.find((n) => fixKey(n) === next.item.key);
    if (!note) return;
    setOpenFix(null); setActive(note); setTab(tabOf(note.crit));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [solvedKeys]);
  /** Every grading kept with the text it graded (the earlier ones, then this one), for the Các phiên bản view. */
  const [versionsOpen, setVersionsOpen] = useState(false);
  const versions: Version[] = useMemo(() => {
    const past = (essay.history || []).filter((h) => h.sections && h.items).map((h) => ({ target: h.target, scores: h.scores, sections: h.sections!, items: h.items! }));
    const now = review && review.source === 'ai' && review.sections ? [{ target: review.target, scores: review.scores, sections: review.sections, items: review.groups.flatMap((g) => g.items.map((item) => ({ crit: g.id, item }))) }] : [];
    return [...past, ...now].map((v, i) => ({ id: 'v' + i, name: 'Bản ' + (i + 1), target: v.target, scores: v.scores, sections: v.sections, notes: v.items.map((x, k) => ({ item: x.item, crit: x.crit, n: k + 1 })) }));
  }, [essay.history, review]);
  // Chấm theo 5 tầng keeps two versions only: the first handed in and the one now (the first grading's scores are the oldest history entry).
  const cascadeOn = !!review?.cascade?.original && !!review.sections;
  const cascadeNotes = useMemo(() => Object.values(review?.cascade?.notes || {}).flat(), [review?.cascade?.notes]);
  const firstScores = review?.cascade?.first ?? (essay.history || []).find((h) => h.scores)?.scores ?? null;
  const finalTexts = useMemo(() => Object.fromEntries((review?.sections || []).map((x) => [x.id, x.text])), [review?.sections]);
  const changedFromFirst = cascadeOn && review!.cascade!.original!.length > 0 && (review!.sections || []).some((x) => !review!.cascade!.original!.includes(x.text));
  /** Comments fixed in earlier rounds (kept per layer), so "Đã sửa" counts the whole fix and not just this round. */
  const fixedBefore = review?.cascade ? cascadeNotes.length : 0;
  const tabNotes = notes.filter((n) => touches(n.item, tab, n.crit));
  const stale = !!review && review.key !== draftsKey(essay.drafts);
  const setDraft = (id: string, v: string) => setEssay((e) => ({ ...e, drafts: { ...e.drafts, [id]: v } }));
  const move = (i: number, d: -1 | 1) => setChains((cs) => { const a = [...cs]; [a[i], a[i + d]] = [a[i + d], a[i]]; return a; });

  /** Grades the essay; true when a review came back (false: it failed, and the page says why). */
  const submit = async (override?: Record<string, string>, fixed?: GradeGoal['fixed'], aim: number = target): Promise<boolean> => {
    const drafts = override || essay.drafts;
    if (sending || !words) return false;
    const total = sections.reduce((n, s) => n + wordCount(drafts[s.id]), 0);
    const layeredNow = review?.source === 'ai' && !!review.cascade && review.cascade.layer >= 1 && review.cascade.layer <= LAYER_COUNT;
    if (total < (layeredNow ? MIN_LAYER_WORDS : MIN_ESSAY_WORDS)) { setError('Bài mới có ' + total + ' từ. Viết thêm cho đủ ' + (layeredNow ? MIN_LAYER_WORDS : MIN_ESSAY_WORDS) + ' từ mình mới chấm được nha.'); return false; }
    // Chấm theo 5 tầng: once the essay has its overall grading, every Viết lại goes on with the layer the student is on.
    if (review?.source === 'ai' && review.cascade && review.cascade.layer >= 1 && review.cascade.layer <= LAYER_COUNT && !stale0(review, aim)) return runLayers(drafts, fixed);
    setSending(true); setError(''); setActive(null); setLive(null); setChat(false); setTab('tr');
    try {
      // A Viết lại is graded again in full, toward the target, from the last scores; its early rounds are free.
      const last = review?.source === 'ai' ? review : null;
      track(last ? 'essay_rewrite' : 'essay_submit');
      const r = await requestEssayReview(prompt, sections, drafts, chains, stance, { target: aim, prevTicket: last?.ticket, prev: last?.scores, fixed: last ? fixed : undefined, history: last ? pastAdvice(last) : undefined, overall: !last || !!last.cascade }, setLive);
      if (!last) refreshAllowance();
      track('essay_graded', { band: r.scores?.band ?? 0, reached: !!r.target && (r.scores?.band ?? 0) >= r.target });
      setEssay((e) => ({ ...e, review: r, recap: null, fixing: false, fix: null, prevScores: e.review ? e.review.scores : null, target: aim, history: e.review?.source === 'ai' ? [...(e.history || []), snapshot(e.review)].slice(-8) : e.history }));
      setTab(r.cascade ? 'sum' : 'tr');
      setChat(false);
    } catch (e) {
      if (e instanceof SignedOutError) { location.href = '/login?next=' + encodeURIComponent(location.pathname); return false; }
      setError(aiErrorText(e));
      setLive(null);
      setSending(false);
      return false;
    }
    setLive(null);
    setSending(false);
    return true;
  };
  /** Chấm theo 5 tầng: works through the layers from the one the student is on (the first layer on "Sửa bài cùng mình"); true when it came back. */
  const runLayers = async (drafts0: Record<string, string>, fixed?: GradeGoal['fixed']): Promise<boolean> => {
    let drafts = drafts0;
    if (sending || !review || review.source !== 'ai') return false;
    const total = sections.reduce((n, x) => n + wordCount(drafts[x.id]), 0);
    if (total < MIN_LAYER_WORDS) { setError('Bài mới có ' + total + ' từ. Viết thêm cho đủ ' + MIN_LAYER_WORDS + ' từ mình mới chấm được nha.'); return false; }
    const was = review;
    const at = Math.min(Math.max(was.cascade?.layer || 1, 1), LAYER_COUNT);
    const tabNow = tabOfLayer(at);
    setSending(true); setError(''); setActive(null); setChat(false);
    // The score card stays on screen while the layer is read; the open tab shows the loader.
    setLive({ ...was, groups: was.groups.map((g) => ({ ...g, items: [] })), loading: tabNow === 'lg' ? ['lr', 'gra'] : [tabNow] });
    setTab(tabNow);
    try {
      track(was.cascade && was.cascade.layer >= 1 ? 'essay_rewrite' : 'cascade_start');
      let r = await requestLayers(prompt, sections as never, drafts, chains, stance, was, fixed);
      // Vocabulary and grammar (layer 5) are fixed by the system: each comment's fix goes into the essay, then the layer reads it again, until nothing is left (or nothing more can be put in).
      const settle = async (from: EssayReview): Promise<EssayReview> => {
        let cur = from;
        for (let pass = 0; pass < 6 && cur.cascade?.layer === LAYER_COUNT && cur.groups.some((g) => (g.id === 'lr' || g.id === 'gra') && g.items.length); pass++) {
          const put = applyLayerFixes(drafts, cur.groups);
          if (!put.fixed.length) break;
          drafts = put.drafts;
          const shown = cur;
          setEssay((e) => ({ ...e, drafts: put.drafts }));
          setLive({ ...shown, groups: shown.groups.map((g) => ({ ...g, items: [] })), loading: ['lr', 'gra'] });
          cur = await requestLayers(prompt, sections as never, drafts, chains, stance, shown, put.fixed, undefined, true);
        }
        return cur;
      };
      r = await settle(r);
      // Every layer is done but the essay is still under the minimum length: the AI adds a few sentences that develop what is already there, then vocabulary and grammar read it once more.
      const have = () => sections.reduce((n, x) => n + wordCount(drafts[x.id]), 0);
      if (r.cascade && r.cascade.layer > LAYER_COUNT && have() < MIN_ESSAY_WORDS) {
        try {
          const done = r;
          setLive({ ...done, groups: done.groups.map((g) => ({ ...g, items: [] })), loading: ['lr', 'gra'] });
          const adds = await requestLengthen(prompt.text, sections.map((x) => ({ id: x.id, label: x.label, text: drafts[x.id] || '' })), MIN_ESSAY_WORDS + 8 - have());
          const put = applyLengthen(drafts, adds);
          if (put.fixed.length) {
            drafts = put.drafts;
            setEssay((e) => ({ ...e, drafts: put.drafts }));
            r = await settle(await requestLayers(prompt, sections as never, drafts, chains, stance, { ...done, cascade: { ...done.cascade!, layer: LAYER_COUNT } }, put.fixed, undefined, true));
          }
        } catch (e) {
          if (e instanceof SignedOutError) throw e;
          /* the layers are done; the essay just stays as it is */
        }
      }
      setEssay((e) => ({ ...e, drafts, review: r, recap: null, fixing: false, fix: null, prevScores: e.review ? e.review.scores : null, history: e.review?.source === 'ai' && e.review.groups.some((g) => g.items.length) ? [...(e.history || []), snapshot(e.review)].slice(-8) : e.history }));
      const next = Math.min(r.cascade?.layer || 1, LAYER_COUNT);
      setTab(tabOfLayer(next));
    } catch (e) {
      if (e instanceof SignedOutError) { location.href = '/login?next=' + encodeURIComponent(location.pathname); return false; }
      setError(aiErrorText(e));
      setLive(null);
      setSending(false);
      return false;
    }
    setLive(null);
    setSending(false);
    return true;
  };
  /** The essay was changed after its grading and the ticket's essay no longer matches the target the student asked for (a new target is a new grading). */
  const stale0 = (r: EssayReview, aim: number) => !!r.target && r.target !== aim;
  /** "Đổi mục tiêu" on the congrats card: keeps the higher band as the student's goal and grades the same essay toward it. */
  const aimHigher = (band: number) => {
    if (sending || band <= (review?.target || target)) return;
    setPickGoal(false);
    saveGoal(band);
    submit(undefined, undefined, band);
  };
  /** "Tổng hợp những thứ cần nhớ" on the congrats card: one summary of the comments of every grading, kept with the essay. */
  const recap = async () => {
    const notes = recapNotes(essay.history, review);
    if (recapping || !notes.length) return;
    track('recap_click');
    setRecapping(true); setError('');
    try {
      const r = await requestEssayRecap(prompt.text, notes);
      setEssay((e) => ({ ...e, recap: r }));
    } catch (e) {
      if (e instanceof SignedOutError) { location.href = '/login?next=' + encodeURIComponent(location.pathname); return; }
      setError(aiErrorText(e));
    }
    setRecapping(false);
  };
  // Chấm theo 5 tầng: once every layer is done the takeaways are written at once (no button), one try per essay.
  const autoRecap = useRef('');
  useEffect(() => {
    const done = !!review?.cascade && review.cascade.layer > LAYER_COUNT;
    if (!done || sending || essay.recap || recapping || autoRecap.current === prompt.id + ':' + review!.key) return;
    if (!recapNotes(essay.history, review).length) return;
    autoRecap.current = prompt.id + ':' + review!.key;
    recap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [review, sending, essay.recap]);
  /** "Lưu vào hồ sơ" under the summary: kept in the profile (one per essay, so saving again only refreshes it). */
  const saveRecap = async () => {
    const r = essay.recap;
    if (!r || savingRecap || r.saved) return;
    setSavingRecap(true); setRecapSaveFailed(false);
    const res = await fetch('/api/me/recaps', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: prompt.id + ':' + (essay.history?.[0]?.at ?? r.at), promptId: prompt.id, prompt: prompt.text, things: r.things }) }).catch(() => null);
    if (res?.ok) { setEssay((e) => (e.recap ? { ...e, recap: { ...e.recap, saved: true } } : e)); window.dispatchEvent(new Event(RECAPS_CHANGED)); }
    else setRecapSaveFailed(true);
    setSavingRecap(false);
  };
  const retry = async () => {
    if (!review || !review.failed || retrying) return;
    setRetrying(true); setError('');
    let groups = review.groups, failed = [...review.failed];
    // TR and CC come back together from "flow"; a review made before it retries them one by one.
    const parts = review.target ? [...new Set(review.failed.map((id) => (id === 'tr' || id === 'cc' ? 'flow' : id)))] : review.failed;
    for (const part of parts) {
      try {
        const got = await retryEssayPart(review, prompt, sections, essay.drafts, chains, stance, part);
        groups = groups.map((g) => (got[g.id] ? { ...g, items: got[g.id] } : g));
        failed = failed.filter((x) => !got[x]);
      } catch (e) { setError(aiErrorText(e)); /* stays failed */ }
    }
    const done: EssayReview = { ...review, groups, failed: failed.length ? failed : undefined };
    setEssay((e) => ({ ...e, review: e.review ? { ...e.review, groups, failed: done.failed } : e.review }));
    // Complete now: kept, so the same essay sent again gets this review.
    if (!done.failed) saveEssayReview(prompt, sections, essay.drafts, chains, stance, done);
    setRetrying(false);
  };

  /**
   * "Sửa" on a comment: opens the fix inside that card. The first one starts the round: the drafts are kept as they
   * were. Each comment brings its own fix, meaning and questions from the grading.
   */
  const openFixFor = (n: Note) => {
    const key = fixKey(n);
    setOpenFix(key); setActive(n); setTab(tabOf(n.crit)); setFixError(''); setError('');
    if (essay.fix || !review) return;
    setEssay((e) => ({ ...e, fix: { view: 'fix', step: 0, solved: [], before: { ...e.drafts }, checks: {}, edits: {} } }));
  };
  /** "Sửa bài" without idea/flow comments to fix: plain editing. */
  const startFix = () => { setActive(null); setError(''); setEssay((e) => ({ ...e, fixing: true })); };

  /**
   * "Viết lại" after the fix round (offered once every comment is fixed): every rewrite goes in place of its struck words (cut sentences are taken out), and
   * the essay is graded again in full toward the target, so there are fresh comments until it gets there.
   */
  const resubmitFix = async () => {
    const fix = essay.fix;
    if (sending || !fix || solvedN < tasks.length) return;
    const before = { drafts: essay.drafts, fix };
    let drafts: Record<string, string> = Object.fromEntries(Object.entries(essay.drafts).map(([id, t]) => [id, fix.final?.[id] ?? applyEdits(t, tasks.filter((x) => x.item.sectionId === id), fix.edits || {})]));
    // Tự viết: the student may have added or removed paragraphs in the single Thân bài box.
    if (free && fix.final && Object.keys(fix.final).some((k) => /^body\d+$/.test(k))) drafts = { ...Object.fromEntries(Object.entries(drafts).filter(([k]) => !/^body\d+$/.test(k))), ...Object.fromEntries(Object.entries(fix.final).filter(([k]) => /^body\d+$/.test(k))) };
    setOpenFix(null);
    setEssay((e) => ({ ...e, drafts, fix: null }));
    // If the grading fails (AI busy), the fix round comes back as it was, so "Viết lại" can be pressed again.
    if (!(await submit(drafts, fixedPlaces(fix)))) setEssay((e) => ({ ...e, drafts: before.drafts, fix: before.fix }));
  };
  /** The places the student rewrote in this round (their words before and after), which the grading is told about. */
  const fixedPlaces = (fix: NonNullable<typeof essay.fix>): GradeGoal['fixed'] => {
    const layer = review?.cascade?.layer || 1;
    return tasks.filter((t) => fix.solved.includes(t.item.key) && (t.crit === 'tr' || t.crit === 'cc'))
      .map((t) => {
        const raw = (fix.edits?.[t.item.key] || '').trim(), cut = raw === CUT || (!!t.item.cut && (!raw || review?.source !== 'ai'));
        const after = cut ? '' : raw.slice(0, 300), before = t.item.add ? '' : (t.item.quote || t.item.word || '').slice(0, 300);
        // What passed, for the rest of the grading: the problem, the rewrite, and why "Kiểm tra" passed it (the AI must not reopen it or contradict itself).
        const settled = { layer, label: (t.title || '').slice(0, 80), problem: t.item.text.replace(/\*\*/g, '').replace(/\n*GHI NHỚ:[\s\S]*$/, '').slice(0, 300), reply: (fix.checks?.[t.item.key]?.reply || '').slice(0, 200) };
        return { before, after, settled };
      })
      .filter((x) => x.before || x.after);
  };

  const hitFor = (c: Chain) => (gNow ? (gNow.section === c.id && gNow.step >= 0 ? { at: gNow.step, bg: '#EEF3FC' } : null)
    : active && active.item.chainId === c.id ? { at: active.item.at ?? null, bg: CRITERION_STYLE[active.crit].soft } : null);
  const scores = panel?.scores;

  // While grading (or re-grading) the essay is read as one text, section after section (ScanText).
  const readCounts = sections.map((x) => scanWords(essay.drafts[x.id] || ''));
  const readTotal = readCounts.reduce((t, n) => t + n, 0);
  const readAt = (id: string) => { const k = sections.findIndex((x) => x.id === id); return readCounts.slice(0, k).reduce((t, n) => t + n, 0); };

  /** Every comment is fixed: the essay opens for free editing (the cut sentences are already gone from it), and "Viết lại" can be pressed with or without further edits. */
  const finalOpen = !!review && !editing && !sending && tasks.length > 0 && solvedN === tasks.length && !!essay.fix;
  const finalText = (id: string) => essay.fix?.final?.[id] ?? applyEdits(essay.drafts[id] || '', tasks.filter((x) => x.item.sectionId === id), edits);
  const setFinal = (id: string, v: string) => setEssay((e) => (e.fix ? { ...e, fix: { ...e.fix, final: { ...(e.fix.final || {}), [id]: v } } } : e));
  /** The word count in the header follows what the student sees: during the fix round the text is the drafts with the rewrites in place and the cut sentences gone (or their free edits), not the saved drafts. */
  const shownWords = (() => {
    const fix = essay.fix;
    if (!fix) return words;
    const isBody = (k: string) => /^body\d+$/.test(k);
    const freeBodies = free && fix.final && Object.keys(fix.final).some(isBody);
    const keep = sections.filter((x) => !(freeBodies && isBody(x.id)));
    const bodies = freeBodies ? Object.entries(fix.final!).filter(([k]) => isBody(k)).reduce((n, [, t]) => n + wordCount(t), 0) : 0;
    return keep.reduce((n, x) => n + wordCount(finalText(x.id)), 0) + bodies;
  })();

  const paragraph = (s: EssaySection) => {
    const text = finalOpen ? finalText(s.id) : essay.drafts[s.id] || '';
    const wc = wordCount(text);
    const range = s.guide.match(/\d+/g)!.map(Number);
    // This tab's comments, plus any comment being fixed (from any tab) so its strike-through stays in place.
    const own = notes.filter((n) => n.item.sectionId === s.id && (touches(n.item, tab, n.crit) || !!fixing[fixKey(n)]));
    return (
      <div ref={(el) => { paraRefs.current[s.id] = el; }} style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8, scrollMarginTop: 12 }}>
        <span style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{ fontFamily: CL.sans, fontSize: 14, fontWeight: 600, color: CL.ink }}>{s.label}</span>
          <span style={{ fontFamily: CL.sans, fontSize: 11, color: CL.ink4 }}>{s.guide}</span>
          <span style={{ marginLeft: 'auto', fontFamily: CL.sans, fontSize: 11, fontWeight: 600, color: wc >= range[0] && wc <= range[1] ? CL.green : CL.ink4 }}>{wc} từ</span>
        </span>
        <div style={{ borderRadius: 12, border: '1px solid ' + CL.ink2, background: '#fff', padding: '14px 18px' }}>
          {sending && text.trim() ? (
            <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: CL.serif, fontSize: 15, lineHeight: 1.75, color: CL.ink8 }}><ScanText text={text} offset={readAt(s.id)} total={readTotal} /></p>
          ) : finalOpen ? (
            <textarea className="co-ta" value={text} onChange={(e) => setFinal(s.id, e.target.value)} rows={3} aria-label={s.label}
              style={{ display: 'block', width: '100%', minHeight: 72, resize: 'none', border: 'none', outline: 'none', background: 'transparent', padding: 0, fontFamily: CL.serif, fontSize: 15, lineHeight: 1.75, color: CL.ink8 }} />
          ) : editing ? (
            <textarea className="co-ta" value={text} readOnly={sending} onChange={(e) => setDraft(s.id, e.target.value)} onFocus={() => setFocus(s.id)} rows={3} placeholder={s.placeholder} aria-label={s.label}
              style={{ display: 'block', width: '100%', minHeight: 72, resize: 'none', border: 'none', outline: 'none', background: 'transparent', padding: 0, fontFamily: CL.serif, fontSize: 15, lineHeight: 1.75, color: CL.ink8 }} />
          ) : (
            <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: CL.serif, fontSize: 15, lineHeight: 1.75, color: CL.ink8 }}>{!text ? <span style={{ color: CL.ink4 }}>(trống)</span>
              : <Marked text={text} notes={own} active={active} reasonAt={reasonAt} onPick={(n) => setActive(active === n ? null : n)} fixing={fixing} keyOf={fixKey} onFix={openFixFor} />}</p>
          )}
        </div>
      </div>
    );
  };
  /** The comments that sit on a paragraph (this tab's, plus any being fixed so its strike-through stays). */
  const ownNotes = (id: string) => notes.filter((n) => n.item.sectionId === id && (touches(n.item, tab, n.crit) || !!fixing[fixKey(n)]));
  const bodySections = sections.filter((x) => /^body\d+$/.test(x.id));
  /** Tự viết, every phase: all the bodies in ONE box, a new line starting a new paragraph (each is graded as its own Thân bài). */
  const bodyBox = () => {
    const final = finalOpen && essay.fix?.final && Object.keys(essay.fix.final).some((k) => /^body\d+$/.test(k)) ? essay.fix.final : null;
    const text = finalOpen ? (final ? bodiesText(final) : bodySections.map((x) => finalText(x.id)).join('\n')) : bodiesText(essay.drafts);
    const wc = wordCount(text);
    const ta = (value: string, onChange: (v: string) => void, readOnly = false) => (
      <textarea ref={(el) => { if (el) paraRefs.current.body1 = el.parentElement as HTMLDivElement; }} className="co-ta" value={value} readOnly={readOnly} onChange={(e) => onChange(e.target.value)} onFocus={() => setFocus('body1')} rows={8} aria-label="Thân bài"
        placeholder="Mỗi thân bài một đoạn, xuống dòng để sang đoạn mới. Câu chủ đề, rồi giải thích từng bước cho tới kết quả."
        style={{ display: 'block', width: '100%', minHeight: 200, resize: 'none', border: 'none', outline: 'none', background: 'transparent', padding: 0, fontFamily: CL.serif, fontSize: 15, lineHeight: 1.75, color: CL.ink8 }} />
    );
    const readP = { margin: 0, whiteSpace: 'pre-wrap' as const, fontFamily: CL.serif, fontSize: 15, lineHeight: 1.75, color: CL.ink8 };
    return (
      <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8, scrollMarginTop: 12 }}>
        <span style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{ fontFamily: CL.sans, fontSize: 14, fontWeight: 600, color: CL.ink }}>Thân bài</span>
          <span style={{ fontFamily: CL.sans, fontSize: 11, color: CL.ink4 }}>85–100 từ mỗi đoạn</span>
          <span style={{ marginLeft: 'auto', fontFamily: CL.sans, fontSize: 11, fontWeight: 600, color: CL.ink4 }}>{wc} từ</span>
        </span>
        <div style={{ borderRadius: 12, border: '1px solid ' + CL.ink2, background: '#fff', padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {sending && text.trim() ? bodySections.map((x) => (
            <p key={x.id} style={readP}><ScanText text={essay.drafts[x.id] || ''} offset={readAt(x.id)} total={readTotal} /></p>
          ))
          : finalOpen ? ta(text, (v) => setEssay((e) => (e.fix ? { ...e, fix: { ...e.fix, final: { ...Object.fromEntries(Object.entries(e.fix.final || {}).filter(([k]) => !/^body\d+$/.test(k))), ...Object.fromEntries(v.split('\n').map((t, i) => ['body' + (i + 1), t])) } } } : e)))
          : editing ? ta(text, (v) => setEssay((x) => ({ ...x, drafts: withBodies(x.drafts, v) })), sending)
          : bodySections.map((x) => (
            <p key={x.id} ref={(el) => { paraRefs.current[x.id] = el as unknown as HTMLDivElement | null; }} style={{ ...readP, scrollMarginTop: 12 }}>
              {!essay.drafts[x.id] ? <span style={{ color: CL.ink4 }}>(trống)</span>
                : <Marked text={essay.drafts[x.id]} notes={ownNotes(x.id)} active={active} reasonAt={reasonAt} onPick={(n) => setActive(active === n ? null : n)} fixing={fixing} keyOf={fixKey} onFix={openFixFor} />}
            </p>
          ))}
        </div>
      </div>
    );
  };
  /** Clicking a chain on the left brings its paragraph into view and puts the cursor in it. */
  const openPara = (id: string) => {
    setFocus(id);
    const el = paraRefs.current[id];
    el?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    el?.querySelector('textarea')?.focus({ preventScroll: true });
  };

  const shell = { height: '100%', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: 1560, margin: '0 auto', padding: '24px 32px 24px' } as const;

  return (
    <div className="ws-shell" style={shell}>
      <div className="ws-bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, minHeight: 42, paddingBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px 18px' }}>
          {toolbarLeft}
          <span style={{ width: 1, height: 18, background: CL.ink2 }} />
          <span style={{ fontFamily: CL.sans, fontSize: 12.5, color: CL.ink5 }}>Thời gian <b style={{ color: CL.ink, fontSize: 15, marginLeft: 4, fontVariantNumeric: 'tabular-nums' }}>{mmss(essay.seconds || 0)}</b></span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          {error && <span role="alert" style={{ fontFamily: CL.sans, fontSize: 12, color: CL.redText, marginRight: 4 }}>{error}</span>}
          {editing && !review && !sending && <LeftNote kind="essay" />}
          {!sending && (cascadeOn ? changedFromFirst : versions.length >= 2) && <button type="button" className="cl-btn" onClick={() => setVersionsOpen(true)} style={toolbarBtn(false)}>{cascadeOn ? 'So sánh 2 bản' : 'Các phiên bản'}{!cascadeOn && <span style={{ marginLeft: 6, color: CL.yellowText, fontWeight: 600 }}>{versions.length}</span>}</button>}
          <button type="button" className="cl-btn" onClick={() => setChat(!chat)} aria-pressed={chat} style={toolbarBtn(chat)}>Dịch</button>
          {isAdmin && (
            <select aria-label="Model chấm bài" value={trial} disabled={sending} onChange={(e) => { setTrial(e.target.value); setTrialModel(e.target.value); }}
              style={{ height: 32, padding: '0 8px', borderRadius: 10, border: '1px solid ' + (trial ? '#2F62C4' : 'rgba(0,0,0,.12)'), background: '#fff', fontFamily: CL.sans, fontSize: 13, fontWeight: 500, color: trial ? '#2F62C4' : CL.ink }}>
              {TRIAL_MODELS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          )}
          {editing
            ? <ProBeam><button type="button" className="cl-btn cl-primary" onClick={() => (roundsOut ? setError(roundsMsg) : submit())} disabled={sending || !words || guidedOn || out} aria-disabled={roundsOut || undefined} title={roundsOut ? roundsMsg : undefined} style={{ ...primaryBtn, opacity: sending || !words || guidedOn || out || roundsOut ? 0.4 : 1 }}>{sending ? 'Đang chấm…' : review ? 'Viết lại' : 'Nộp bài'}</button></ProBeam>
            : sending ? <ProBeam><button type="button" className="cl-btn cl-primary" disabled style={{ ...primaryBtn, opacity: 0.45 }}>Đang chấm…</button></ProBeam>
            : tasks.length ? <>
              <span style={{ fontFamily: CL.sans, fontSize: 12.5, color: CL.ink5, marginRight: 4 }}>Đã sửa <b style={{ color: CL.ink }}>{fixedBefore + solvedN}</b> / {fixedBefore + tasks.length}</span>
              <ProBeam><button type="button" className="cl-btn cl-primary" onClick={() => (roundsOut ? setError(roundsMsg) : resubmitFix())} disabled={sending || solvedN < tasks.length} aria-disabled={roundsOut || undefined} title={roundsOut ? roundsMsg : undefined} style={{ ...primaryBtn, opacity: sending || solvedN < tasks.length || roundsOut ? 0.45 : 1 }}>{sending ? 'Đang chấm…' : 'Viết lại'}</button></ProBeam>
            </>
            : <ProBeam><button type="button" className="cl-btn cl-primary" onClick={startFix} style={primaryBtn}>Sửa bài</button></ProBeam>}
        </div>
      </div>

      {editing && !review && !sending && <LimitCard kind="essay" style={{ marginBottom: 12 }} />}
      <CoachGrid
        wide
        drawer={chat || closing}
        open={chat || (!closing && (!!review || sending))}
        main={
        <main className="co-col co-write3" style={{ minWidth: 0 }}>
          <aside aria-label={free ? 'Đề bài và ghi chú' : 'Dàn bài'} style={{ minHeight: 0, display: 'flex', flexDirection: 'column', borderRadius: 12, border: '1px solid ' + CL.border, background: '#fff', overflow: 'hidden' }}>
            <PromptText text={prompt.text} reqs={prompt.reqs} style={{ padding: '18px 20px 16px', borderBottom: '1px solid ' + CL.ink1 }} />
            <Remembered before={!review} />
            {free ? (panel?.skeleton ? (
              <PhoneFold label="Khung bài của bạn">
                <div className="cl-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '14px 16px 18px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <SkeletonView skeleton={panel.skeleton} sections={sections} onOpen={openPara} />
                </div>
              </PhoneFold>
            ) : (
              <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: '14px 16px 16px', gap: 8 }}>
                <label htmlFor="essay-notes" style={{ fontFamily: CL.sans, fontSize: 12, fontWeight: 500, color: CL.ink5 }}>Ghi chú</label>
                <textarea id="essay-notes" className="cl-scroll" value={essay.notes || ''} onChange={(e) => { const v = e.target.value; setEssay((x) => ({ ...x, notes: v })); }}
                  placeholder="Ghi gì cũng được: ý, dàn bài, tiếng Việt…"
                  style={{ flex: 1, minHeight: 0, resize: 'none', borderRadius: 10, border: '1px solid ' + CL.ink1, background: CL.panel, outline: 'none', padding: '12px 14px', fontFamily: CL.sans, fontSize: 14, lineHeight: 1.65, color: CL.ink8 }} />
              </div>
            )) : <div className="cl-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '14px 16px 18px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <ClLabel>Dàn bài · {chains.length} thân bài</ClLabel>
              <div style={{ borderRadius: 10, border: '1px dashed ' + CL.ink2, padding: '9px 12px', fontFamily: CL.sans, fontSize: 12, color: CL.ink4 }}>Mở bài · không cần mạch ý</div>
              {chains.map((c, i) => (
                <MiniChain key={c.id} prompt={prompt} chain={c} num={i + 1} first={i === 0} last={i === chains.length - 1} onMove={(d) => move(i, d)} hit={hitFor(c)}
                  focused={gNow ? gNow.section === c.id : focus === c.id} onOpen={() => openPara(c.id)} chainsHref={chainsHref} />
              ))}
              <div style={{ borderRadius: 10, border: '1px dashed ' + CL.ink2, padding: '9px 12px', fontFamily: CL.sans, fontSize: 12, color: CL.ink4 }}>Kết bài · không cần mạch ý</div>
            </div>}
          </aside>
          <section style={{ minHeight: 0, display: 'flex', flexDirection: 'column', borderRadius: 12, border: '1px solid ' + CL.border, background: '#fff', overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, minHeight: 56, padding: '0 24px', borderBottom: '1px solid ' + CL.ink1, background: CL.panel }}>
              <ClLabel color={CL.ink}>Bài viết</ClLabel>
              {guidedOn ? <GuidedHeader essay={essay} setEssay={setEssay} total={gPlan?.length || 0} /> : <>
              <span style={{ fontFamily: CL.sans, fontSize: 12, color: CL.ink5 }}>{editing ? '' : 'Bấm chỗ tô màu để xem nhận xét.'}{stale && editing ? 'Bạn đã sửa bài, nộp lại để chấm bản mới.' : ''}</span>
              {canResume && <button type="button" className="cl-btn" onClick={() => setEssay((e) => (e.guided ? { ...e, guided: { ...e.guided, done: false } } : e))}
                style={{ marginLeft: 'auto', whiteSpace: 'nowrap', border: 'none', background: '#EEF3FC', borderRadius: 6, padding: '4px 10px', cursor: 'pointer', fontFamily: CL.sans, fontSize: 12.5, fontWeight: 500, color: '#2F62C4' }}>Quay lại viết có hướng dẫn</button>}
              <span style={{ marginLeft: canResume ? 0 : 'auto', fontFamily: CL.sans, fontSize: 12, color: CL.ink5 }}>Số từ: <b style={{ color: shownWords >= 250 ? CL.green : CL.ink }}>{shownWords}</b> / 250</span>
              </>}
            </div>
            {guidedOn
              ? <GuidedWriter sections={sections} essay={essay} setEssay={setEssay} plan={gPlan} error={guided.error} loading={guided.loading} retry={guided.retry} />
              : <div className="cl-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '20px 26px 28px', display: 'flex', flexDirection: 'column', gap: 22 }}>
              {free
                ? <><div>{paragraph(sections[0])}</div><div>{bodyBox()}</div><div>{paragraph(sections[sections.length - 1])}</div></>
                : sections.map((s) => <div key={s.id}>{paragraph(s)}</div>)}
            </div>}
          </section>
        </main>
        }
        side={
          <>
            <SidePanel on={(!!review || sending) && !chat} grow={3}>
              <div className="cl-scroll" style={{ height: '100%', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14, padding: '2px 2px 4px' }}>
          {sending && !scores && <ReviewBone />}
          {panel && scores && <ScoreCard panel={panel} scores={scores} prevScores={essay.prevScores} tab={tab} onTab={(id) => { setTab(id); setActive(null); }} retry={retry} retrying={retrying} pro={pro} onCascade={() => runLayers(essay.drafts)} busy={sending} personal={personalExamples(essay.drafts)} />}
          {panel?.partial && !sending && (
            <div style={{ borderRadius: 12, background: CL.mintSoft, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 12, fontFamily: CL.sans, fontSize: 13, lineHeight: 1.5, color: CL.ink7 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/illustrations/person-in-a-star-costume-running-happily-success-outstanding-employee-reward.svg" alt="" style={{ width: 52, height: 52, flexShrink: 0, objectFit: 'contain' }} />
                <span><b style={{ fontWeight: 600, color: CL.greenText }}>Chúc mừng, bạn đã đạt mục tiêu band {panel.target}!</b> Gom lại những thứ cần nhớ từ các lần chấm để mang sang bài sau nhé.</span>
              </div>
              {!essay.recap && recapNotes(essay.history, review).length > 0 && (
                <ProBeam><button type="button" className="cl-btn cl-primary" disabled={recapping} onClick={recap} style={{ ...primaryBtn, width: '100%' }}>{recapping ? 'Đang tổng hợp…' : 'Tổng hợp những thứ cần nhớ'}</button></ProBeam>
              )}
              {GOAL_BANDS.some((x) => x > (panel.target || 0)) && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <button type="button" className="cl-btn" aria-expanded={pickGoal} onClick={() => setPickGoal(!pickGoal)} style={{ padding: 0, fontSize: 12.5, textDecoration: 'underline', color: CL.ink6 }}>Đổi mục tiêu</button>
                </div>
              )}
              <div className="co-fold" data-open={pickGoal ? '' : undefined}>
                <div inert={!pickGoal} aria-hidden={!pickGoal} style={{ minHeight: 0, overflow: 'hidden' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <span>Chấm lại với mục tiêu:</span>
                    {GOAL_BANDS.filter((x) => x > (panel.target || 0)).map((x) => <button key={x} type="button" className="cl-btn" onClick={() => aimHigher(x)} style={{ padding: '6px 14px', borderRadius: 8, background: '#fff', border: '1px solid #DCE7F7', color: CL.yellowText, fontWeight: 700, fontSize: 13 }}>Band {x}</button>)}
                  </div>
                </div>
              </div>
            </div>
          )}
          {panel?.cascade && panel.cascade.layer > LAYER_COUNT && !sending && (
            <div style={{ borderRadius: 12, background: CL.mintSoft, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 12, fontFamily: CL.sans, fontSize: 13, lineHeight: 1.5, color: CL.ink7 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/illustrations/person-in-a-star-costume-running-happily-success-outstanding-employee-reward.svg" alt="" style={{ width: 52, height: 52, flexShrink: 0, objectFit: 'contain' }} />
                <span><b style={{ fontWeight: 600, color: CL.greenText }}>Chúc mừng, bài của bạn đã đạt band {panel.target}!</b> Những thứ cần nhớ cho bài sau nằm ngay bên dưới nhé.</span>
              </div>
              {!essay.recap && recapping && <span style={{ alignSelf: 'flex-start' }}><ThinkingLoader size="sm" phases={['Đang gom lại những thứ cần nhớ']} timer /></span>}
              {!essay.recap && !recapping && recapNotes(essay.history, review).length > 0 && autoRecap.current && (
                <button type="button" className="cl-btn" onClick={recap} style={{ alignSelf: 'flex-start', padding: 0, fontSize: 12.5, textDecoration: 'underline', color: CL.ink6 }}>Tổng hợp lại những thứ cần nhớ</button>
              )}
            </div>
          )}
          {essay.recap && !sending && <Recap data={essay.recap} saving={savingRecap} failed={recapSaveFailed} onSave={saveRecap} />}
          {panel && !panel.partial && tab !== 'sum' && ((tab === 'lg' ? panel.loading?.some((x) => x === 'lr' || x === 'gra') : panel.loading?.includes(tab))
            ? <><span style={{ alignSelf: 'flex-start' }}><ThinkingLoader size="sm" phases={['Đang đọc lại bài', 'Đang chọn chỗ cần sửa', 'Đang viết nhận xét']} timer /></span><CommentBone /><CommentBone /></>
            : (tabNotes.length || !panel.cascade) && <ClLabel>{tabNotes.length ? tabNotes.length + ' nhận xét' : 'Không có nhận xét'}</ClLabel>)}
          <div className="ws-notes">
          <button type="button" className="cl-btn ws-sheet-x" onClick={() => setActive(null)} aria-label="Đóng nhận xét"><span aria-hidden="true" />Xong</button>
          {panel && !panel.partial && tabNotes.map((note) => {
            const on = active === note, t = taskOf(note), key = t?.item.key || '';
            return (
              <NoteCard key={note.item.key + note.crit} note={note} on={on} onPick={() => setActive(on ? null : note)} reasonAt={on ? reasonAt : null}
                onReason={(i) => { if (!on) { setActive(note); setReason({ note, i }); } else setReason(reasonAt === i ? null : { note, i }); }} task={t}
                open={!!t && openFix === key && !editing} solved={!!t && !!essay.fix?.solved.includes(key)} editing={editing} sending={sending} stale={stale}
                edit={edits[key] || ''} setEdit={(v) => setEdit(key, v)} verdict={essay.fix?.checks?.[key]} checking={checkingFix === key} fixError={fixError}
                onCheck={() => t && checkTask(t)} onHelp={t ? () => helpTask(t) : undefined} onOpenFix={() => openFixFor(note)} onCloseFix={() => { setOpenFix(null); setFixError(''); }} />
            );
          })}
          </div>
              </div>
            </SidePanel>
            <SidePanel on={chat} grow={2}>
              <TranslatorChat onClose={() => setChat(false)} />
            </SidePanel>
          </>
        }
      />
      {versionsOpen && cascadeOn && changedFromFirst && <Compare original={review!.cascade!.original!} sections={review!.sections!} finalTexts={finalTexts} notes={cascadeNotes} first={firstScores} last={review!.scores} onClose={() => setVersionsOpen(false)} />}
      {versionsOpen && !cascadeOn && versions.length >= 2 && <Versions versions={versions} onClose={() => setVersionsOpen(false)} />}
    </div>
  );
}
