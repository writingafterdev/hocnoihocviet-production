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
import { FreeColumn, FreeNotes, GuidedColumn, labelsOf, legacyBodyKeys, paragraphsOf, sectionsOf, SideColumn } from './Write';
import { GradedEssay, GradedOutline, ReadingEssay, ReviewPanel } from './Review';
import { ReviewBone } from '../task2/essay/write/bones';
import { useTask1Attempt } from './useTask1Attempt';
import type { FixTask } from '../task2/essay/FixFlow';
import { matchesFix } from '../task2/essay/InlineFix';
import type { Note } from '../task2/essay/write/Marked';
import { newRound } from '../task2/essay/write/round';
import { roundHint, useRound } from '../task2/essay/write/useRound';
import { addedKey } from '@/core/essay/anchors';
import type { Task1Crit } from './store';
import { track } from '@/lib/track';
import { useFromHistory } from '../attempts/origin';
import { guest } from '../guest/guest';


/** The paragraphs after Sửa bài go back where the student writes: one free text, or the plan's sections that had words, in order. */
function writeBack(mode: 'guided' | 'free', essay: EssayState, ids: string[], paras: string[]): EssayState {
  if (mode === 'free') return { ...essay, drafts: { ...essay.drafts, free: paras.join('\n\n') } };
  const filled = ids.filter((id) => (essay.drafts[id] || '').trim());
  const drafts = { ...essay.drafts };
  filled.forEach((id, i) => { if (paras[i] !== undefined) drafts[id] = paras[i]; });
  return { ...essay, drafts };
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
  const [tab, setTab] = useState<Task1Crit>('ta');
  // A review saved before the feedback took Task 2's shape has no paragraphs: treat it as not graded.
  const graded = a?.review && Array.isArray(a.review.paragraphs) ? a.review : null;
  // Sửa bài, the way Luyện viết does it (useRound): each comment that quotes the report can be fixed; key = the comment's index, paragraph ids = "1", "2"…
  const { notes, tasks, graded0 } = useMemo(() => ({
    graded0: Object.fromEntries((graded?.paragraphs || []).map((t, i) => [String(i + 1), t])),
    notes: (graded?.comments || []).map((c, k): Note => ({ n: k + 1, crit: c.crit === 'ta' ? 'tr' : c.crit, item: { key: String(k), where: '', text: c.text, sectionId: String(c.section), quote: c.quote || undefined, label: c.label || (c.crit === 'ta' ? 'Task Achievement' : undefined), how: c.how || undefined, fix: c.fix || undefined, vi: c.vi || undefined } })),
    tasks: (graded?.comments || []).map((c, k) => ({ c, k })).filter(({ c }) => c.quote && (graded!.paragraphs[c.section - 1] || '').includes(c.quote)).map(({ c, k }): FixTask => ({
      item: { key: String(k), where: '', text: c.text, sectionId: String(c.section), quote: c.quote },
      crit: c.crit, title: c.label || c.crit.toUpperCase(), how: c.how || undefined, ask: c.how ? [] : [c.text.replace(/\*\*/g, '')], ok: 'Đã sửa xong chỗ này.', model: c.fix || undefined, vi: c.vi || undefined,
    })),
  }), [graded]);
  const fix = a?.fix || null;
  const round = useRound({
    texts: fix?.texts || graded0, notes, tasks, round: fix, shown: (n) => graded?.comments[Number(n.item.key)]?.crit === tab,
    update: (fn, texts) => setA((x) => { if (!x) return x; const was = x.fix || { ...newRound(), before: [...(graded?.paragraphs || [])] }; return { ...x, updatedAt: Date.now(), fix: { ...was, ...fn(was), ...(texts ? { texts } : {}) } }; }),
    judge: async (t, before, after, typed) => {
      // Written along the hidden fix (the first-letter hints): solved at once, nothing to ask the AI.
      if (matchesFix(t, typed)) return { solved: true, reply: 'Đã sửa đúng chỗ này.', ask: '' };
      // Vocabulary and grammar have one right fix: not matching it is not solved yet.
      if ((t.crit === 'lr' || t.crit === 'gra') && t.model) return { solved: false, reply: 'Chưa khớp cách sửa. Bấm "Gợi ý chữ cái" để xem chữ cái đầu của từng từ.', ask: '' };
      try { return await postAi<{ solved: boolean; reply: string; ask: string }>('task1-fix', { promptId: a!.promptId, action: 'check', task: { crit: t.crit, label: t.title.slice(0, 100), text: t.item.text.slice(0, 800), how: (t.how || '').slice(0, 400), quote: t.item.quote!.slice(0, 600) }, before, after }); }
      catch (e) { if (e instanceof SignedOutError) toLogin(); throw e; }
    },
    onOpen: (n) => { setGradeError(''); const c = graded?.comments[Number(n.item.key)]; if (c) setTab(c.crit); },
  });
  // A comment about the chart lights its numbers there; bring the chart into view if the column has scrolled past it.
  const marked = round.active !== null ? graded?.comments[Number(round.active)]?.marks : undefined;
  const firstMark = marked?.[0];
  useEffect(() => {
    if (firstMark) document.querySelector('[data-tour="part:' + firstMark.split('.')[0] + '"]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [firstMark, round.active]);
  const gradesLeft = useLeft('task1');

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
    try { const r = await postAi<{ review: Task1Review }>('task1-review', { promptId: prompt.id, paragraphs: paras }); round.close(); setTab('ta'); upd({ essay, review: r.review, fix: null }); refreshAllowance(); }
    catch (e) { if (e instanceof SignedOutError) { toLogin(); return; } setGradeError(aiErrorText(e)); }
    setGrading(false); setReading(null);
  };
  const writing = a.step === 'write';
  const labels = graded ? labelsOf(mode, a.essay, sections, graded.paragraphs.length) : [];
  /** The report as the student sees it now: the rewrites in place, and whatever they typed. */
  const paraIds = Object.keys(graded0), shownParas = paraIds.map((id) => (round.typed.texts[id] || '').trim());
  const touched = !!graded && shownParas.some((t, i) => t !== graded.paragraphs[i].trim());
  /** "Chấm lại": the report as it reads now is re-scored against the last grading. */
  const resubmitFix = async () => {
    if (!graded || grading || !shownParas.some(Boolean)) return;
    const edits = fix?.edits || {}, at = round.typed.at;
    // A paragraph the student emptied is gone, and the ones after it move up.
    const kept = paraIds.filter((_, i) => shownParas[i]), paras = shownParas.filter(Boolean);
    round.close(); setGrading(true); setGradeError(''); setReading(paras);
    try {
      const done = tasks.filter((t) => round.done(t.item.key) || (edits[t.item.key] || '').trim()).slice(0, 12)
        .map((t) => ({ label: t.title, crit: t.crit, text: t.item.text.replace(/\*\*/g, '').slice(0, 600), solved: round.done(t.item.key) }));
      const why = Object.fromEntries((['ta', 'cc', 'lr', 'gra'] as const).map((k) => [k, [graded.criteria?.[k]?.why, graded.criteria?.[k]?.gap].filter(Boolean).join(' ').replace(/\*\*/g, '')]));
      const prev = { ta: graded.scores.ta, cc: graded.scores.cc, lr: graded.scores.lr, gra: graded.scores.gra };
      const r = await postAi<{ scores: Task1Review['scores']; notes: { criterion: Task1Crit; text: string }[] }>('task1-fix', { promptId: prompt.id, action: 'rescore', prev, why, tasks: done, before: fix?.before || graded.paragraphs, after: paras });
      // Comments that were fixed are done with; the rest stay with their words, wherever those are now.
      const comments = graded.comments.flatMap((c, k) => {
        const key = String(k), spot = at[addedKey(key)] || at[key];
        if (!c.quote) return kept.includes(String(c.section)) ? [{ ...c, section: kept.indexOf(String(c.section)) + 1 }] : [];
        return round.done(key) || (edits[key] || '').trim() || !spot || !kept.includes(spot.id) || !(round.typed.texts[spot.id] || '').includes(spot.quote) ? [] : [{ ...c, quote: spot.quote, section: kept.indexOf(spot.id) + 1 }];
      });
      // Khung bài follows the paragraphs too.
      const sk = graded.skeleton, skeleton = Array.isArray(sk?.bodies) ? { ...sk, bodies: sk.bodies.filter((b) => kept.includes(String(b.section))).map((b) => ({ ...b, section: kept.indexOf(String(b.section)) + 1 })) } : null;
      setTab('ta');
      setA((x) => x && ({ ...x, updatedAt: Date.now(), essay: writeBack(mode, x.essay, sections.map((t) => t.id), shownParas), review: { ...graded, scores: r.scores, comments, paragraphs: paras, ...(skeleton ? { skeleton } : {}), rescore: { notes: r.notes } }, prevScores: graded.scores, fix: null }));
    } catch (e) { if (e instanceof SignedOutError) { toLogin(); return; } setGradeError(aiErrorText(e)); }
    setGrading(false); setReading(null);
  };
  const saveLabel = save === 'failed' ? 'Chưa lưu được · thử lại' : unsaved ? 'Đang lưu…' : 'Đã lưu';

  return (
    <div style={{ height: '100%', background: '#fff', display: 'flex', flexDirection: 'column' }}>
      {/* Saving is silent; only a failed save shows, with a retry. */}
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
            {writing && a.review && grading && <span role="status" style={{ fontSize: 13, fontWeight: 500, color: CL.ink5 }}>Đang chấm lại…</span>}
            {writing && a.review && !grading && (tasks.length || touched ? <>
              {tasks.length > 0 && <span style={{ fontSize: 12.5, color: CL.ink5, marginRight: 4 }}>Đã sửa <b style={{ color: CL.ink }}>{round.solvedN}</b> / {tasks.length}</span>}
              {/* The Pro look (Pro accounts) only styles a live button: until something is changed it stays the plain blue, faded. */}
              {(touched || round.solvedN > 0) && !round.checking ? <ProBeam><button type="button" className="cl-btn cl-primary" onClick={() => (tasks.length ? resubmitFix() : submit(shownParas))} style={primary}>Chấm lại</button></ProBeam>
                : <button type="button" className="cl-btn cl-primary" disabled style={{ ...primary, opacity: 0.45 }}>Chấm lại</button>}
            </> : <button type="button" className="cl-btn cl-primary" onClick={() => { round.close(); upd({ review: null, fix: null, prevScores: null }); }} style={primary}>Viết lại</button>)}
          </div>
        </div>
        {writing && !a.review && !grading && <LimitCard kind="task1" style={{ marginBottom: 12 }} />}

        <main style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: writing ? (a.review || reading ? '360px minmax(0, 1fr) 380px' : '360px minmax(0, 1fr) 330px') : 'minmax(0, 1fr) 520px', gap: 16 }}>
          <section style={{ minHeight: 0, overflowY: 'auto', borderRadius: 12, border: '1px solid ' + CL.border, background: '#fff', padding: writing ? '16px' : '18px 20px 24px', display: 'flex', flexDirection: 'column', gap: writing ? 16 : 28 }}>
            <div style={{ border: '1px solid ' + CL.ink3, padding: '10px 13px' }}><p style={{ margin: 0, fontSize: 12.5, fontWeight: 600, fontStyle: 'italic', lineHeight: 1.55, color: '#20252D' }}>{prompt.text}</p></div>
            <Charts prompt={prompt} act={act} compact={writing} />
            {writing && free && !graded && <FreeNotes essay={a.essay} setEssay={setEssay} />}
            {writing && graded && <GradedOutline review={graded} labels={labels} />}
          </section>

          {chooseStep && set && d && <ChoosePanel prompt={prompt} set={set} d={d} st={st} update={updChoose} step={chooseStep} item={curItem} setItem={setItem} focus={focus} setFocus={setFocus} />}
          {chooseStep && !set && <aside style={{ borderRadius: 12, border: '1px solid ' + CL.border, padding: 18, fontSize: 13.5, color: CL.ink6 }}>Đề này chưa có câu hỏi cho phần hướng dẫn. Bạn có thể chọn Tự viết ở thư viện đề.</aside>}
          {writing && reading && <ReadingEssay paragraphs={reading} labels={labelsOf(mode, a.essay, sections, reading.length)} />}
          {writing && graded && !reading && <GradedEssay count={paraIds.length} labels={labels} words={shownParas.join(' ').split(/\s+/).filter(Boolean).length} hint={tasks.length ? roundHint(round.typing, 'bài') : ''} text={(id, label) => round.text(id, label, 27)} />}
          {writing && !graded && !reading && !free && <GuidedColumn prompt={prompt} request={planRequest} sections={sections} essay={a.essay} setEssay={setEssay} />}
          {writing && !graded && !reading && free && <FreeColumn essay={a.essay} setEssay={setEssay} />}
          {writing && graded && !reading && <ReviewPanel review={graded} tab={tab} setTab={(t) => { setTab(t); round.close(); }} prev={a.prevScores || null} cards={round.cards((n) => labels[Number(n.item.sectionId) - 1] || 'Đoạn ' + n.item.sectionId)} />}
          {writing && reading && <aside className="cl-scroll" style={{ minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14, padding: '2px 2px 4px' }}><ReviewBone phases={graded ? ['Đang đọc bài đã sửa', 'Đang so với lần chấm trước', 'Đang chấm lại'] : ['Đang đọc bài', 'Đang đối chiếu số liệu', 'Đang chấm từng tiêu chí', 'Đang viết nhận xét']} /></aside>}
          {writing && !graded && !reading && <SideColumn />}
        </main>
      </div>
    </div>
  );
}
