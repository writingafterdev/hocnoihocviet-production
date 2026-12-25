'use client';

import { GOAL_BANDS } from '@/features/goal/bands';
import { saveGoal, useGoal } from '@/features/goal/useGoal';
import { useEffect, useMemo, useRef, useState, type ReactNode, Fragment } from 'react';
import type { Prompt } from '@/content/prompts';
import { SignedOutError, type EssayState } from '../../attempts/store';
import { refreshAllowance, useLeft } from '../../pro/allowance';
import { LeftNote, LimitCard } from '../../pro/LimitCard';
import { aiErrorText, AiRequestError } from '../../shared/ai/request';
import { CL } from '@/core/chain/constants';
import type { Chain, ReviewItem } from '@/core/chain/types';
import { ClLabel, PromptText, toolbarBtn } from '@/features/shared/chain/primitives';
import { isPhone } from '@/lib/phone';
import { CoachGrid, SidePanel, useSheet } from '@/features/task2/chain-coach/CoachGrid';
import { TranslatorChat } from '@/features/task2/chain-coach/TranslatorChat';
import { primaryBtn } from '@/features/task2/chain-coach/ui';
import { plainWords } from '@/core/essay/plain-words';
import { bandText, CRITERION_STYLE, closeLayers, draftsKey, reopenLayers, requestEssayRecap, requestEssayReview, requestLayers, requestLengthen, requestRescore, retryEssayPart, saveEssayReview, wordCount, type EssayReview, type EssaySection, type GradeGoal } from '@/features/task2/grading/scoring';
import { NOTE_ROUNDS, requestBetter, requestSample, requestWords, shortCrits } from '@/features/task2/grading/better';
import { touches } from '@/features/task2/grading/threads';
import { applyLayerFixes, applyLengthen, LAYER_COUNT, LAYERS, notesOnOwnText, personalExamples, tabOfLayer } from '@/features/task2/grading/layers';
import { usePro } from '@/lib/pro/plan';
import { CUT } from './InlineFix';
import { GuidedHeader, GuidedWriter, useGuidedPlan } from './GuidedWriter';
import { MiniChain } from './MiniChain';
import { ScanText, wordCount as scanWords } from '@/components/ui/scan-text';
import { ThinkingLoader } from '@/components/ui/thinking-loader';
import { ProBeam } from '@/components/ui/pro-beam';
import { CommentBone, ReviewBone, WaitNote } from './write/bones';
import { Versions, type Version } from './write/Versions';
import { Compare } from './write/Compare';
import { ChangeCard, ChangedText } from './write/Changes';
import { PathBox, pathsOf } from './write/PathBox';
import { changesOf } from '@/core/essay/changes';
import { doneStyle, Marked, type Note } from './write/Marked';
import { caretOf, LitArea, type CaretAt, type Lit } from './write/LitArea';
import { findAnchors, takeBack } from './write/typed';
import { litsOf, marksOf } from './write/round';
import { addedKey, moveAnchors, type Texts } from '@/core/essay/anchors';
import { NoteCard } from './write/NoteCard';
import { Recap, recapNotes } from './write/Recap';
import { Remembered, RECAPS_CHANGED } from './write/Remembered';
import { ScoreCard } from './write/ScoreCard';
import { bodiesText, bodyIds, freeSectionsFor, sectionsFor, withBodies } from './write/sections';
import { SkeletonView } from './write/SkeletonView';
import { PhoneFold } from './PhoneFold';
import { fixKey, useFixRound } from './write/useFixRound';
import { MAX_ROUNDS, MIN_ESSAY_WORDS } from '@/lib/ai/config';
import { track, trackOnce } from '@/lib/track';
import { Guide } from '@/features/guide/store';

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
  comments: r.groups.flatMap((g) => g.items.filter((it) => !it.hidden && !it.copy).map((it) => ({ crit: g.id, label: it.label || '', quote: it.quote || '', text: it.text, fix: it.fix || '', ...(it.cut ? { cut: true } : {}) }))),
  ...(r.sections ? { sections: r.sections, items: r.groups.flatMap((g) => g.items.filter((it) => !it.hidden && !it.copy).map((item) => ({ crit: g.id, item: compact(item) }))) } : {}),
});

/** The advice of the last grading, for the call that drops new comments contradicting it (the essay already carries the older fixes). */
const pastAdvice = (last: EssayReview) => last.groups.flatMap((g) => g.items.map((it) => ({ crit: g.id, quote: (it.quote || '').slice(0, 400), text: it.text.replace(/\*\*/g, '').slice(0, 600), ...(it.fix ? { fix: it.fix.slice(0, 600) } : {}) }))).slice(-60);

const mmss = (s: number) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');

/**
 * ② Viết bài, in three panels: the prompt and the chains (the essay's skeleton) on the left, the essay in the middle,
 * and the translator or, after "Nộp bài", the band, scores and comments on the right. Comments point at the essay and the chain.
 */
export function WriteScreen({ prompt, chains, setChains, essay, setEssay, toolbarLeft, chainsHref, free, stance = '' }: WriteProps) {
  const sectionsOf = (drafts: Record<string, string>) => (free ? freeSectionsFor(drafts) : sectionsFor(chains));
  const sections = sectionsOf(essay.drafts);
  // Comments saved before the hard words were swapped (core/essay/plain-words) are swapped as they are read.
  const review = useMemo(() => (essay.review ? JSON.parse(plainWords(JSON.stringify(essay.review))) as EssayReview : essay.review), [essay.review]);
  const pro = usePro();
  // The essay can always be typed in. Only while comments are being fixed in place is it shown with their marks, and a click on any other words opens it for typing (openFree).
  const editing = !review || !!essay.fixing || !review.groups.some((g) => g.items.length);
  // The guided writer needs the room: the translator starts closed there.
  // Tự viết keeps the room for the essay (prompt, notes and essay side by side): the translator opens on "Dịch".
  const [chat, setChat] = useState(() => !isPhone() && !review && !free && !(essay.guided && !essay.guided.done));
  // On a phone the translator slides out before the review comes back: for a moment after closing it is still a (shut) drawer.
  const closing = useSheet(chat);
  /** The body paragraph being written (its chain is highlighted on the left). */
  const [focus, setFocus] = useState<string | null>(null);
  const paraRefs = useRef<Record<string, HTMLElement | null>>({});
  const [sending, setSending] = useState(false);
  /** "Sửa bài cùng mình": the comments are being written. */
  const [making, setMaking] = useState(false);
  /** The polished sentences (words and grammar) are being written. */
  const [polishing, setPolishing] = useState(false);
  // A first Nộp bài needs a grading left this month (a Viết lại doesn't count).
  const out = useLeft('essay') === 0 && !review;
  /** The session's Viết lại rounds are used up (accounts with a cap only): the button greys out. */
  const roundsOut = !!review?.capped && (review.rounds ?? 0) >= (review.maxRounds ?? MAX_ROUNDS);
  const roundsMsg = 'Bạn đã dùng hết ' + (review?.maxRounds ?? MAX_ROUNDS) + ' lần chấm lại của bài này rồi nha.';
  /** While grading: the review so far (scores first, then each criterion's comments as they land). Never saved. */
  const [live, setLive] = useState<EssayReview | null>(null);
  const [error, setError] = useState('');
  const [picked, setActive] = useState<Note | null>(null);
  // The comment inside a merged card that is open (its explanation shown, its line thick in the essay); only counts while that card is the picked one.
  const [reason, setReason] = useState<{ note: Note; i: number } | null>(null);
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
    if (review && !essay.fixing) return;
    const t = setInterval(() => tick.current((e) => ({ ...e, seconds: (e.seconds || 0) + 1 })), 1000);
    return () => clearInterval(t);
  }, [!!review, essay.fixing]); // eslint-disable-line react-hooks/exhaustive-deps

  /** The band the student chose at onboarding (8 until they choose): every grading aims at it. */
  const { target } = useGoal();
  const words = sections.reduce((n, s) => n + wordCount(essay.drafts[s.id]), 0);
  // Milestones of the writing: started typing, reached the 250-word minimum.
  useEffect(() => {
    if (words > 0) trackOnce('typing:' + prompt.id, 'essay_typing');
    if (words >= MIN_ESSAY_WORDS) trackOnce('min:' + prompt.id, 'essay_min_words');
  }, [words]); // eslint-disable-line react-hooks/exhaustive-deps
  const graded: Note[] = useMemo(() => {
    if (!panel) return [];
    let n = 0;
    const all = panel.groups.flatMap((g) => g.items.map((item) => ({ item, crit: g.id, n: ++n })));
    return all.some((x) => x.item.hidden || x.item.copy) ? all.sort((a, b) => (a.item.at || 0) - (b.item.at || 0)) : all;
  }, [panel]);
  /** "Sửa bài cùng mình" (comments from the hidden band 8 version): one list in the order of the essay, under the overall tab; the other tabs narrow it to one criterion. */
  const whole = graded.some((n) => n.item.hidden || n.item.copy);
  /** Its second step: ideas and flow are fixed, and the comments are sentences the student writes again with better words and grammar before the essay is graded. */
  const wording = graded.some((n) => n.item.copy);
  /** Where each comment stands in the drafts: once the student has typed in the whole essay, its words may read differently or be in another paragraph than when it was graded. */
  const anchors = useMemo(() => findAnchors(graded.map((n) => ({ key: fixKey(n), item: n.item })), essay.drafts, essay.fix?.edits || {}, (k) => !!essay.fix?.placed?.includes(k), essay.fix?.at), [graded, essay.drafts, essay.fix]);
  const notes: Note[] = useMemo(() => (!whole || !essay.fix ? graded : graded.map((n) => {
    const a = anchors[fixKey(n)];
    return !a || (a.quote === n.item.quote && a.id === n.item.sectionId) || essay.fix?.placed?.includes(fixKey(n)) ? n : { ...n, orig: n.item.quote, item: { ...n.item, quote: a.quote, sectionId: a.id } };
  })), [graded, anchors, whole, essay.fix]);
  /** The picked comment as it is now, and the one opened inside its card. */
  const active = picked && (notes.find((n) => fixKey(n) === fixKey(picked)) || picked);
  const reasonAt = reason && active && fixKey(reason.note) === fixKey(active) ? reason.i : null;
  const pickNote = (n: Note) => setActive(active && fixKey(active) === fixKey(n) ? null : n);
  const inTab = (n: Note) => (whole && tab === 'sum') || touches(n.item, tab, n.crit);
  const { tasks, toPlace, typed, doneFix, taskOf, edits, solvedN, fixing, setEdit, checkTask, helpTask, openFix, setOpenFix, checkingFix, fixError, setFixError } = useFixRound({ notes, anchors, free, sending, essay, setEssay, review, prompt, chains });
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
    const next = [...tasks.slice(at + 1), ...tasks.slice(0, Math.max(at, 0))].find((t) => !doneFix(t));
    const note = next && notes.find((n) => fixKey(n) === next.item.key);
    if (!note) return;
    setOpenFix(null); setActive(note); if (!whole || tab !== 'sum') setTab(tabOf(note.crit));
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
  const fixedBefore = review?.cascade && !whole ? cascadeNotes.length : 0;
  const tabNotes = notes.filter(inTab);
  const stale = !!review && review.key !== draftsKey(essay.drafts);
  /** Graded, and not a word (nor the target) changed since: "Viết lại" has nothing new to grade. */
  const unchanged = !!review && !stale && !(review.target && review.target !== target);
  /** What was changed for the open tab, shown in the essay itself (old words struck, new ones after them) until the student clicks other words to type. */
  const [typing, setTyping] = useState(false);
  const [change, setChange] = useState<string | null>(null);
  useEffect(() => { setTyping(false); setChange(null); }, [tab, review?.key]);
  const changes = useMemo(() => (review?.cascade?.notes && editing && !essay.fix && tab !== 'sum' ? changesOf(essay.drafts, review.cascade.notes, LAYERS.filter((l) => l.tab === tab).map((l) => l.n)) : []), [review, editing, essay.fix, essay.drafts, tab]);
  const showChanges = !sending && !typing && changes.some((c) => c.at);
  const pickChange = (key: string) => setChange(change === key ? null : key);
  /** The words the student clicked to start typing there: the text box opens with the caret at that very place. */
  const caret = useRef<CaretAt | null>(null);
  const caretFrom = (e: { clientX: number; clientY: number }) => {
    caret.current = caretOf(e);
    // Only for the text box this very click opens.
    setTimeout(() => { caret.current = null; }, 500);
  };
  const typeOnPlain = (e: { target: EventTarget; clientX: number; clientY: number }) => { if (showChanges && !(e.target as HTMLElement).closest('[role="button"]')) { caretFrom(e); setTyping(true); setChange(null); } };
  const changed = (id: string) => <ChangedText section={id} text={essay.drafts[id] || ''} changes={changes} active={change} onPick={pickChange} />;
  const setDraft = (id: string, v: string) => setEssay((e) => ({ ...e, drafts: { ...e.drafts, [id]: v } }));
  const move = (i: number, d: -1 | 1) => setChains((cs) => { const a = [...cs]; [a[i], a[i + d]] = [a[i + d], a[i]]; return a; });

  const tooShort = (n: number) => 'Bài mới có ' + n + ' từ. Đề yêu cầu ít nhất ' + MIN_ESSAY_WORDS + ' từ, bạn viết thêm cho đủ rồi mình chấm nha.';
  /** The AI didn't answer after every try: say that nothing is lost. */
  const gradeErrorText = (e: unknown) => (e instanceof AiRequestError && ['upstream', 'bad_output', 'timeout'].includes(e.code) ? 'AI chấm bài đang bận, mình thử lại mấy lần rồi mà chưa được. Bài của bạn vẫn còn nguyên và lượt này không bị tính, bạn bấm lại sau ít phút nha.' : aiErrorText(e));
  /** Grades the essay; true when a review came back (false: it failed, and the page says why). */
  const submit = async (override?: Record<string, string>, fixed?: GradeGoal['fixed'], aim: number = target, /** The review to go on from, when it isn't the one on screen as it is. */ from?: EssayReview, /** The polish before it already holds the screen. */ going = false): Promise<boolean> => {
    const drafts = override || essay.drafts, was = from || review;
    if ((sending && !going) || !words) return false;
    // The paragraphs of the text being sent, not of the last render: a paragraph added in the last edit must be graded too.
    const sections = sectionsOf(drafts);
    const total = sections.reduce((n, s) => n + wordCount(drafts[s.id]), 0);
    if (total < MIN_ESSAY_WORDS) { setError(tooShort(total)); setSending(false); setLive(null); return false; }
    // Chấm theo 5 tầng: once the essay has its overall grading, every Viết lại goes on with the layer the student is on.
    if (was?.source === 'ai' && was.cascade && was.cascade.layer >= 1 && was.cascade.layer <= LAYER_COUNT && !stale0(was, aim)) return runLayers(drafts, fixed);
    setSending(true); setError(''); setActive(null); setLive(null); setChat(false); setTab('tr');
    try {
      // A Viết lại is graded again in full, toward the target, from the last scores; its early rounds are free.
      const last = was?.source === 'ai' ? was : null;
      track(last ? 'essay_rewrite' : 'essay_submit');
      const r = await requestEssayReview(prompt, sections, drafts, chains, stance, { target: aim, prevTicket: last?.ticket, prev: last?.scores, fixed: last ? fixed : undefined, history: last ? pastAdvice(last) : undefined, overall: !last || !!last.cascade, last: last?.cascade ? last : undefined }, setLive);
      if (!last) refreshAllowance();
      track('essay_graded', { band: r.scores?.band ?? 0, reached: !!r.target && (r.scores?.band ?? 0) >= r.target });
      setEssay((e) => ({ ...e, drafts, review: r, recap: null, fixing: false, fix: null, prevScores: e.review ? e.review.scores : null, target: aim, history: e.review?.source === 'ai' ? [...(e.history || []), snapshot(e.review)].slice(-8) : e.history }));
      setTab(r.cascade ? 'sum' : 'tr');
      setChat(false);
    } catch (e) {
      if (e instanceof SignedOutError) { location.href = '/login?next=' + encodeURIComponent(location.pathname); return false; }
      setError(gradeErrorText(e));
      setLive(null);
      setSending(false);
      return false;
    }
    setLive(null);
    setSending(false);
    return true;
  };
  /** Chấm theo 5 tầng: works through the layers from the one the student is on (the first layer on "Sửa bài cùng mình"); true when it came back. */
  /** `goOn`: every layer is done but a band is still below the target; it starts again from the first layer that can raise one. */
  const runLayers = async (drafts0: Record<string, string>, fixed?: GradeGoal['fixed'], goOn = false): Promise<boolean> => {
    let drafts = drafts0;
    if (sending || !review || review.source !== 'ai') return false;
    const sections = sectionsOf(drafts0);
    const total = sections.reduce((n, x) => n + wordCount(drafts[x.id]), 0);
    if (total < MIN_ESSAY_WORDS) { setError(tooShort(total)); return false; }
    const was = goOn ? reopenLayers(review) : review;
    if (!was) return false;
    const at = Math.min(Math.max(was.cascade?.layer || 1, 1), LAYER_COUNT);
    const tabNow = tabOfLayer(at);
    setSending(true); setError(''); setActive(null); setChat(false);
    // The score card stays on screen while the layer is read; the open tab shows the loader.
    setLive({ ...was, groups: was.groups.map((g) => ({ ...g, items: [] })), loading: tabNow === 'lg' ? ['lr', 'gra'] : [tabNow] });
    setTab(tabNow);
    try {
      track(was.cascade && was.cascade.layer >= 1 ? 'essay_rewrite' : 'cascade_start');
      let r = await requestLayers(prompt, sections as never, drafts, chains, stance, was, fixed, undefined, false, goOn);
      // Vocabulary and grammar (layer 5) are fixed by the system: each comment's fix goes into the essay, then the layer reads it again, twice at most; what the last reading found goes in too and the layer is done.
      const settle = async (from: EssayReview): Promise<EssayReview> => {
        let cur = from;
        for (let pass = 0; pass <= 2 && cur.cascade?.layer === LAYER_COUNT && cur.groups.some((g) => (g.id === 'lr' || g.id === 'gra') && g.items.length); pass++) {
          const put = applyLayerFixes(drafts, cur.groups);
          drafts = put.drafts;
          if (!put.fixed.length || pass === 2) { cur = closeLayers(cur, sections as never, drafts, put.fixed); break; }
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
      // The system changed the text after the last scoring: the band shown is the one of the essay as it stands. If it can't be scored now, the card offers it.
      if (r.cascade && r.cascade.layer > LAYER_COUNT && !r.cascade.real && have() >= MIN_ESSAY_WORDS) {
        setLive({ ...r, groups: r.groups.map((g) => ({ ...g, items: [] })), loading: ['lr', 'gra'] });
        try { r = await requestRescore(prompt, sections as never, drafts, chains, stance, r); } catch (e) { if (e instanceof SignedOutError) throw e; }
      }
      if (r.cascade?.notes?.[LAYER_COUNT]) r = { ...r, cascade: { ...r.cascade, notes: { ...r.cascade.notes, [LAYER_COUNT]: notesOnOwnText(was.cascade?.notes?.[LAYER_COUNT] || [], r.cascade.notes[LAYER_COUNT], drafts0) } } };
      if (goOn && r.cascade && r.cascade.layer > LAYER_COUNT && draftsKey(drafts) === was.key) r = { ...r, cascade: { ...r.cascade, stuck: true } };
      setEssay((e) => ({ ...e, drafts, review: r, recap: null, fixing: false, fix: null, prevScores: e.review ? e.review.scores : null, history: e.review?.source === 'ai' && e.review.groups.some((g) => g.items.length) ? [...(e.history || []), snapshot(e.review)].slice(-8) : e.history }));
      const next = Math.min(r.cascade?.layer || 1, LAYER_COUNT);
      setTab(tabOfLayer(next));
    } catch (e) {
      if (e instanceof SignedOutError) { location.href = '/login?next=' + encodeURIComponent(location.pathname); return false; }
      setError(gradeErrorText(e));
      setLive(null);
      setSending(false);
      return false;
    }
    setLive(null);
    setSending(false);
    return true;
  };
  /** "Chấm lại bản cuối", and "Chấm lại bây giờ" between two layers: the essay gets the band of its text as it is; the comments and the fixes under way stay. */
  const rescoreFinal = async () => {
    if (sending || !review?.cascade) return;
    if (words < MIN_ESSAY_WORDS) { setError(tooShort(words)); return; }
    setSending(true); setError(''); setLive({ ...review });
    try {
      const r = await requestRescore(prompt, sections as never, essay.drafts, chains, stance, review);
      const over = !!r.cascade && r.cascade.layer > LAYER_COUNT;
      setEssay((e) => ({ ...e, review: r, prevScores: review.scores, ...(over ? { fix: null } : {}) }));
      if (over) setTab('sum');
    } catch (e) {
      if (e instanceof SignedOutError) { location.href = '/login?next=' + encodeURIComponent(location.pathname); return; }
      setError(gradeErrorText(e));
    }
    setLive(null);
    setSending(false);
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
    setOpenFix(key); setActive(n); if (!whole || tab !== 'sum') setTab(tabOf(n.crit)); setFixError(''); setError('');
    if (whole && essay.fix?.free) { backToNotes(); return; }
    if (essay.fix || !review) return;
    setEssay((e) => ({ ...e, fix: { view: 'fix', step: 0, solved: [], before: { ...e.drafts }, checks: {}, edits: {} } }));
  };
  /** "Sửa bài" without idea/flow comments to fix: plain editing. */
  const startFix = () => { setActive(null); setError(''); setEssay((e) => ({ ...e, fixing: true })); };

  /** The essay as the student sees it (useFixRound). */
  const typedDrafts = (): Record<string, string> => typed.texts;
  /** Typing in the whole essay: every comment's place moves along with the words. */
  const typeIn = (next: Texts) => setEssay((e) => (e.fix ? { ...e, fix: { ...e.fix, final: next, finalAt: moveAnchors(typed.at, typed.texts, next) } } : e));
  /** From typing in the whole essay back to the comments: what was typed is kept, and a fix that hasn't passed yet goes back into its own box. */
  const backToNotes = () => {
    const fix = essay.fix;
    if (!fix) return;
    const back = takeBack(typed.texts, toPlace.filter((t) => !fix.solved.includes(t.item.key)), fix.edits || {}, typed.at);
    setEssay((e) => (e.fix ? { ...e, drafts: back.texts, fix: { ...e.fix, edits: back.edits, free: false, final: undefined, finalAt: undefined, at: back.at, placed: [...e.fix.solved] } } : e));
  };
  /** A click on words no comment marks: the whole essay opens for typing, with what was already fixed kept. */
  const openFree = () => {
    setOpenFix(null); setActive(null);
    setEssay((e) => ({ ...e, fix: { ...(e.fix || { view: 'fix' as const, step: 0, solved: [], before: { ...e.drafts }, checks: {}, edits: {} }), free: true } }));
  };
  /** "Viết lại" never waits for the last comment: one fixed, or anything typed, is enough. */
  const canResend = !checkingFix && (wording || !!essay.fix) && (wording || solvedN > 0 || !!essay.fix.free || Object.values(edits).some((x) => x.trim()) || Object.entries(essay.drafts).some(([k, t]) => t !== essay.fix?.before[k]));
  /** After the student's own fixes on ideas and flow: the sentences to polish come as comments, and the essay is graded after those. With nothing to polish, or without an answer (AI busy), it is graded right away. */
  const askWords = async (drafts: Record<string, string>, from: EssayReview): Promise<boolean> => {
    const secs = sectionsOf(drafts), total = secs.reduce((n, x) => n + wordCount(drafts[x.id]), 0);
    if (total < MIN_ESSAY_WORDS) { setError(tooShort(total)); return false; }
    setSending(true); setPolishing(true); setError(''); setActive(null); setChat(false); setTab('sum'); setLive({ ...from, groups: from.groups.map((g) => ({ ...g, items: [] })) });
    let groups: EssayReview['groups'] = [];
    try {
      groups = await requestWords(prompt, secs, drafts, chains, stance, from, essay.better?.sample);
    } catch (e) {
      if (e instanceof SignedOutError) { location.href = '/login?next=' + encodeURIComponent(location.pathname); return false; }
    }
    setPolishing(false);
    if (!groups.some((g) => g.items.length)) return submit(drafts, undefined, undefined, from, true);
    setEssay((e) => ({ ...e, drafts, fix: null, fixing: false, better: { key: '', ...e.better, top: [] }, review: { ...from, groups } }));
    setLive(null); setSending(false);
    return true;
  };
  /** The band 8 version of this text, asked for once: it is started as soon as the scores are in, so it is usually there when the button is pressed. */
  const sampleJob = useRef<{ key: string; job: Promise<string> } | null>(null);
  const sampleFor = (drafts: Record<string, string>, from: EssayReview): Promise<string> => {
    const key = draftsKey(drafts);
    if (sampleJob.current?.key === key) return sampleJob.current.job;
    const job = requestSample(prompt, sectionsOf(drafts), drafts, chains, stance, from);
    sampleJob.current = { key, job };
    job.then((sample) => setEssay((e) => ({ ...e, better: { key: '', top: [], ...e.better, sample } })), () => { sampleJob.current = null; });
    return job;
  };
  const wantsSample = pro && !sending && !!review && review.source === 'ai' && !essay.better?.sample && !essay.fix && review.key === draftsKey(essay.drafts) && shortCrits(review.scores).some((c) => c === 'tr' || c === 'cc');
  // Only right after a grading here: opening an old essay from the history writes nothing.
  const gradedHere = useRef(false);
  useEffect(() => { if (sending) gradedHere.current = true; }, [sending]);
  useEffect(() => { if (wantsSample && gradedHere.current && review) sampleFor(essay.drafts, review).catch(() => {}); }, [wantsSample]); // eslint-disable-line react-hooks/exhaustive-deps
  /** "Sửa bài cùng mình": one call writes a band 8 version of this essay out of sight and comments on every place where the ideas or the flow fall short of it. The comments are fixed in place, in any order. */
  const askNotes = async () => {
    if (sending || !review || review.source !== 'ai') return;
    // Ideas and flow are there already: only words and grammar are left, and the system does those.
    if (!shortCrits(review.scores).some((c) => c === 'tr' || c === 'cc')) {
      // This counts as a round too, so the button can't be pressed forever.
      if (await askWords(typedDrafts(), review)) setEssay((e) => ({ ...e, better: { key: '', top: [], ...e.better, rounds: (e.better?.rounds || 0) + 1 } }));
      return;
    }
    const drafts = typedDrafts(), secs = sectionsOf(drafts);
    const total = secs.reduce((n, s) => n + wordCount(drafts[s.id]), 0);
    if (total < MIN_ESSAY_WORDS) { setError(tooShort(total)); return; }
    const clear = { ...review, groups: review.groups.map((g) => ({ ...g, items: [] })), ...(review.cascade ? { cascade: { ...review.cascade, layer: 0, done: [], news: [] } } : {}) };
    setSending(true); setMaking(true); setError(''); setActive(null); setOpenFix(null); setChat(false); setTab('sum'); setLive(clear);
    try {
      const sample = essay.better?.sample || (await sampleFor(drafts, review));
      const got = await requestBetter(prompt, secs, drafts, chains, stance, review, sample, !!essay.better?.rounds);
      const better = { key: got.key, top: got.top, sample, rounds: (essay.better?.rounds || 0) + 1 };
      // Every idea of the band 8 version is in the essay already: only words and grammar are left.
      if (!got.groups.some((g) => g.items.length)) { setLive(null); setMaking(false); setEssay((e) => ({ ...e, better })); await askWords(drafts, review); return; }
      setEssay((e) => ({ ...e, drafts, fix: null, fixing: false, better, review: { ...clear, groups: got.groups } }));
    } catch (e) {
      if (e instanceof SignedOutError) { location.href = '/login?next=' + encodeURIComponent(location.pathname); return; }
      setError(gradeErrorText(e)); setTab(review.cascade && review.cascade.layer > 0 ? tabOfLayer(Math.min(review.cascade.layer, LAYER_COUNT)) : 'sum');
    }
    setLive(null); setMaking(false); setSending(false);
  };
  /**
   * "Viết lại" after the fix round (offered once a comment is fixed): every rewrite goes in place of its struck words (cut sentences are taken out), and
   * the essay is graded again in full toward the target, so there are fresh comments until it gets there.
   */
  const resubmitFix = async () => {
    // Nothing typed yet is fine in the words step: the essay can be graded with the student's own sentences.
    const fix = essay.fix || (wording ? { view: 'fix' as const, step: 0, solved: [], before: { ...essay.drafts }, checks: {}, edits: {} } : null);
    if (sending || !fix || !canResend) return;
    const before = { drafts: essay.drafts, fix: essay.fix };
    const drafts = typedDrafts();
    setOpenFix(null);
    if (whole && review) {
      // The grader reads the new text fresh. What was fixed is kept with the essay, for "So sánh 2 bản" and the takeaways.
      const kept: Record<number, { label: string; text: string; before?: string; after?: string; why?: string }[]> = { ...(review.cascade?.notes || {}) };
      for (const t of tasks) {
        const raw = (fix.edits?.[t.item.key] || '').trim();
        if (!(wording ? doneFix(t) : fix.solved.includes(t.item.key))) continue;
        const at = t.crit === 'tr' ? 1 : t.crit === 'cc' ? 4 : LAYER_COUNT;
        // The words as they stand now: the student may have touched the fix again while typing.
        const now = typed.at[t.item.add ? addedKey(t.item.key) : t.item.key];
        kept[at] = [...(kept[at] || []), { label: t.title, text: t.item.text, before: t.item.add ? '' : graded.find((n) => fixKey(n) === t.item.key)?.item.quote, after: raw === CUT || now === null ? '' : now?.quote || raw, why: fix.checks?.[t.item.key]?.reply }];
      }
      const from: EssayReview = { ...review, groups: review.groups.map((g) => ({ ...g, items: [] })), ...(review.cascade ? { cascade: { ...review.cascade, notes: kept } } : {}) };
      // The new text is saved before the grading starts, so leaving in the middle loses nothing.
      setEssay((e) => ({ ...e, drafts, fix: { ...fix, free: false, final: undefined, finalAt: undefined, at: typed.at, placed: tasks.map((t) => t.item.key).filter((k) => fix.solved.includes(k) || (fix.edits?.[k] || '').trim()) } }));
      if (!(await (wording ? submit(drafts, undefined, undefined, from) : askWords(drafts, from)))) setEssay((e) => ({ ...e, drafts: before.drafts, fix: before.fix }));
      return;
    }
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
  const finalOpen = !!review && !editing && !sending && !!essay.fix && (!!essay.fix.free || (tasks.length > 0 && solvedN === tasks.length));
  /** The word count in the header follows what the student sees: during the fix round the text is the drafts with the rewrites in place and the cut sentences gone (or their free edits), not the saved drafts. */
  const shownWords = essay.fix ? sectionsOf(typed.texts).reduce((n, x) => n + wordCount(typed.texts[x.id]), 0) : words;
  /** The marks of a text box: the comments (a fixed one in green, a sentence to add as a bar at its place), or after a grading the places that were changed. `ids` = the paragraphs in the box, joined by new lines. */
  const litOf = (ids: string[], texts: Texts): Lit[] => {
    const start = (id: string) => ids.slice(0, ids.indexOf(id)).reduce((n, x) => n + (texts[x] || '').length + 1, 0);
    if (!finalOpen) return changes.flatMap((c) => (c.at && ids.includes(c.at.section) ? [{ key: c.key, from: start(c.at.section) + c.at.from, to: start(c.at.section) + c.at.to, style: doneStyle(change === c.key) }] : []));
    return litsOf(ids, { texts, at: typed.at }, notes, { keyOf: fixKey, fixed: (key) => { const t = tasks.find((x) => x.item.key === key); return !!t && (doneFix(t) || !!(edits[key] || '').trim()); }, shown: inTab, on: active && fixKey(active) });
  };
  const litPick = (key: string | null) => (finalOpen ? setActive(notes.find((n) => fixKey(n) === key) || null) : setChange(key));
  const litOn = finalOpen ? (active ? fixKey(active) : null) : change;

  const freeOnPlain = (e: { target: EventTarget; clientX: number; clientY: number }) => { if (review && !editing && !sending && !finalOpen && !(e.target as HTMLElement).closest('mark, [role="button"]')) { caretFrom(e); openFree(); } };
  /** The comments that sit on a paragraph: this tab's, any being fixed so its strike-through stays, and the fixes already standing in it, in green. */
  const ownNotes = (id: string) => marksOf(id, notes, anchors, { keyOf: fixKey, placed: (key) => !!essay.fix?.placed?.includes(key), fixing: (key) => !!fixing[key], done: (key) => { const t = tasks.find((x) => x.item.key === key); return !!t && doneFix(t); }, shown: inTab });
  const paragraph = (s: EssaySection) => {
    const text = (finalOpen ? typed.texts : essay.drafts)[s.id] || '';
    const wc = wordCount(text);
    const range = s.guide.match(/\d+/g)!.map(Number);
    return (
      <div ref={(el) => { paraRefs.current[s.id] = el; }} style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8, scrollMarginTop: 12 }}>
        <span style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{ fontFamily: CL.sans, fontSize: 14, fontWeight: 600, color: CL.ink }}>{s.label}</span>
          <span style={{ fontFamily: CL.sans, fontSize: 11, color: CL.ink4 }}>{s.guide}</span>
          <span style={{ marginLeft: 'auto', fontFamily: CL.sans, fontSize: 11, fontWeight: 600, color: wc >= range[0] && wc <= range[1] ? CL.green : CL.ink4 }}>{wc} từ</span>
        </span>
        <div onClick={showChanges ? typeOnPlain : freeOnPlain} style={{ borderRadius: 12, border: '1px solid ' + CL.ink2, background: '#fff', padding: '14px 18px' }}>
          {sending && text.trim() ? (
            <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: CL.serif, fontSize: 15, lineHeight: 1.75, color: CL.ink8 }}><ScanText text={text} offset={readAt(s.id)} total={readTotal} /></p>
          ) : finalOpen ? (
            <LitArea value={text} onChange={(v) => typeIn({ ...typed.texts, [s.id]: v })} lit={litOf([s.id], typed.texts)} on={litOn} onPick={litPick} caret={caret} label={s.label} minHeight={72} rows={3} />
          ) : showChanges && text ? (
            <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: CL.serif, fontSize: 15, lineHeight: 1.75, color: CL.ink8 }}>{changed(s.id)}</p>
          ) : editing ? (
            <LitArea value={text} readOnly={sending} onChange={(v) => setDraft(s.id, v)} lit={litOf([s.id], essay.drafts)} on={litOn} onPick={litPick} caret={caret} onFocus={() => setFocus(s.id)} label={s.label} placeholder={s.placeholder} minHeight={72} rows={3} />
          ) : (
            <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: CL.serif, fontSize: 15, lineHeight: 1.75, color: CL.ink8 }}>{!text ? <span style={{ color: CL.ink4 }}>(trống)</span>
              : <Marked text={text} notes={ownNotes(s.id)} active={active} reasonAt={reasonAt} onPick={pickNote} fixing={fixing} keyOf={fixKey} onFix={openFixFor} />}</p>
          )}
        </div>
      </div>
    );
  };
  const bodySections = sections.filter((x) => /^body\d+$/.test(x.id));
  /** Tự viết, every phase: all the bodies in ONE box, a new line starting a new paragraph (each is graded as its own Thân bài). */
  const bodyBox = () => {
    const texts: Texts = finalOpen ? typed.texts : essay.drafts, text = bodiesText(texts);
    const wc = wordCount(text);
    const ta = (onChange: (v: string) => void, readOnly = false) => (
      <LitArea areaRef={(el) => { if (el) paraRefs.current.body1 = el.parentElement; }} value={text} readOnly={readOnly} onChange={onChange} lit={litOf(bodyIds(texts), texts)} on={litOn} onPick={litPick} caret={caret} onFocus={() => setFocus('body1')} label="Thân bài" minHeight={200} rows={8}
        placeholder="Mỗi thân bài một đoạn, xuống dòng để sang đoạn mới. Câu chủ đề, rồi giải thích từng bước cho tới kết quả." />
    );
    const readP = { margin: 0, whiteSpace: 'pre-wrap' as const, fontFamily: CL.serif, fontSize: 15, lineHeight: 1.75, color: CL.ink8 };
    return (
      <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8, scrollMarginTop: 12 }}>
        <span style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{ fontFamily: CL.sans, fontSize: 14, fontWeight: 600, color: CL.ink }}>Thân bài</span>
          <span style={{ fontFamily: CL.sans, fontSize: 11, color: CL.ink4 }}>85–100 từ mỗi đoạn</span>
          <span style={{ marginLeft: 'auto', fontFamily: CL.sans, fontSize: 11, fontWeight: 600, color: CL.ink4 }}>{wc} từ</span>
        </span>
        <div onClick={showChanges ? typeOnPlain : freeOnPlain} style={{ borderRadius: 12, border: '1px solid ' + CL.ink2, background: '#fff', padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {sending && text.trim() ? bodySections.map((x) => (
            <p key={x.id} style={readP}><ScanText text={essay.drafts[x.id] || ''} offset={readAt(x.id)} total={readTotal} /></p>
          ))
          : finalOpen ? ta((v) => typeIn(withBodies(typed.texts, v)))
          : showChanges ? bodySections.map((x) => <p key={x.id} style={readP}>{changed(x.id)}</p>)
          : editing ? ta((v) => setEssay((x) => ({ ...x, drafts: withBodies(x.drafts, v) })), sending)
          : bodySections.map((x) => (
            <p key={x.id} ref={(el) => { paraRefs.current[x.id] = el as unknown as HTMLDivElement | null; }} style={{ ...readP, scrollMarginTop: 12 }}>
              {!essay.drafts[x.id] ? <span style={{ color: CL.ink4 }}>(trống)</span>
                : <Marked text={essay.drafts[x.id]} notes={ownNotes(x.id)} active={active} reasonAt={reasonAt} onPick={pickNote} fixing={fixing} keyOf={fixKey} onFix={openFixFor} />}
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

  /** Shown as a line of the card's own text while the takeaways are written. */
  const remembering = !essay.recap && recapping ? <span style={{ display: 'flex', marginTop: 4 }}><ThinkingLoader size="md" variant="plain" phases={['Đang gom lại những thứ cần nhớ']} timer /></span> : null;

  const shell = { height: '100%', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: 1560, margin: '0 auto', padding: '24px 32px 24px' } as const;

  return (
    <div className="ws-shell" style={shell}>
      {/* Tự viết: before the first essay. Viết có hướng dẫn: its own two tips first, and the rest of the workflow while the first essay is being graded. */}
      <Guide id="write" on={!guidedOn} auto={!review && (free ? !sending : sending)} start={sending ? 2 : 0} last={review || sending ? 'Hiểu rồi' : 'Viết thoai'} />
      <Guide id="guided" on={guidedOn && !!gPlan} />
      <div className="ws-bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, minHeight: 42, paddingBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px 18px' }}>
          {toolbarLeft}
          <span className="ph-hide" style={{ width: 1, height: 18, background: CL.ink2 }} />
          <span style={{ fontFamily: CL.sans, fontSize: 12.5, color: CL.ink5 }}><span className="ph-hide">Thời gian </span><b style={{ color: CL.ink, fontSize: 15, marginLeft: 4, fontVariantNumeric: 'tabular-nums' }}>{mmss(essay.seconds || 0)}</b></span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          {error && <span role="alert" style={{ fontFamily: CL.sans, fontSize: 12, color: CL.redText, marginRight: 4 }}>{error}</span>}
          {editing && !review && !sending && <LeftNote kind="essay" />}
          {!sending && (cascadeOn ? changedFromFirst : versions.length >= 2) && <button type="button" className="cl-btn" onClick={() => setVersionsOpen(true)} style={toolbarBtn(false)}>{cascadeOn ? 'So sánh 2 bản' : 'Các phiên bản'}{!cascadeOn && <span style={{ marginLeft: 6, color: CL.yellowText, fontWeight: 600 }}>{versions.length}</span>}</button>}
          <button type="button" className="cl-btn" onClick={() => setChat(!chat)} aria-pressed={chat} style={toolbarBtn(chat)}>Dịch</button>
          {editing
            ? <ProBeam><button type="button" className="cl-btn cl-primary" onClick={() => (roundsOut ? setError(roundsMsg) : submit())} disabled={sending || !words || guidedOn || out || unchanged} aria-disabled={roundsOut || undefined} title={roundsOut ? roundsMsg : undefined} style={{ ...primaryBtn, opacity: sending || !words || guidedOn || out || unchanged || roundsOut ? 0.4 : 1 }}>{sending ? 'Đang chấm…' : review ? 'Chấm lại' : 'Nộp bài'}</button></ProBeam>
            : sending ? <ProBeam><button type="button" className="cl-btn cl-primary" disabled style={{ ...primaryBtn, opacity: 0.45 }}>{making || polishing ? 'Đang đọc bài…' : 'Đang chấm…'}</button></ProBeam>
            : tasks.length ? <>
              <span style={{ fontFamily: CL.sans, fontSize: 12.5, color: CL.ink5, marginRight: 4 }}>Đã sửa <b style={{ color: CL.ink }}>{fixedBefore + solvedN}</b> / {fixedBefore + tasks.length}</span>
              <ProBeam><button type="button" className="cl-btn cl-primary" onClick={() => (roundsOut ? setError(roundsMsg) : resubmitFix())} disabled={sending || !canResend} aria-disabled={roundsOut || undefined} title={roundsOut ? roundsMsg : undefined} style={{ ...primaryBtn, opacity: sending || !canResend || roundsOut ? 0.45 : 1 }}>{sending ? 'Đang chấm…' : whole && !wording ? 'Sửa từ và ngữ pháp' : 'Chấm lại'}</button></ProBeam>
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
              <ClLabel color={CL.ink} style={{ whiteSpace: 'nowrap' }}>Bài viết</ClLabel>
              {guidedOn ? <GuidedHeader essay={essay} setEssay={setEssay} total={gPlan?.length || 0} /> : <>
              <span style={{ fontFamily: CL.sans, fontSize: 12, color: CL.ink5 }}>{showChanges ? 'Bấm chỗ tô màu để xem vì sao đổi.' : editing ? '' : finalOpen ? (tasks.length ? 'Bạn cứ gõ thẳng vào bài. Bấm chỗ tô màu để xem nhận xét.' : '') : 'Bấm chỗ tô màu để xem nhận xét, bấm chỗ khác để sửa cả bài.'}{stale && editing && !showChanges ? 'Sửa xong thì bấm Chấm lại nha.' : ''}</span>
              {typing && changes.some((c) => c.at) && !sending && <button type="button" className="cl-btn" onClick={() => setTyping(false)}
                style={{ marginLeft: 'auto', whiteSpace: 'nowrap', border: 'none', background: '#EEF3FC', borderRadius: 6, padding: '4px 10px', cursor: 'pointer', fontFamily: CL.sans, fontSize: 12.5, fontWeight: 500, color: '#2F62C4' }}>Xem chỗ đã sửa</button>}
              {canResume && <button type="button" className="cl-btn" onClick={() => setEssay((e) => (e.guided ? { ...e, guided: { ...e.guided, done: false } } : e))}
                style={{ marginLeft: 'auto', whiteSpace: 'nowrap', border: 'none', background: '#EEF3FC', borderRadius: 6, padding: '4px 10px', cursor: 'pointer', fontFamily: CL.sans, fontSize: 12.5, fontWeight: 500, color: '#2F62C4' }}>Quay lại viết có hướng dẫn</button>}
              <span style={{ marginLeft: canResume || (typing && changes.some((c) => c.at)) ? 0 : 'auto', whiteSpace: 'nowrap', fontFamily: CL.sans, fontSize: 12, color: CL.ink5 }}>Số từ: <b style={{ color: shownWords >= 250 ? CL.green : CL.ink }}>{shownWords}</b> / 250</span>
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
          {sending && !scores && <ReviewBone note={<WaitNote />} />}
          {panel && scores && <ScoreCard panel={panel} scores={scores} prevScores={essay.prevScores} tab={tab} onTab={(id) => { setTab(id); setActive(null); }} retry={retry} retrying={retrying} pro={pro} onBetter={whole || (essay.better?.rounds || 0) >= NOTE_ROUNDS ? undefined : askNotes} making={making} top={whole ? essay.better?.top || [] : undefined} onRescore={rescoreFinal} busy={sending} listed={!sending && changes.length > 0} personal={personalExamples(essay.drafts)} />}
          {sending && panel?.cascade && !panel.loading?.length && <span style={{ alignSelf: 'flex-start' }}><ThinkingLoader size="sm" phases={polishing ? ['Đang xem từ vựng', 'Đang xem ngữ pháp', 'Đang viết lại từng câu cho hay hơn'] : making ? ['Đang đọc đề và bài của bạn', 'Đang tìm chỗ cần sửa', 'Đang viết nhận xét'] : ['Đang đọc lại cả bài', 'Đang chấm lại điểm']} timer /></span>}
          {sending && panel?.cascade && !panel.loading?.length && <WaitNote />}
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
              {(() => {
                const cas = panel.cascade, aim = panel.target || target, reached = !!scores && scores.band >= aim;
                const low = scores ? (['tr', 'cc', 'lr', 'gra'] as const).filter((c) => scores[c] < aim) : [];
                const plain = (x?: string) => (x || '').replace(/\*\*/g, '');
                return (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={'/illustrations/' + (cas.real && reached ? 'person-in-a-star-costume-running-happily-success-outstanding-employee-reward' : 'climbing-a-ladder-to-achieve-dreams-and-goals') + '.svg'} alt="" style={{ width: 52, height: 52, flexShrink: 0, objectFit: 'contain' }} />
                      {!cas.real
                        ? <span>Bạn sửa xong cả bài rồi nè! Điểm ở trên chưa phải điểm của bản cuối, bấm để mình đọc lại cả bài và chấm cho sát nha.</span>
                        : reached
                          ? <span><b style={{ fontWeight: 600, color: CL.greenText }}>Chúc mừng, bài của bạn đã đạt band {bandText(scores!.band, true)}!</b> {essay.recap ? 'Những thứ cần nhớ cho bài sau nằm ngay bên dưới nhé.' : null}{remembering}</span>
                          : <span><b style={{ fontWeight: 600, color: CL.ink }}>Bài của bạn đang ở band {bandText(scores?.band ?? 0, true)}, mục tiêu là {bandText(aim)}.</b> {cas.stuck ? 'Mình đọc lại hết rồi mà chưa thấy câu nào để chỉ thêm. Bạn mang mấy điều dưới đây sang bài sau nha.' : 'Điểm chưa cao hơn vì mấy chỗ này nè:'}</span>}
                    </div>
                    {cas.real && !reached && low.map((c) => (panel.criteria?.[c]?.gap || panel.criteria?.[c]?.next) && (
                      <span key={c} style={{ display: 'flex', gap: 8 }}>
                        <b style={{ flexShrink: 0, width: 34, color: CRITERION_STYLE[c].fg }}>{CRITERION_STYLE[c].short}</b>
                        <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                          {panel.criteria[c].gap && <span>{plain(panel.criteria[c].gap)}</span>}
                          {panel.criteria[c].next && <span style={{ color: CL.ink, fontWeight: 600 }}>→ {plain(panel.criteria[c].next)}</span>}
                        </span>
                      </span>
                    ))}
                    {pro && !cas.real && <ProBeam><button type="button" className="cl-btn cl-primary" onClick={rescoreFinal} style={{ ...primaryBtn, width: '100%' }}>Chấm lại bản cuối</button></ProBeam>}
                  </>
                );
              })()}
              {!(panel.cascade.real && scores && scores.band >= (panel.target || target)) && remembering}
              {!essay.recap && !recapping && recapNotes(essay.history, review).length > 0 && autoRecap.current && (
                <button type="button" className="cl-btn" onClick={recap} style={{ alignSelf: 'flex-start', padding: 0, fontSize: 12.5, textDecoration: 'underline', color: CL.ink6 }}>Tổng hợp lại những thứ cần nhớ</button>
              )}
            </div>
          )}
          {essay.recap && !sending && <Recap data={essay.recap} saving={savingRecap} failed={recapSaveFailed} onSave={saveRecap} />}
          {panel && !panel.partial && (tab !== 'sum' || (whole && !sending)) && ((tab === 'lg' ? panel.loading?.some((x) => x === 'lr' || x === 'gra') : panel.loading?.includes(tab))
            ? <><span style={{ alignSelf: 'flex-start' }}><ThinkingLoader size="sm" phases={['Đang đọc lại bài', 'Đang chọn chỗ cần sửa', 'Đang viết nhận xét']} timer /></span><CommentBone /><CommentBone /></>
            : !changes.length && (tabNotes.length || !panel.cascade) && <ClLabel>{tabNotes.length ? tabNotes.length + (wording ? ' câu để bạn viết lại' : ' nhận xét') : 'Không có nhận xét'}</ClLabel>)}
          <div className="ws-notes">
          <button type="button" className="cl-btn ws-sheet-x" onClick={() => { setActive(null); setChange(null); }} aria-label="Đóng nhận xét"><span aria-hidden="true" />Xong</button>
          {!sending && (() => {
            const paths = pathsOf(changes.flatMap((c) => c.notes.map((n) => ({ section: c.at?.section, path: n.path })))), shown = new Set<string>();
            return changes.map((c) => {
              const sec = c.at?.section || '', box = shown.has(sec) ? undefined : paths.get(sec);
              if (box) shown.add(sec);
              return <Fragment key={c.key}>{box && <PathBox className="co-path" {...box} />}<ChangeCard change={c} crit={tab === 'lg' ? 'lr' : tab} on={change === c.key} onPick={() => pickChange(c.key)} /></Fragment>;
            });
          })()}
          {panel && !panel.partial && (() => {
            // One mạch per paragraph, above its first comment. A step is ticked once its comment is fixed.
            const paths = pathsOf(notes.map((n) => { const t = taskOf(n); return { section: n.item.sectionId, path: n.item.path, done: !!t && doneFix(t) }; })), shown = new Set<string>();
            return tabNotes.map((note) => {
            const sec = note.item.sectionId || '', box = shown.has(sec) || !note.item.path ? undefined : paths.get(sec);
            if (box) shown.add(sec);
            const on = !!active && fixKey(active) === fixKey(note), t = taskOf(note), key = t?.item.key || '';
            return (
              <Fragment key={note.item.key + note.crit}>{box && <PathBox className="co-path" {...box} />}
              <NoteCard note={note} on={on} onPick={() => setActive(on ? null : note)} reasonAt={on ? reasonAt : null}
                onReason={(i) => { if (!on) { setActive(note); setReason({ note, i }); } else setReason(reasonAt === i ? null : { note, i }); }} task={t}
                open={!!t && openFix === key && !editing} solved={!!t && doneFix(t)} editing={editing || (!!essay.fix?.free && !whole)} sending={sending} stale={stale && !whole}
                edit={edits[key] || ''} setEdit={(v) => setEdit(key, v)} verdict={essay.fix?.checks?.[key]} checking={checkingFix === key} fixError={fixError}
                onCheck={() => t && checkTask(t)} onHelp={t ? () => helpTask(t) : undefined} onOpenFix={() => openFixFor(note)} onCloseFix={() => { setOpenFix(null); setFixError(''); }} />
              </Fragment>
            );
            });
          })()}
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
