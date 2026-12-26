'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { WorkspaceHeader } from '@/components/shell/BrandHeader';
import { WorkspaceBone } from '@/components/ui/page-bone';
import { ProBeam } from '@/components/ui/pro-beam';
import { refreshAllowance, useLeft } from '../pro/allowance';
import { LeftNote, LimitCard } from '../pro/LimitCard';
import { findTask1Prompt } from '@/content/task1';
import { SignedOutError, type EssayState } from '../attempts/store';
import { aiErrorText, postAi } from '../shared/ai/request';
import { CL } from '@/core/chain/constants';
import { backLinkStyle, ClIcon } from '@/features/shared/chain/primitives';
import { Charts } from './Chart';
import { chooseOf } from '@/content/task1-choose';
import { deriveChoose, EMPTY_CHOOSE, type ChooseState } from './choose';
import { ChoosePanel, type ChooseStep } from './ChoosePanel';
import { isLegacyWrite, type Task1Attempt, type Task1Review, type Task1Step } from './store';
import type { Task1Regroup } from '@/core/task1/types';
import { FreeColumn, FreeNotes, GuidedColumn, labelsOf, legacyBodyKeys, paragraphsOf, sectionsOf, SideColumn } from './Write';
import { GradedEssay, GradedOutline, inTab, ReadingEssay, ReviewPanel, type Task1Tab } from './Review';
import { typedOut } from '@/core/essay/matching';
import { ReviewBone, WaitNote } from '../task2/essay/write/bones';
import { RegroupCard, RegroupEssay } from './Regroup';
import { useTask1Attempt } from './useTask1Attempt';
import type { FixTask } from '../task2/essay/FixFlow';
import { matchesFix } from '../task2/essay/InlineFix';
import type { Note } from '../task2/essay/write/Marked';
import { newRound } from '../task2/essay/write/round';
import { roundHint, useRound } from '../task2/essay/write/useRound';
import { track } from '@/lib/track';
import { Guide } from '../guide/store';
import { useFromHistory } from '../attempts/origin';
import { guest } from '../guest/guest';


/** The paragraphs after Sửa bài go back where the student writes: one free text, or the plan's sections that had words, in order. */
function writeBack(mode: 'guided' | 'free', essay: EssayState, ids: string[], paras: string[]): EssayState {
  if (mode === 'free') return { ...essay, drafts: { ...essay.drafts, free: paras.join('\n\n') } };
  const filled = ids.filter((id) => (essay.drafts[id] || '').trim());
  const drafts = { ...essay.drafts };
  // Writing the body again can change how many paragraphs there are: the last section takes what is left over.
  filled.forEach((id, i) => { drafts[id] = i === filled.length - 1 ? paras.slice(i).join('\n\n') : paras[i] || ''; });
  return { ...essay, drafts };
}
/** Which paragraphs the grading read as body paragraphs (from 0). */
function bodiesOf(review: Task1Review, count: number) {
  const sk = review.skeleton && !Array.isArray(review.skeleton) ? review.skeleton : null;
  const at = [...new Set((sk?.bodies || []).map((b) => b.section - 1))].filter((i) => i > 0 && i < count).sort((a, b) => a - b);
  return at.length ? at : null;
}
const NUM = ['①', '②', '③', '④', '⑤'];
const primary: React.CSSProperties = { height: 36, borderRadius: 10, border: 'none', color: '#fff', fontSize: 14, fontWeight: 500, padding: '0 14px', cursor: 'pointer' };

/** One Task 1 attempt, autosaved. Viết có hướng dẫn: Tổng quan → Mục chính → Đi từng mục → Chia đoạn → Viết bài on one page. Tự viết: straight to writing, the chart and notes on the left. */
export function Task1Workspace({ attemptId }: { attemptId: string }) {
  const fromHistory = useFromHistory(attemptId);
  // A full page load: after a soft one the browser still believes the ended session, never opens the card and comes straight back.
  const toLogin = () => { location.href = '/login?next=' + encodeURIComponent(location.pathname); };
  const { a, setA, status, save, unsaved, persist } = useTask1Attempt(attemptId, toLogin);
  /** Đi từng mục: the item or group open; and the option last picked, lit on the chart. */
  const [item, setItem] = useState<string | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [grading, setGrading] = useState(false);
  const [gradeError, setGradeError] = useState('');
  /** The paragraphs being graded (Nộp bài, or Viết lại after Sửa bài): read in the middle while the feedback panel is grey. */
  const [reading, setReading] = useState<string[] | null>(null);
  const [tab, setTab] = useState<Task1Tab>('sum');
  /** The comments are being written: what the waiting column says. */
  const [asking, setAsking] = useState<'ideas' | 'words' | 'group' | null>(null);
  // A review saved before the feedback took Task 2's shape has no paragraphs: treat it as not graded.
  const graded = a?.review && Array.isArray(a.review.paragraphs) ? a.review : null;
  // Sửa bài, the way Luyện viết does it (useRound): each comment that quotes the report can be fixed; key = the comment's index, paragraph ids = "1", "2"…
  const { notes, tasks, graded0 } = useMemo(() => ({
    graded0: Object.fromEntries((graded?.paragraphs || []).map((t, i) => [String(i + 1), t])),
    notes: (graded?.comments || []).map((c, k): Note => ({ n: k + 1, crit: c.crit === 'ta' ? 'tr' : c.crit, item: { key: String(k), where: '', text: c.text, sectionId: String(c.section), quote: c.quote || undefined, label: c.label || (c.crit === 'ta' ? 'Task Achievement' : undefined), path: c.path, copy: c.copy, how: c.how || undefined, fix: c.fix || undefined, vi: c.vi || undefined } })),
    tasks: (graded?.comments || []).map((c, k) => ({ c, k })).filter(({ c }) => c.quote && (graded!.paragraphs[c.section - 1] || '').includes(c.quote)).map(({ c, k }): FixTask => ({
      item: { key: String(k), where: '', text: c.text, sectionId: String(c.section), quote: c.quote, ...(c.copy ? { copy: true, fix: c.fix, vi: c.vi } : {}) },
      crit: c.crit, title: c.label || c.crit.toUpperCase(), how: c.how || undefined, ask: c.how || c.copy ? [] : [c.text.replace(/\*\*/g, '')], ok: 'Đã sửa xong chỗ này.', model: c.fix || undefined, vi: c.vi || undefined,
    })),
  }), [graded]);
  const fix = a?.fix || null;
  const round = useRound({
    texts: fix?.texts || graded0, notes, tasks, round: fix, shown: (n) => { const c = graded?.comments[Number(n.item.key)]; return !!c && inTab(tab, c.crit); },
    update: (fn, texts) => setA((x) => { if (!x) return x; const was = x.fix || { ...newRound(), before: [...(graded?.paragraphs || [])] }; return { ...x, updatedAt: Date.now(), fix: { ...was, ...fn(was), ...(texts ? { texts } : {}) } }; }),
    judge: async (t, before, after, typed) => {
      // Written along the hidden fix (the first-letter hints): solved at once, nothing to ask the AI.
      // A sentence to write again is done when typed as the hints show it; another wording is judged by the AI.
      if (t.item.copy ? !!t.model && typedOut(t.model, typed) : matchesFix(t, typed)) return { solved: true, reply: 'Đã sửa đúng chỗ này.', ask: '' };
      // Vocabulary and grammar have one right fix: not matching it is not solved yet.
      if (!t.item.copy && (t.crit === 'lr' || t.crit === 'gra') && t.model) return { solved: false, reply: 'Chưa khớp cách sửa. Bấm "Gợi ý chữ cái" để xem chữ cái đầu của từng từ.', ask: '' };
      try { return await postAi<{ solved: boolean; reply: string; ask: string }>('task1-fix', { promptId: a!.promptId, action: 'check', task: { crit: t.crit, label: t.title.slice(0, 100), text: t.item.text.slice(0, 800), how: (t.how || '').slice(0, 400), quote: t.item.quote!.slice(0, 600) }, before, after }); }
      catch (e) { if (e instanceof SignedOutError) toLogin(); throw e; }
    },
    onOpen: (n) => { setGradeError(''); const c = graded?.comments[Number(n.item.key)]; if (c) setTab(c.crit === 'lr' || c.crit === 'gra' ? 'lg' : c.crit); },
  });
  // A comment about the chart lights its numbers there; bring the chart into view if the column has scrolled past it.
  const marked = round.active !== null ? graded?.comments[Number(round.active)]?.marks : undefined;
  const firstMark = marked?.[0];
  useEffect(() => {
    if (firstMark) document.querySelector('[data-tour="part:' + firstMark.split('.')[0] + '"]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [firstMark, round.active]);
  const gradesLeft = useLeft('task1');
  // Opened in the middle of Sửa bài (a reload): the tab that holds that step's comments, not Tổng kết where they are hidden.
  const at = a?.review?.stage;
  const stepTab: Task1Tab | null = at === 'words' ? 'lg' : at === 'group' ? 'cc' : at === 'ideas' ? (a!.review!.comments.some((c) => c.crit === 'ta') ? 'ta' : 'cc') : null;
  useEffect(() => { if (stepTab) setTab(stepTab); }, [stepTab]);

  if (status !== 'ready' || !a) {
    return (
      <div style={{ height: '100%', background: '#fff', display: 'flex', flexDirection: 'column' }}>
        <WorkspaceHeader />
        {status === 'loading' && <WorkspaceBone />}
        {status !== 'loading' && (
          <main style={{ maxWidth: 520, margin: '96px auto 0', padding: '0 24px', color: CL.ink }}>
            <h1 style={{ fontSize: 22, fontWeight: 600, margin: '0 0 10px' }}>{status === 'error' ? 'Chưa tải được bài viết' : guest.on ? 'Bạn đăng nhập để mở lại bài này nha' : 'Không tìm thấy bài viết này'}</h1>
            <p style={{ fontSize: 14.5, lineHeight: 1.6, color: CL.ink6, margin: '0 0 24px' }}>{status === 'error' ? 'Có thể mạng đang chập chờn. Bài của bạn vẫn được lưu trên máy chủ.' : guest.on ? 'Bài nào đã lưu trong tài khoản của bạn thì đăng nhập xong là viết tiếp được liền.' : 'Bài này không có trong tài khoản của bạn.'}</p>
            {status === 'missing' && guest.on
              ? <button type="button" onClick={toLogin} className="cl-primary" style={{ height: 42, padding: '0 18px', borderRadius: 10, border: 'none', color: '#fff', fontSize: 13.5, fontWeight: 600, cursor: 'pointer' }}>Đăng nhập</button>
              : <Link href="/task1" className="cl-primary" style={{ display: 'inline-flex', alignItems: 'center', height: 42, padding: '0 18px', borderRadius: 10, color: '#fff', fontSize: 13.5, fontWeight: 600 }}>Về thư viện đề Task 1</Link>}
          </main>
        )}
      </div>
    );
  }

  const prompt = findTask1Prompt(a.promptId)!;
  const upd = (patch: Partial<Task1Attempt>) => setA((x) => (x ? { ...x, ...patch, updatedAt: Date.now() } : x));
  const setEssay = (fn: (e: EssayState) => EssayState) => setA((x) => (x ? { ...x, essay: fn(x.essay), updatedAt: Date.now() } : x));
  const set = chooseOf(prompt);
  const legacy = isLegacyWrite(a);
  const st: ChooseState = a.choose || EMPTY_CHOOSE;
  const d = set ? deriveChoose(prompt, set, st) : null;
  const updChoose = (patch: Partial<ChooseState>) => setA((x) => (x ? { ...x, choose: { ...(x.choose || EMPTY_CHOOSE), ...patch }, updatedAt: Date.now() } : x));
  const steps: [Task1Step, string][] = [
    ['overview', 'Tổng quan'], ...(d?.hasMain ? [['main', 'Mục chính'] as [Task1Step, string]] : []), ['items', set?.walkLabel || 'Đi từng mục'], ['plan', 'Chia đoạn'], ['write', 'Viết bài'],
  ].map(([k, l], i) => [k as Task1Step, NUM[i] + ' ' + l]);
  /** Each step opens once the one before it is done; going back is always open. An old attempt already writing keeps its plan. */
  const blocked = (step: Task1Step) => {
    if (legacy || !d) return step === 'write' ? '' : 'Bài này viết theo cách cũ.';
    if (step === 'main' && !d.ovDone) return 'Chọn một điều đúng ở mỗi nhóm của Tổng quan trước.';
    if (step === 'items' && !(d.ovDone && d.mainOk)) return d.ovDone ? 'Chọn và kiểm tra Mục chính trước.' : 'Làm xong Tổng quan trước.';
    if (step === 'plan' && !d.allDone) return 'Mục và nhóm nào cũng cần một điều đúng trước.';
    if (step === 'write' && !(d.allDone && d.planOk)) return 'Chia các mục vào ít nhất hai đoạn trước.';
    return '';
  };
  const go = (step: Task1Step) => { if (blocked(step)) return; upd({ step }); setFocus(null); if (step === 'items' && d && !item) setItem(d.walkKeys[0]); };
  const chooseStep = (['overview', 'main', 'items', 'plan'] as const).find((x) => x === a.step) as ChooseStep | undefined;
  const curItem = d && item && d.walkKeys.includes(item) ? item : d?.walkKeys[0] || '';
  // The chart lights what the picked option points at; with nothing picked, the item being walked or the units chosen in Mục chính.
  const focused = focus && set ? set.opt(focus) : undefined;
  const spotOf = (): string[] | undefined => {
    if (!set || !d) return undefined;
    if (focused) return focused.spot.length ? focused.spot : focused.ring.length ? focused.ring : focused.who.flatMap((w) => d.unit(w)?.cells || []);
    if (a.step === 'items') return d.walkCells(curItem);
    if (a.step === 'main' && st.mainSel.length) return st.mainSel.flatMap((k) => d.unit(k)?.cells || []);
    return undefined;
  };
  const ring = focused?.ring || [];
  const act = {
    interactive: false, isIn: () => false, onCell: () => {}, onGroup: () => {},
    isHinted: (id: string) => (chooseStep ? ring.includes(id) : !!a.review && !!marked?.includes(id)),
    spot: chooseStep ? spotOf() : a.review && marked?.length ? marked : undefined,
  };
  /** The next step's button, and Mục tiếp while items are left in ③. */
  const nextStep: { label: string; ok: boolean; run: () => void } | null = !d || !chooseStep ? null
    : a.step === 'overview' ? { label: (d.hasMain ? 'Mục chính' : set!.walkLabel) + ' →', ok: d.ovDone, run: () => go(d.hasMain ? 'main' : 'items') }
    : a.step === 'main' ? { label: set!.walkLabel + ' →', ok: d.mainOk, run: () => go('items') }
    : a.step === 'items' ? (d.allDone ? { label: 'Chia đoạn →', ok: true, run: () => go('plan') } : { label: 'Mục tiếp →', ok: true, run: () => { const rest = d.walkKeys.filter((k) => !d.itemDone(k) && k !== curItem); if (rest.length) { setItem(rest[0]); setFocus(null); } } })
    : { label: 'Viết bài →', ok: d.planOk, run: () => go('write') };
  const bodyKeys = legacy ? legacyBodyKeys(a.place, a.order) : d ? d.outline.bodies.map((b) => b.key) : [];
  const planRequest: Record<string, unknown> = legacy
    ? { plan: { overview: a.ov.map((i) => a.found[i].row), bodies: bodyKeys.map((k) => ({ key: k, rows: a.found.map((f, i) => (a.place[i] === k ? f.row : null)).filter(Boolean) })) } }
    : { outline: d?.outline || { overview: [], bodies: [] } };
  const sections = sectionsOf(bodyKeys);
  const mode = a.mode || 'guided', free = mode === 'free';
  /** Nộp bài. `typed`: the graded report the student typed in again when no comment is left to fix: it goes back where they write and is graded anew. */
  const submit = async (typed?: string[]) => {
    track('task1_submit');
    const essay = typed ? writeBack(mode, a.essay, sections.map((t) => t.id), typed) : a.essay;
    const paras = paragraphsOf(mode, essay, sections);
    if (!paras.length) { setGradeError('Bài còn trống.'); return; }
    setGrading(true); setGradeError(''); setReading(paras);
    try {
      const r = await postAi<{ review: Task1Review }>('task1-review', { promptId: prompt.id, paragraphs: paras });
      round.close(); setTab('sum');
      upd({ essay, review: { ...r.review, rounds: graded?.rounds || 0, sample: graded?.sample }, prevScores: typed && graded ? graded.scores : null, fix: null }); refreshAllowance();
    }
    catch (e) { if (e instanceof SignedOutError) { toLogin(); return; } setGradeError(aiErrorText(e)); }
    setGrading(false); setReading(null);
  };
  const writing = a.step === 'write';
  const labels = graded ? labelsOf(mode, a.essay, sections, graded.paragraphs.length) : [];
  /** The report as the student sees it now: the rewrites in place, and whatever they typed. */
  const paraIds = Object.keys(graded0), shownParas = paraIds.map((id) => (round.typed.texts[id] || '').trim());
  const touched = !!graded && shownParas.some((t, i) => t !== graded.paragraphs[i].trim());
  const stage = graded ? graded.stage || (graded.comments.length ? 'ideas' : 'sum') : 'sum';
  /** Sửa bài, as Task 2 does it: first the comments on content and flow, then the sentences to write again, then a new grading. */
  const askNotes = async (kind: 'ideas' | 'words', rewritten?: string[]) => {
    if (!graded || grading || !(rewritten || shownParas).some(Boolean)) return;
    const paras = (rewritten || shownParas).filter(Boolean), essay = writeBack(mode, a.essay, sections.map((t) => t.id), rewritten || shownParas);
    const short = graded.scores.ta < 8 || graded.scores.cc < 8;
    round.close(); setGrading(true); setAsking(kind); setGradeError(''); setReading(paras);
    try {
      let next = kind === 'ideas' && !short ? 'words' as const : kind, sample = graded.sample || '';
      let comments: Task1Review['comments'] = [];
      if (next === 'ideas') {
        const r = await postAi<{ comments: Task1Review['comments']; sample: string; regroup?: Task1Regroup }>('task1-fix', { promptId: prompt.id, action: 'better', paragraphs: paras, sample });
        comments = r.comments; sample = r.sample;
        if (r.regroup) {
          setTab('cc'); upd({ essay, review: { ...graded, comments: [], paragraphs: paras, stage: 'group', regroup: { ...r.regroup, old: bodiesOf(graded, paras.length) || r.regroup.old }, sample }, fix: null });
          setGrading(false); setAsking(null); setReading(null); return;
        }
        if (!comments.length) next = 'words';
      }
      if (next === 'words') comments = (await postAi<{ comments: Task1Review['comments'] }>('task1-fix', { promptId: prompt.id, action: 'words', paragraphs: paras, sample })).comments;
      const rounds = (graded.rounds || 0) + (kind === 'ideas' ? 1 : 0);
      // Nothing to write again: straight to the new grading.
      if (next === 'words' && !comments.length) { setAsking(null); setReading(null); setGrading(false); await submit(rewritten || shownParas); return; }
      setTab(next === 'words' ? 'lg' : comments.some((c) => c.crit === 'ta') ? 'ta' : 'cc');
      upd({ essay, review: { ...graded, comments, paragraphs: paras, stage: next, rounds, sample, regroup: undefined }, fix: null });
    } catch (e) { if (e instanceof SignedOutError) { toLogin(); return; } setGradeError(aiErrorText(e)); }
    setGrading(false); setAsking(null); setReading(null);
  };
  const regroup = graded && stage === 'group' ? graded.regroup : undefined;
  const setRegroup = (patch: Partial<Task1Regroup>) => setA((x) => (x?.review?.regroup ? { ...x, review: { ...x.review, regroup: { ...x.review.regroup, ...patch } }, updatedAt: Date.now() } : x));
  const ready = !!regroup && regroup.drafts.every((t) => t.trim().split(/\s+/).length >= 20);
  /** The body paragraphs written again: checked against their plans, and once all pass, the sentence comments are asked on the new report. */
  const checkRegroup = async () => {
    if (!graded || !regroup || grading || !ready) return;
    const written = regroup.drafts.map((t) => t.trim());
    setGrading(true); setAsking('group'); setGradeError('');
    try {
      const r = await postAi<{ checks: { ok: boolean; reply: string }[] }>('task1-fix', { promptId: prompt.id, action: 'regroup', bodies: regroup.bodies, written });
      setRegroup({ checks: r.checks }); setGrading(false); setAsking(null);
      if (!r.checks.every((c) => c.ok)) return;
      const next = graded.paragraphs.flatMap((t, i) => (i === regroup.old[0] ? written : regroup.old.includes(i) ? [] : [t]));
      await askNotes('ideas', next);
    } catch (e) { if (e instanceof SignedOutError) { toLogin(); return; } setGradeError(aiErrorText(e)); setGrading(false); setAsking(null); }
  };
  const saveLabel = save === 'failed' ? 'Chưa lưu được · thử lại' : unsaved ? 'Đang lưu…' : 'Đã lưu';

  return (
    <div style={{ height: '100%', background: '#fff', display: 'flex', flexDirection: 'column' }}>
      {/* Saving is silent; only a failed save shows, with a retry. */}
      {/* Tự viết: the workflow in slides before the first report; while it is being read, from the grading slide. */}
      <Guide id="task1-write" on={writing && free} auto={!graded} start={reading ? 2 : 0} last={graded || reading ? 'Hiểu rồi' : 'Viết thoai'} />
      {/* After the slides: the charts can be clicked for their numbers. */}
      <Guide id="task1-chart" on={writing && !reading} />
      <WorkspaceHeader status={save === 'failed' ? <button type="button" className="cl-btn" onClick={() => persist(a)} style={{ fontSize: 12, fontWeight: 500, color: CL.redText, background: 'none', border: 'none' }}>{saveLabel}</button> : undefined} />
      <div style={{ flex: 1, minHeight: 0, width: '100%', maxWidth: 1560, margin: '0 auto', boxSizing: 'border-box', padding: '18px 32px 22px', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 42, paddingBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <Link href={fromHistory ? '/attempts' : '/task1'} className="cl-link" style={backLinkStyle}><ClIcon name="left" size={14} />{fromHistory ? 'Bài đã viết' : 'Thư viện đề'}</Link>
            {!free && <nav aria-label="Các bước" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {steps.map(([s, label], i) => {
                const on = a.step === s, why = on ? '' : blocked(s), off = !!why;
                return (
                  <span key={s} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {i > 0 && <span aria-hidden="true" style={{ width: 14, height: 1, background: CL.ink2 }} />}
                    <button type="button" className="cl-btn" aria-current={on ? 'step' : undefined} disabled={off} title={why} onClick={() => go(s)}
                      style={{ minHeight: 30, borderRadius: 8, padding: '0 12px', fontSize: 12, fontWeight: 600, border: 'none', cursor: off ? 'not-allowed' : 'pointer', background: on ? '#EEF3FC' : '#fff', color: on ? '#2F62C4' : CL.ink6, boxShadow: on ? 'none' : '0 0 0 1px rgba(0,0,0,.1)', opacity: off ? 0.45 : 1 }}>{label}</button>
                  </span>
                );
              })}
            </nav>}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {gradeError && <span role="alert" style={{ fontSize: 12.5, color: CL.redText }}>{gradeError}</span>}
            {nextStep && <button type="button" className="cl-btn cl-primary" disabled={!nextStep.ok} onClick={nextStep.run} style={{ ...primary, cursor: nextStep.ok ? 'pointer' : 'default' }}>{nextStep.label}</button>}
            {writing && !a.review && (grading ? <span role="status" style={{ fontSize: 13, fontWeight: 500, color: CL.ink5 }}>Đang chấm bài…</span> : <><LeftNote kind="task1" /><ProBeam><button type="button" className="cl-btn cl-primary" onClick={() => submit()} disabled={gradesLeft === 0} style={{ ...primary, opacity: gradesLeft === 0 ? 0.45 : 1, cursor: gradesLeft === 0 ? 'default' : 'pointer' }}>Nộp bài</button></ProBeam></>)}
            {writing && a.review && grading && <span role="status" style={{ fontSize: 13, fontWeight: 500, color: CL.ink5 }}>{asking === 'group' ? 'Đang kiểm tra…' : asking ? 'Đang đọc bài…' : 'Đang chấm lại…'}</span>}
            {writing && a.review && !grading && (regroup ? <ProBeam><button type="button" className="cl-btn cl-primary" disabled={!ready} onClick={checkRegroup} style={{ ...primary, opacity: ready ? 1 : 0.45 }}>Kiểm tra</button></ProBeam> : stage !== 'sum' ? <>
              {tasks.length > 0 && <span style={{ fontSize: 12.5, color: CL.ink5, marginRight: 4 }}>Đã sửa <b style={{ color: CL.ink }}>{round.solvedN}</b> / {tasks.length}</span>}
              <ProBeam><button type="button" className="cl-btn cl-primary" disabled={!!round.checking || (stage === 'ideas' && !touched && !round.solvedN)} onClick={() => (stage === 'ideas' ? askNotes('words') : submit(shownParas))}
                style={{ ...primary, opacity: round.checking || (stage === 'ideas' && !touched && !round.solvedN) ? 0.45 : 1 }}>{stage === 'ideas' ? 'Sửa từ và ngữ pháp' : 'Chấm lại'}</button></ProBeam>
            </> : touched ? <ProBeam><button type="button" className="cl-btn cl-primary" onClick={() => submit(shownParas)} style={primary}>Chấm lại</button></ProBeam>
              : <button type="button" className="cl-btn cl-primary" onClick={() => { round.close(); upd({ review: null, fix: null, prevScores: null }); }} style={primary}>Viết lại</button>)}
          </div>
        </div>
        {writing && !a.review && !grading && <LimitCard kind="task1" style={{ marginBottom: 12 }} />}

        <main style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: writing ? (a.review || reading ? 'minmax(360px, 1.2fr) minmax(0, 1fr) 340px' : 'minmax(360px, 1.2fr) minmax(0, 1fr) 300px') : 'minmax(0, 1fr) 520px', gap: 16 }}>
          <section style={{ minHeight: 0, overflowY: 'auto', borderRadius: 12, border: '1px solid ' + CL.border, background: '#fff', padding: writing ? '16px' : '18px 20px 24px', display: 'flex', flexDirection: 'column', gap: writing ? 16 : 28 }}>
            <div style={{ border: '1px solid ' + CL.ink3, padding: '10px 13px' }}><p style={{ margin: 0, fontSize: 12.5, fontWeight: 600, fontStyle: 'italic', lineHeight: 1.55, color: '#20252D' }}>{prompt.text}</p></div>
            <Charts prompt={prompt} act={act} compact={writing} />
            {writing && free && !graded && <FreeNotes essay={a.essay} setEssay={setEssay} />}
            {writing && graded && <GradedOutline review={graded} labels={labels} />}
          </section>

          {chooseStep && set && d && <ChoosePanel prompt={prompt} set={set} d={d} st={st} update={updChoose} step={chooseStep} item={curItem} setItem={setItem} focus={focus} setFocus={setFocus} />}
          {chooseStep && !set && <aside style={{ borderRadius: 12, border: '1px solid ' + CL.border, padding: 18, fontSize: 13.5, color: CL.ink6 }}>Đề này chưa có câu hỏi cho phần hướng dẫn. Bạn có thể chọn Tự viết ở thư viện đề.</aside>}
          {writing && reading && <ReadingEssay paragraphs={reading} labels={labelsOf(mode, a.essay, sections, reading.length)} />}
          {writing && graded && !reading && regroup && <RegroupEssay paragraphs={graded.paragraphs} regroup={regroup} set={setRegroup} />}
          {writing && graded && !reading && !regroup && <GradedEssay count={paraIds.length} labels={labels} words={shownParas.join(' ').split(/\s+/).filter(Boolean).length} hint={tasks.length ? roundHint(round.typing, 'bài') : ''} text={(id, label) => round.text(id, label, 27)} />}
          {writing && !graded && !reading && !free && <GuidedColumn prompt={prompt} request={planRequest} sections={sections} essay={a.essay} setEssay={setEssay} />}
          {writing && !graded && !reading && free && <FreeColumn essay={a.essay} setEssay={setEssay} />}
          {writing && graded && !reading && <ReviewPanel review={graded} tab={tab} setTab={(t) => { setTab(t); round.close(); }} prev={a.prevScores || null} cards={regroup ? [<RegroupCard key="regroup" regroup={regroup} />] : round.cards((n) => labels[Number(n.item.sectionId) - 1] || 'Đoạn ' + n.item.sectionId)}
            better={stage === 'sum' && (graded.rounds || 0) < 3 && graded.scores.band < 8 ? () => askNotes('ideas') : undefined} />}
          {writing && reading && <aside className="cl-scroll" style={{ minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14, padding: '2px 2px 4px' }}><ReviewBone note={asking === 'group' ? undefined : <WaitNote />} phases={asking === 'ideas' ? ['Đang đọc bài', 'Đang soi số liệu và đơn vị', 'Đang viết nhận xét'] : asking === 'group' ? ['Đang đọc các đoạn mới'] : asking === 'words' ? ['Đang xem từ vựng', 'Đang xem ngữ pháp'] : graded ? ['Đang đọc bài đã sửa', 'Đang so với lần chấm trước', 'Đang chấm lại'] : ['Đang đọc bài', 'Đang đối chiếu số liệu', 'Đang chấm từng tiêu chí', 'Đang viết nhận xét']} /></aside>}
          {writing && !graded && !reading && <SideColumn />}
        </main>
      </div>
    </div>
  );
}
