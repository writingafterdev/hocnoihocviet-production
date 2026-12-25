'use client';

import { Volume2, VolumeX } from 'lucide-react';
import { useLeft } from '../pro/allowance';
import { LimitCard } from '../pro/LimitCard';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { sfx } from '@/lib/sfx';
import { WorkspaceHeader } from '@/components/shell/BrandHeader';
import { chainsOfMacro, drillPrompt, findDrillStatement } from '@/content/drill';
import { chartOf, findGroup, firstGroupOfChart } from '@/content/macros';
import { sentenceParts, plainSentence, STATEMENTS, type Statement } from '@/content/statements';
import { toast } from '@/components/ui/toast';
import { CL } from '@/core/chain/constants';
import { ClIcon, ClLabel, toolbarBtn } from '@/features/shared/chain/primitives';
import { ChainEditor, noteDelay } from '@/features/task2/chain-coach/ChainEditor';
import { NoteCard } from '@/features/task2/chain-coach/NotesPanel';
import { CoachGrid, SidePanel, useSheet } from '@/features/task2/chain-coach/CoachGrid';
import { isPhone } from '@/lib/phone';
import { TranslatorChat } from '@/features/task2/chain-coach/TranslatorChat';
import { checkedSteps, noteKey, place, useCoach } from '@/features/task2/chain-coach/useCoach';
import { DrillParagraph, type ParagraphDraft } from './DrillParagraph';
import { kindChip } from './kind';
import { useDrillAccess } from './access';
import { Guide } from '@/features/guide/store';
import { EMPTY_VIEW, StatementLibrary, type LibraryView } from './StatementLibrary';
import { useStepHelp } from './StepHelp';
import { primaryBtn } from '@/features/task2/chain-coach/ui';
import { ProBeam } from '@/components/ui/pro-beam';
import { ENDS } from '@/features/task2/chain-coach/ends';
import { Sentence, sentenceStyle } from './Sentence';
import { useDrillSave } from './useDrillSave';
import { useDrillSounds } from './useDrillSounds';
import { listAttempts, saveAttempt } from '@/core/drill/attempts';
import { MacroChip, RunDone, RunProgress } from './MacroRun';
import { track } from '@/lib/track';

const shuffle = <T,>(xs: T[]) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const ROLL_MS = 1900;

interface Reel { items: string[]; target: Statement; startH: number; endH: number; h: number; settled: boolean }

/**
 * "Phát triển ý": a ready-made statement, picked in the library (or "Câu ngẫu nhiên"), with its two ends given; the
 * student writes the middle, checks it, then moves on. "Đổi câu" / "Câu tiếp" spin the statement like a reel and land on another one.
 * A statement whose mạch ý passes Kiểm tra is saved as finished (✓ in the library).
 *
 * A macro of missbacxiu's (from its row in the library, or "Luyện A1" on the Input page: /prove?m=A1) is a run: its
 * chains in her order, a progress bar, her own chain after each Kiểm tra, "Mạch tiếp theo", then "Chúc mừng bạn!" and
 * the next macro.
 */
export function ProveDrill() {
  const [deck, setDeck] = useState<Statement[] | null>(null);
  /** The library's filters and page, kept while a statement is open so "Thư viện" returns to the same list. */
  const [view, setView] = useState<LibraryView>(EMPTY_VIEW);
  /** Statements this student has finished (saved to their account): ✓ in the library. */
  const [done, setDone] = useState<Set<string>>(new Set());
  /** How many times each statement's mạch ý passed Kiểm tra ("✓ 2 lần" on its row). */
  const [times, setTimes] = useState<Record<string, number>>({});
  // Read again each time the library is shown, so a chain just finished is counted.
  const inLibrary = !deck;
  useEffect(() => {
    if (!inLibrary) return;
    fetch('/api/drill/done', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((d: { ids?: string[] } | null) => { if (d?.ids) setDone(new Set(d.ids)); }).catch(() => {});
    listAttempts().then((r) => {
      const t: Record<string, number> = {};
      if (r !== 'signed-out') for (const a of r) t[a.statementId] = (t[a.statementId] || 0) + 1;
      setTimes(t);
    }).catch(() => {});
  }, [inLibrary]);
  /** The macro being practised as a run (its code), and whether its last chain is done. */
  const [run, setRun] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [i, setI] = useState(0);
  const [steps, setSteps] = useState<string[]>(['']);
  const [active, setActive] = useState<number | null>(null);
  const [chat, setChat] = useState(() => !isPhone());
  // On a phone "Kiểm tra" sits in the top bar, where the keyboard and the "Gợi ý" card don't cover it.
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const read = () => setPhone(isPhone());
    read();
    window.addEventListener('resize', read);
    return () => window.removeEventListener('resize', read);
  }, []);
  const closing = useSheet(chat);
  /** "Viết mạch ý này thành một đoạn văn": the paragraph screen, written alone or guided. */
  const [para, setPara] = useState<'free' | 'guided' | null>(null);
  /** Paragraphs in progress, per statement, chain and way of writing: going back to the chain and returning resumes them. */
  const drafts = useRef(new Map<string, ParagraphDraft>());
  const [reel, setReel] = useState<Reel | null>(null);
  const [landed, setLanded] = useState(0);
  const sentenceRef = useRef<HTMLParagraphElement>(null);
  const reelRef = useRef<HTMLDivElement>(null);

  // The deck is shuffled when a kind is picked (in the browser only), so server and client renders agree.
  const s = deck && deck.length ? deck[i % deck.length] : null;
  const prompt = s ? drillPrompt(s.promptId) : null;
  const coach = useCoach(s?.promptId || '', { kind: s?.kind || 'impact', tone: s?.tone || null, start: s?.start || '', end: s?.end || '', steps, sentence: s ? plainSentence(s.sentence) : '', stakeholder: s?.stakeholder }, undefined, undefined, (split) => setSteps([...split, '']));
  const rolling = !!reel;
  /** Per-step help: vocabulary when asked, then a rewording panel and the next question after each Enter. */
  const help = useStepHelp(s?.promptId || '', { kind: s?.kind || 'impact', tone: s?.tone || null, start: s?.start || '', end: s?.end || '', stakeholder: s?.stakeholder }, steps, s?.ask || '', 2);
  useEffect(() => { if (coach.error) toast.error(coach.error); }, [coach.error]);
  // The first Kiểm tra of a mạch ý takes one of the week's new mạch ý; a recheck doesn't.
  // A box of the Thử thách is on the house (the server counts it there), so the free plan's weekly mạch ý running out doesn't stop it.
  const inChallenge = useSearchParams().get('c') === '1';
  const chainOut = useLeft('chain') === 0 && !coach.result && !inChallenge;

  const { sound, toggleSound } = useDrillSounds(steps.length, coach.hint);
  useEffect(() => {
    if (!coach.result || !coach.fresh) return;
    if (coach.result.placed.length === 0) sfx.success(); else sfx.note();
    // Notes take the side panel (the translator stays one click away).
    if (coach.result.notes.length) setChat(false);
  }, [coach.result?.snap]); // eslint-disable-line react-hooks/exhaustive-deps
  // The last check left nothing open: the chain is clean now.
  const cleanNow = !!coach.result && coach.fresh && coach.result.placed.length === 0;
  useEffect(() => { if (cleanNow) sfx.success(); }, [cleanNow]);

  const land = (k: number) => {
    setI(k); setSteps(['']); setActive(null); setReel(null); setPara(null); setLanded((n) => n + 1);
    sfx.pop();
    coach.reset();
    track('drill_open', { run: !!run });
  };

  /** "Câu ngẫu nhiên" in the library: shuffle the filtered statements and spin the reel onto the first. */
  const choose = (filtered: Statement[]) => {
    if (rolling || !filtered.length) return;
    const pool = shuffle(filtered);
    const target = pool[0];
    setDeck(pool); setI(0); setSteps(['']); setActive(null); coach.reset();
    sfx.roll(ROLL_MS);
    if (reducedMotion()) { setLanded((n) => n + 1); return; }
    const others = shuffle(STATEMENTS.filter((x) => x.id !== target.id)).slice(0, 8).map((x) => plainSentence(x.sentence));
    setReel({ items: others, target, startH: 0, endH: 0, h: 64, settled: false });
    setTimeout(() => setReel((r) => (r ? { ...r, settled: true } : r)), ROLL_MS * 0.72);
    setTimeout(() => land(0), ROLL_MS + 250);
  };
  /** A statement picked in the library: it opens at once; "Câu tiếp" then goes through the rest of the filtered list. */
  const open = (target: Statement, filtered: Statement[]) => {
    if (rolling) return;
    setDeck([target, ...shuffle(filtered.filter((x) => x.id !== target.id))]);
    land(0);
  };
  /** A macro's run: its chains in her order, from the first. */
  const startRun = (code: string, from = 0) => {
    if (rolling) return;
    const chains = chainsOfMacro(code);
    if (!chains.length) return;
    setRun(code); setFinished(false); setDeck(chains); land(Math.min(from, chains.length - 1));
  };
  /** Back to the library, or (from a macro's run) to the library showing that macro's chains. */
  const backToPick = (toMacro = true) => { if (rolling) return; setView((v) => ({ ...v, macro: toMacro && run ? run : undefined, page: 0 })); setRun(null); setFinished(false); setDeck(null); setI(0); setSteps(['']); setActive(null); coach.reset(); };

  /** Spin to the next statement: other statements slide past, slow down, and the new one eases into place. */
  /** "Câu tiếp" on the paragraph screen: back to the drill, then spin to the next statement once it's on screen. */
  const nextAfter = useRef(false);
  useEffect(() => { if (!para && nextAfter.current) { nextAfter.current = false; next(); } }, [para]); // eslint-disable-line react-hooks/exhaustive-deps
  /** "Câu tiếp" / "Mạch tiếp theo": the next statement; in a run, after its last chain, the congratulations. */
  const lastOfRun = !!run && !!deck && i + 1 >= deck.length;
  const next = () => {
    if (lastOfRun) { track('drill_run_done'); setFinished(true); setPara(null); sfx.success(); return; }
    track('drill_next');
    go();
  };
  const go = () => {
    if (!deck || !s || rolling) return;
    const k = i + 1, target = deck[k % deck.length];
    coach.reset(); setActive(null);
    sfx.roll(ROLL_MS);
    const el = sentenceRef.current;
    if (!el || reducedMotion()) { land(k); return; }
    const startH = el.getBoundingClientRect().height;
    // Measure the new sentence at the same width, so the window eases to its height before the swap.
    const probe = el.cloneNode(false) as HTMLElement;
    probe.style.cssText += ';position:absolute;visibility:hidden;width:' + el.getBoundingClientRect().width + 'px';
    probe.innerHTML = sentenceParts(target.sentence).map((x) => (x.mark ? '<span style="padding:0 4px">' : '<span>') + x.text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c] as string)) + '</span>').join('');
    el.parentElement!.appendChild(probe);
    const endH = probe.getBoundingClientRect().height;
    probe.remove();
    const others = shuffle(STATEMENTS.filter((x) => x.id !== target.id && x.id !== s!.id)).slice(0, 7).map((x) => plainSentence(x.sentence));
    setReel({ items: [plainSentence(s!.sentence), ...others], target, startH, endH, h: Math.max(startH, endH), settled: false });
    setTimeout(() => setReel((r) => (r ? { ...r, settled: true } : r)), ROLL_MS * 0.72);
    setTimeout(() => land(k), ROLL_MS + 250);
  };

  // Run the reel once it is on screen: one continuous curve that speeds up, glides and eases into place.
  useLayoutEffect(() => {
    const el = reelRef.current;
    if (!reel || !el || reel.settled) return;
    // First spin (from the picker) has no sentence on screen yet: measure the target's height, then run.
    if (!reel.endH) { const eh = (el.lastElementChild as HTMLElement).getBoundingClientRect().height; setReel((r) => (r ? { ...r, startH: eh, endH: eh, h: eh } : r)); return; }
    const dist = reel.h * reel.items.length;
    const a = el.animate([
      { transform: 'translateY(0)', filter: 'blur(0px)' },
      { transform: 'translateY(' + -dist * 0.18 + 'px)', filter: 'blur(1.2px)', offset: 0.25 },
      { transform: 'translateY(' + -dist * 0.82 + 'px)', filter: 'blur(0.8px)', offset: 0.7 },
      { transform: 'translateY(' + -dist + 'px)', filter: 'blur(0px)' },
    ], { duration: ROLL_MS, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
    return () => { if (!reelRef.current) a.cancel(); };
  }, [reel?.target.id, reel?.endH]); // eslint-disable-line react-hooks/exhaustive-deps

  const check = () => { setActive(null); coach.runCheck(help.trustedSteps(steps)); };

  const checked = !!coach.result;
  const notes = coach.fresh && coach.result ? coach.result.placed : [];
  const clean = cleanNow;
  // Where a chain ends: checked with notes, or clean.
  useEffect(() => { if (checked) track(clean ? 'drill_clean' : 'drill_notes'); }, [checked, clean]); // eslint-disable-line react-hooks/exhaustive-deps
  /** The check's notes, in the right panel like an essay's comments, kept on the steps the check read (fixed ones crossed off). */
  const liveNotes = coach.result ? place(steps, coach.result.notes, checkedSteps(coach.result.snap)) : [];
  // The right column after a check: the notes, and in a macro run her chain under them (shown even with no notes).
  const showNotes = liveNotes.length > 0 && !rolling && !!s;
  const onReviewed = useDrillSave({ s, landed, coach, clean, steps, markDone: (id) => setDone((d) => new Set(d).add(id)) });
  // "Làm lại câu này" from Mạch ý đã chứng minh: /prove?s=<id> opens that statement straight away. Read through the
  // router (not location.search, which still holds the previous address while a client navigation's effects run).
  const router = useRouter();
  const params = useSearchParams();
  const wanted = params.get('s');
  // Opened from Thử thách (/prove?s=<id>&c=1): the library's shortcuts go, "Hoàn thành" returns to the challenge.
  const challenge = params.get('c') === '1';
  const access = useDrillAccess();
  const finishChallenge = async () => { if (!clean && s) await saveAttempt(s.id, steps.map((x) => x.trim()).filter(Boolean), []); router.push('/challenge'); };
  const wantedMacro = params.get('m');
  const opened = useRef<string | null>(null);
  useEffect(() => {
    const target = wanted ? findDrillStatement(wanted) : null;
    if (!target || opened.current === target.id) return;
    // A link to a chain the account may not practise (outside Thử thách) is ignored; the library shows what is open.
    const mac = (target as { macro?: string }).macro;
    if (!challenge && (mac ? !access.macro(mac) : !access.own)) return;
    opened.current = target.id;
    // One of her macro's chains reopens inside its run (at its place); any other statement opens with the rest of the library.
    const macro = (target as { macro?: string }).macro;
    const at = macro ? chainsOfMacro(macro).findIndex((c) => c.id === target.id) : -1;
    if (macro && at >= 0) startRun(macro, at); else open(target, STATEMENTS);
  }, [wanted]); // eslint-disable-line react-hooks/exhaustive-deps
  // Every chain has its own address (/prove?s=<id>), so a reload (or a shared link) comes back to it; the library is plain /prove.
  const hadDeck = useRef(false);
  useEffect(() => {
    if (s) { hadDeck.current = true; if (wanted !== s.id) { opened.current = s.id; router.replace('/prove?s=' + encodeURIComponent(s.id) + (challenge ? '&c=1' : ''), { scroll: false }); } return; }
    if (!deck && hadDeck.current) { hadDeck.current = false; if (wanted) router.replace('/prove', { scroll: false }); }
  }, [s?.id, !deck]); // eslint-disable-line react-hooks/exhaustive-deps
  // "Luyện A1" on the Input page: /prove?m=A1 shows that macro's chains.
  useEffect(() => {
    const first = wantedMacro ? firstGroupOfChart(wantedMacro) : null;
    if (!first || opened.current === 'm:' + wantedMacro) return;
    opened.current = 'm:' + wantedMacro;
    setView({ ...EMPTY_VIEW, macro: first.code });
    router.replace('/prove', { scroll: false });
  }, [wantedMacro]); // eslint-disable-line react-hooks/exhaustive-deps
  const runMacro = run ? findGroup(run) : null;
  const runChart = run ? chartOf(run) : null;
  const chip = s ? kindChip(s) : null;

  // Kiểm tra until the chain has been checked, then "Kiểm tra lại" while it isn't right yet. In the top bar on a phone, under the chain on a laptop.
  const checkBtn = !checked
    ? <ProBeam><button type="button" data-tour="chain-check" className="cl-btn cl-primary" onClick={check} disabled={!coach.filled || coach.checking || chainOut} style={{ ...primaryBtn, opacity: coach.filled && !coach.checking && !chainOut ? 1 : 0.35 }}>{coach.checking ? (phone ? 'Đang đọc…' : 'Đang kiểm tra…') : 'Kiểm tra'}</button></ProBeam>
    : !clean && <button type="button" className="cl-btn" onClick={check} disabled={coach.fresh || coach.checking || !coach.filled} style={{ ...toolbarBtn(false), color: CL.ink, opacity: coach.fresh || coach.checking ? 0.4 : 1 }}>{coach.checking ? (phone ? 'Đang đọc…' : 'Đang kiểm tra…') : phone ? 'Kiểm lại' : 'Kiểm tra lại'}</button>;

  return (
    <div style={{ height: '100%', background: '#fff', display: 'flex', flexDirection: 'column' }}>
      <WorkspaceHeader />
      <Guide id="statements" on={!deck} />
      <Guide id="drill" on={!!deck && !!s && landed && !rolling && !para && !finished} />
      <Guide id="drill-note" on={showNotes && !chat && !para && !coach.checking} delay={1000} />
      <Guide id="drill-done" on={challenge && clean && !para && !coach.checking} delay={1600} />
      <div className={deck ? 'ws-shell' : undefined} style={{ flex: 1, minHeight: 0, width: '100%', maxWidth: 1560, margin: '0 auto', padding: '24px 32px 24px', display: 'flex', flexDirection: 'column' }}>
        {!deck ? <StatementLibrary view={view} setView={setView} done={done} onOpen={open} onRandom={choose} times={times} onMacro={startRun} />
          : finished && run ? <RunDone code={run} total={deck.length} onNext={startRun} onReread={runChart ? () => router.push('/tai-lieu/' + runChart.code) : undefined} onLibrary={() => backToPick(false)} />
          : para && s && prompt ? <DrillParagraph key={s.id + para} s={s} prompt={prompt} steps={steps} guided={para === 'guided'} onReviewed={onReviewed} onBack={() => setPara(null)} onNext={() => { nextAfter.current = true; setPara(null); }}
          saved={drafts.current.get([s.id, para, ...steps.map((x) => x.trim()).filter(Boolean)].join('|'))}
          onSave={(d) => drafts.current.set([s.id, para, ...steps.map((x) => x.trim()).filter(Boolean)].join('|'), d)} /> : <>
        <div className="tb-row pv-bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, minHeight: 42, paddingBottom: 12 }}>
          <div className="tb-left" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {s && <button type="button" className="cl-btn pv-back" aria-label={challenge ? 'Thử thách' : run ? 'Danh sách mạch' : 'Thư viện'} onClick={() => (challenge ? router.push('/challenge') : backToPick())} disabled={rolling} style={{ ...toolbarBtn(false), opacity: rolling ? 0.5 : 1 }}><span className="ph-only"><ClIcon name="left" size={15} /></span><span className="ph-hide">{challenge ? 'Thử thách' : run ? 'Danh sách mạch' : 'Thư viện'}</span></button>}
            {runMacro && deck
              ? <><MacroChip m={runMacro} /><span className="tb-prog"><RunProgress at={Math.min(i + 1, deck.length)} total={deck.length} /></span></>
              : challenge ? null : <button type="button" className="cl-btn" onClick={() => go()} disabled={rolling || !s} style={{ ...toolbarBtn(false), opacity: rolling || !s ? 0.5 : 1 }}><span className={'co-dice' + (rolling ? ' on' : '')} aria-hidden="true">⟳</span> Đổi câu</button>}
          </div>
          <div className="tb-right tb-stack" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button type="button" className="cl-btn" onClick={toggleSound} aria-pressed={sound} aria-label={sound ? 'Tắt âm thanh' : 'Bật âm thanh'} title={sound ? 'Tắt âm thanh' : 'Bật âm thanh'} style={{ ...toolbarBtn(false), width: 36, padding: 0, color: sound ? CL.ink7 : CL.ink4 }}>{sound ? <Volume2 size={16} strokeWidth={1.75} /> : <VolumeX size={16} strokeWidth={1.75} />}</button>
            <button type="button" className="cl-btn" onClick={() => setChat(!chat)} aria-pressed={chat} style={toolbarBtn(chat)}>Dịch</button>
            {phone && !rolling && checkBtn}
            {(challenge ? clean : checked) && <button type="button" data-tour="chain-done" className="cl-btn cl-primary" onClick={challenge ? finishChallenge : next} disabled={rolling} style={primaryBtn}>{challenge ? 'Hoàn thành' : run ? (lastOfRun ? 'Hoàn thành' : <><span className="ph-only">Tiếp</span><span className="ph-hide">Mạch tiếp theo</span></>) : 'Câu tiếp'}{!challenge && <ClIcon name="right" size={13} />}</button>}
          </div>
        </div>

        {/* Phone: the translator is a sheet from the bottom; the notes after Kiểm tra stay on the page under the chain. */}
        <CoachGrid
          drawer={chat || closing}
          open={chat || (!closing && showNotes)}
          main={
            <main className="co-col" style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
                {s && chip && prompt ? (
                  <>
                    {/* The statement: its own card, always the same height. */}
                    <section key={'st' + s.id} className="pv-state relative px-[34px] py-[22px] max-[700px]:px-[14px] max-[700px]:py-[11px]" style={{ flexShrink: 0, boxSizing: 'border-box', overflow: 'hidden', borderRadius: 12, border: '1px solid ' + CL.border, background: '#fff', display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 10, perspective: 400 }}>
                        <ClLabel>Chứng minh câu này</ClLabel>
                        <span key={s.id} className={landed ? 'co-flip' : ''} style={{ display: 'inline-block', borderRadius: 5, padding: '4px 8px', background: chip.bg, color: chip.fg, fontFamily: CL.sans, fontSize: 12, fontWeight: 500 }}>{chip.label}</span>
                      </span>
                      {reel ? (
                        <div className={'co-reel-win' + (reel.settled ? ' settled' : '')} style={{ height: reel.settled ? reel.endH : reel.startH }}>
                          <div ref={reelRef} style={{ display: 'flex', flexDirection: 'column', willChange: 'transform' }}>
                            {reel.items.map((t, k) => <p key={k} style={{ ...sentenceStyle, height: reel.h, overflow: 'hidden', color: CL.ink4 }}>{t}</p>)}
                            <p style={sentenceStyle}><Sentence s={reel.target} still /></p>
                          </div>
                        </div>
                      ) : (
                        <p key={s.id} ref={sentenceRef} style={sentenceStyle}><Sentence s={s} /></p>
                      )}
                    </section>
                    <section style={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', borderRadius: 12, border: '1px solid ' + CL.border, background: '#fff', overflow: 'hidden' }}>
                    <div key={'b' + s.id} className={'cl-scroll pv-chain' + (landed ? ' co-rise' : '')} style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '20px 32px 16px 34px', opacity: rolling ? 0 : 1, transform: rolling ? 'translateY(6px)' : 'none', transition: 'opacity .5s ease, transform .5s ease' }}>
                      <ChainEditor
                        start={s.start} end={s.end} startLabel={ENDS[s.kind].start + ' · đề cho'} endLabel={ENDS[s.kind].end + ' · đề cho'}
                        steps={steps} setSteps={setSteps}
                        notes={notes} active={active} onPick={setActive}
                        hint={coach.hint} asking={coach.asking} onHint={coach.askHint} onCloseHint={coach.closeHint}
                        checking={coach.checking} clean={clean} hideHint lineScan notesAside
                        check={{ result: coach.result, fresh: coach.fresh, checking: coach.checking }}
                        blockPaste={help.isSamplePaste} onBlockedPaste={() => toast('Không dán được câu mẫu: hãy gõ lại bằng tay.')}
                        stepQuestion={help.stepQuestion} onSubmitStep={help.onSubmitStep} belowStep={help.belowStep}
                      />
                      {coach.locked === 'hint' && <LimitCard kind="hint" style={{ marginTop: 12 }} />}
                      {chainOut && <LimitCard kind="chain" style={{ marginTop: 12 }} />}
                    </div>
                    {/* The bottom of the chain: Kiểm tra where the student finishes writing; once checked, the paragraph comes next. */}
                    {!rolling && (!phone || (checked && !challenge)) && (
                      <div className="pv-foot" style={{ borderTop: '1px solid ' + CL.ink1, background: CL.panel, padding: '12px 22px', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        {checked && !challenge && <>
                          <span style={{ marginRight: 'auto', fontFamily: CL.sans, fontSize: 14, fontWeight: 600, color: CL.ink }}>Viết mạch ý này thành một đoạn văn</span>
                          <button type="button" className="cl-btn" onClick={() => setPara('free')} style={toolbarBtn(false)}>Tự viết</button>
                          <ProBeam><button type="button" className="cl-btn cl-primary" onClick={() => setPara('guided')} style={primaryBtn}>Viết có hướng dẫn</button></ProBeam>
                        </>}
                        {!phone && (!checked ? <span style={{ marginLeft: 'auto' }}>{checkBtn}</span> : checkBtn)}
                      </div>
                    )}
                    </section>
                  </>
                ) : null}
            </main>
          }
          side={
            <>
              <SidePanel on={chat} grow={2}>
                <TranslatorChat onClose={() => setChat(false)} />
              </SidePanel>
              <SidePanel on={showNotes && !chat} grow={2}>
                {showNotes && (
                  <div className="cl-scroll ws-notes" style={{ height: '100%', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, padding: '2px 2px 4px' }}>
                    <button type="button" className="cl-btn ws-sheet-x" onClick={() => setActive(null)} aria-label="Đóng nhận xét"><span aria-hidden="true" />Xong</button>
                    {liveNotes.length > 0 && <ClLabel>{liveNotes.length} nhận xét</ClLabel>}
                    {liveNotes.map((n, k) => {
                      return <NoteCard key={noteKey(n)} tour={k === 0 ? 'chain-note' : undefined} note={n} k={k} on={active === k} faded={false} onPick={() => setActive(active === k ? null : k)} delay={noteDelay(k)} />;
                    })}
                  </div>
                )}
              </SidePanel>
            </>
          }
        />
        </>}
      </div>
    </div>
  );
}
