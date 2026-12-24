'use client';

import Link from 'next/link';
import { Checkbox } from '@/components/ui/checkbox/checkbox';
import { Pagination } from '@/components/ui/pagination/pagination';
import { chainsOfMacro, findGroup, MACRO_GROUPS, SECTION_LABEL, type MacroGroup, type Section } from '@/content/macros';
import { findPrompt, TOPIC_ILLUSTRATION, TOPICS_TASK2, type Topic } from '@/content/prompts';
import { BoughtNote } from '../pro/BoughtNote';
import { useDrillAccess } from './access';
import { sentenceParts, STATEMENTS, type Statement, type StatementKind } from '@/content/statements';
import { Filter } from '../library/PromptLibrary';
import { RandomCard } from '../library/RandomCard';
import { FilterFold } from '@/features/task2/essay/PhoneFold';
import { kindChip } from './kind';
import { MacroChip } from './MacroRun';

const PAGE = 20;
export const KINDS: StatementKind[] = ['cause', 'impact', 'solution'];
/** The type filter's icons, from /icons/filters: a question mark for causes, a chart for impacts, a light bulb for solutions. */
export const KIND_ICON: Record<string, string> = { cause: 'two-part-question', impact: 'positive-or-negative-development', solution: 'causes-problems-and-solutions' };
export const topicOf = (s: Statement) => findPrompt(s.promptId)?.topic as Topic | undefined;
/** Only the topics some statement belongs to, in the library's order. */
const TOPICS = TOPICS_TASK2.filter((t) => STATEMENTS.some((s) => topicOf(s) === t));
const SECTIONS: Section[] = ['A', 'B', 'C'];
/** Each section of missbacxiu's macros shown with the icon of the type it practises, and a picture on its rows. */
const SECTION_ICON: Record<Section, string> = { A: 'two-part-question', B: 'positive-or-negative-development', C: 'causes-problems-and-solutions' };
const SECTION_ART: Record<Section, string> = { A: 'man-sitting-on-question-mark-and-thinking', B: 'strategy-planning-and-the-cascading-effects-of-decisions', C: 'man-coming-up-with-innovative-idea' };

const FilterIcon = ({ src }: { src: string }) => <img src={src} alt="" width={24} height={24} draggable={false} style={{ flexShrink: 0 }} />; // eslint-disable-line @next/next/no-img-element
const filterText: React.CSSProperties = { fontFamily: 'var(--font-sans)', fontSize: 15, fontWeight: 500, color: 'rgba(44,51,56,0.8)', lineHeight: 1.3 };

/**
 * "Tài liệu": missbacxiu's macros, with A / B / C under it. `src` holds the sections ticked; ticking missbacxiu ticks
 * all three. With any ticked, only her macros show; with none, her macros and the app's own statements.
 */
function SourceFilter({ src, setSrc, sections }: { src: string[]; setSrc: (v: string[]) => void; sections: Section[] }) {
  const mine = sections.filter((x) => src.includes(x));
  const flip = (v: string) => setSrc(src.includes(v) ? src.filter((x) => x !== v) : [...src, v]);
  return (
    <fieldset style={{ marginBottom: 32, border: 'none', padding: 0, minWidth: 0 }}>
      <legend style={{ fontFamily: 'var(--font-sans)', fontSize: 18, fontWeight: 600, color: '#171717', marginBottom: 20, padding: 0 }}>Tài liệu</legend>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Checkbox isSelected={mine.length === sections.length} isIndeterminate={mine.length > 0 && mine.length < sections.length} onChange={() => setSrc(mine.length === sections.length ? src.filter((x) => !sections.includes(x as Section)) : [...new Set([...src, ...sections])])} className="items-center">
          <span className="flex items-center gap-3"><FilterIcon src="/icons/cafe.png" /><span style={filterText}>missbacxiu</span></span>
        </Checkbox>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, paddingLeft: 28 }}>
          {sections.map((x) => (
            <Checkbox key={x} isSelected={src.includes(x)} onChange={() => flip(x)} className="items-center">
              <span className="flex items-center gap-3"><FilterIcon src={'/icons/filters/' + SECTION_ICON[x] + '.png'} /><span style={filterText}>{x} · {SECTION_LABEL[x]}</span></span>
            </Checkbox>
          ))}
        </div>
      </div>
    </fieldset>
  );
}

/** The statement with its starting point in green and its ending point in red, as the drill shows it. */
export function Sentence({ s }: { s: Statement }) {
  return (
    <>
      {sentenceParts(s.sentence).map((p, k) => (
        <span key={k} style={p.mark === 'start' ? { color: '#2D6E1E' } : p.mark === 'end' ? { color: '#B33A1A' } : undefined}>{p.text}</span>
      ))}
    </>
  );
}

/**
 * Phát triển ý, before a statement is picked: missbacxiu's macros (one row each, opening that macro's run) and every
 * statement, in the layout of the prompt library (Luyện viết), with Tài liệu / topic / progress filters, "Câu ngẫu
 * nhiên" (a random one from the filtered list, with the reel) and one row per statement.
 * `onOpen` gets the statement and the filtered list (what "Câu tiếp" goes on to); `onRandom` gets the filtered list.
 */
/** `macro`: a macro opened from its row; the list then shows that macro's chains, in her order. */
export interface LibraryView { src: string[]; topics: string[]; status: string[]; page: number; macro?: string }
export const EMPTY_VIEW: LibraryView = { src: [], topics: [], status: [], page: 0 };
const STATUS = ['todo', 'done'];
const STATUS_LABEL: Record<string, string> = { todo: 'Chưa làm', done: 'Đã làm' };
/** The progress filter has no icons. */
const STATUS_ICON: Record<string, string> = { todo: '', done: '' };

/**
 * `view`/`setView`: the filters and page, kept by the drill so "Thư viện" comes back to the same list. `done`: the
 * statements the student has finished (✓ on their rows, and the Tiến độ filter).
 */
export function StatementLibrary({ view, setView, done, onOpen, onRandom, times, onMacro }: { view: LibraryView; setView: (v: LibraryView | ((v: LibraryView) => LibraryView)) => void; done: ReadonlySet<string>; onOpen: (s: Statement, pool: Statement[]) => void; onRandom: (pool: Statement[]) => void; times: Readonly<Record<string, number>>; onMacro: (code: string, from?: number) => void }) {
  const access = useDrillAccess();
  const { src, topics, status, page } = view;
  const openMacro = view.macro ? findGroup(view.macro) : null;
  const setPage = (n: number) => setView({ ...view, page: n });
  const toggle = (key: 'topics' | 'status', v: string) => { const arr = view[key]; setView({ ...view, macro: undefined, [key]: arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v], page: 0 }); };
  const doneOf = (m: MacroGroup) => chainsOfMacro(m.code).filter((c) => done.has(c.id)).length;
  // Her macros have no topic of the app's, so picking a topic shows only the app's statements.
  const macros = topics.length ? [] : MACRO_GROUPS.filter((m) => (!src.length || src.includes(m.section)) && (!status.length || status.includes(doneOf(m) === chainsOfMacro(m.code).length ? 'done' : 'todo')));
  const statements = src.length ? [] : STATEMENTS.filter((s) => (!topics.length || topics.includes(topicOf(s) || '')) && (!status.length || status.includes(done.has(s.id) ? 'done' : 'todo')));
  const items: ({ m: MacroGroup } | { s: Statement })[] = openMacro ? chainsOfMacro(openMacro.code).map((s) => ({ s })) : [...macros.map((m) => ({ m })), ...statements.map((s) => ({ s }))];
  /** "Câu ngẫu nhiên" draws from the statements and every chain of the macros listed. */
  const lockedStatement = (s: Statement) => { const mac = (s as { macro?: string }).macro; return mac ? !access.macro(mac) : !access.own; };
  const pool: Statement[] = [...macros.filter((m) => access.macro(m.code)).flatMap((m) => chainsOfMacro(m.code)), ...(access.own ? statements : [])];
  const filtered = statements;
  const pages = Math.ceil(items.length / PAGE);
  const pager = (className: string) => <Pagination className={className} previousLabel="Trang trước" nextLabel="Trang sau" aria-label="Chọn trang" page={page + 1} totalPages={pages} onChange={(n) => { setPage(n - 1); document.querySelector('main')?.scrollTo({ top: 0 }); }} />;

  return (
    // Scrolls on its own: a few px of padding so the cards' outline (drawn just outside them) isn't cut at the edges.
    <div className="co-rise" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '2px 4px 24px 2px' }}>
      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 24, marginBottom: 24 }}>
        <div style={{ width: 96, height: 96, borderRadius: 12, background: '#FFF0EB', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <img src="/illustrations/man-sitting-on-question-mark-and-thinking.svg" style={{ width: 84, height: 84, objectFit: 'contain', mixBlendMode: 'multiply' }} alt="" />
        </div>
        <h1 style={{ fontFamily: 'var(--font-sans)', fontSize: 32, fontWeight: 600, letterSpacing: '-0.01em', color: '#171717', margin: 0 }}>Phát triển ý</h1>
      </div>

      <div style={{ borderBottom: '1px solid rgba(0,0,0,0.1)', marginBottom: 24 }} />

      <div className="pl-grid" style={{ display: 'flex', alignItems: 'flex-start', gap: 32 }}>
        <aside className="cl-scroll" style={{ width: 260, flexShrink: 0, position: 'sticky', top: 0, alignSelf: 'flex-start' }}>
          <FilterFold>
            <SourceFilter sections={SECTIONS} src={src} setSrc={(v) => setView({ ...view, macro: undefined, src: v, page: 0 })} />
            <div style={{ height: 1, background: 'rgba(0,0,0,0.05)', marginBottom: 32 }} />
            <Filter title="Chủ đề" options={TOPICS} selected={topics} onToggle={(v) => toggle('topics', v)} />
            <div style={{ height: 1, background: 'rgba(0,0,0,0.05)', marginBottom: 32 }} />
            <Filter title="Tiến độ" options={STATUS} labels={STATUS_LABEL} icons={STATUS_ICON} selected={status} onToggle={(v) => toggle('status', v)} />
          </FilterFold>
        </aside>
        <div style={{ flex: 1, minWidth: 0, width: '100%', display: 'flex', flexDirection: 'column', gap: 12 }}>
          {!access.docs && <BoughtNote style={{ margin: 0, maxWidth: 'none', textAlign: 'left' }} />}
          {items.length > 0 ? (
            <>
              {openMacro
                ? <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '0 0 4px', flexWrap: 'wrap' }}>
                    <button type="button" onClick={() => setView({ ...view, macro: undefined, page: 0 })} style={{ border: 'none', background: 'none', padding: 0, cursor: 'pointer', font: 'inherit', fontSize: 13, color: '#737373', textDecoration: 'underline' }}>Tất cả macro</button>
                    <MacroChip m={openMacro} size={11.5} />
                    <span style={{ fontFamily: 'var(--font-sans)', fontSize: 13, color: '#737373' }}>{openMacro.title} · {items.length} mạch</span>
                  </div>
                : <p style={{ fontFamily: 'var(--font-sans)', fontSize: 13, color: '#737373', margin: '0 0 4px' }}>{[macros.length && `${macros.length} macro`, filtered.length && `${filtered.length} câu`].filter(Boolean).join(' · ')}</p>}
              {pages > 1 && pager('mb-1')}
              {!openMacro && <RandomCard label="Câu ngẫu nhiên" onClick={() => onRandom(pool)} />}
              {items.slice(page * PAGE, (page + 1) * PAGE).map((it, at) => {
                if ('m' in it) return <MacroRow key={it.m.code} m={it.m} tour={at === 0 ? 'statement-card' : undefined} locked={!access.macro(it.m.code)} done={doneOf(it.m)} onOpen={() => setView({ ...view, macro: it.m.code, page: 0 })} />;
                const s = it.s;
                const chip = kindChip(s), topic = topicOf(s), locked = lockedStatement(s);
                return (
                  <Card key={s.id} as={locked ? 'div' : 'button'} aria-label={locked ? 'Đang khoá' : undefined} onClick={locked ? undefined : () => (openMacro ? onMacro(openMacro.code, page * PAGE + at) : onOpen(s, filtered))} className="pl-card" style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 10, width: '100%', textAlign: 'left', font: 'inherit', color: '#171717', cursor: locked ? 'default' : 'pointer', border: 'none', borderRadius: 12, background: '#fff', boxShadow: '0 0 0 1px rgba(0,0,0,0.1), 0 1px 2px rgba(0,0,0,0.05)' }}>
                    <div style={{ width: 84, height: 84, borderRadius: 8, background: '#F5F5F5', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: locked ? 0.55 : 1 }}>
                      {topic && <img src={'/illustrations/' + TOPIC_ILLUSTRATION[topic] + '.svg'} alt="" style={{ width: 70, height: 70, objectFit: 'contain', mixBlendMode: 'multiply' }} />}
                    </div>
                    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6, opacity: locked ? 0.55 : 1 }}>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <span style={{ borderRadius: 4, background: chip.bg, padding: '2px 7px', fontSize: 11.5, fontWeight: 600, color: chip.fg }}>{chip.label}</span>
                        {topic && <span style={{ borderRadius: 4, background: '#EDF7EA', padding: '2px 7px', fontSize: 11.5, fontWeight: 600, color: '#167A59' }}>{topic}</span>}
                      </div>
                      <p style={{ fontFamily: 'var(--font-sans)', fontSize: 14, fontWeight: 500, lineHeight: 1.5, margin: 0 }}><Sentence s={s} /></p>
                    </div>
                    {locked ? <Upgrade /> : times[s.id] > 0
                      ? <span style={{ flexShrink: 0, marginRight: 8, borderRadius: 8, background: '#EDF7EA', padding: '4px 10px', fontSize: 13, fontWeight: 600, color: '#2D6E1E', whiteSpace: 'nowrap' }}>✓ {times[s.id]} lần</span>
                      : done.has(s.id) && <span aria-label="Đã làm" style={{ flexShrink: 0, width: 24, marginRight: 8, textAlign: 'center', fontSize: 15, fontWeight: 700, color: '#2D6E1E' }}>✓</span>}
                  </Card>
                );
              })}
              {pages > 1 && pager('mt-5')}
            </>
          ) : (
            <div style={{ borderRadius: 10, border: '1px dashed #E5E5E5', padding: '48px 24px', textAlign: 'center' }}>
              <p style={{ fontFamily: 'var(--font-sans)', fontSize: 15, fontWeight: 600, color: '#171717', margin: 0 }}>Không có câu nào khớp bộ lọc</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** One of missbacxiu's macros: its code, how many chains, its title, and how many of them the student has done. */
function MacroRow({ m, done, onOpen, locked, tour }: { m: MacroGroup; done: number; onOpen: () => void; locked: boolean; tour?: string }) {
  const total = chainsOfMacro(m.code).length;
  return (
    <Card as={locked ? 'div' : 'button'} data-tour={locked ? undefined : tour} aria-label={locked ? 'Đang khoá' : undefined} onClick={locked ? undefined : onOpen} className="pl-card" style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 10, width: '100%', textAlign: 'left', font: 'inherit', color: '#171717', cursor: locked ? 'default' : 'pointer', border: 'none', borderRadius: 12, background: '#fff', boxShadow: '0 0 0 1px rgba(0,0,0,0.1), 0 1px 2px rgba(0,0,0,0.05)' }}>
      <div style={{ width: 84, height: 84, borderRadius: 8, background: '#F5F5F5', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: locked ? 0.55 : 1 }}>
        <img src={'/illustrations/' + SECTION_ART[m.section] + '.svg'} alt="" style={{ width: 70, height: 70, objectFit: 'contain', mixBlendMode: 'multiply' }} />
      </div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6, opacity: locked ? 0.55 : 1 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <MacroChip m={m} size={11.5} />
          <span style={{ borderRadius: 4, background: '#F5F5F5', padding: '2px 7px', fontSize: 11.5, fontWeight: 600, color: '#525252' }}>{total} mạch</span>
        </div>
        <p style={{ fontFamily: 'var(--font-sans)', fontSize: 14, fontWeight: 500, lineHeight: 1.5, margin: 0 }}>{m.title}</p>
      </div>
      {locked ? <Upgrade /> : done >= total
        ? <span aria-label="Đã làm" style={{ flexShrink: 0, width: 24, marginRight: 8, textAlign: 'center', fontSize: 15, fontWeight: 700, color: '#2D6E1E' }}>✓</span>
        : done > 0 && <span style={{ flexShrink: 0, marginRight: 8, fontSize: 13, fontWeight: 600, color: '#737373', fontVariantNumeric: 'tabular-nums' }}>{done}/{total}</span>}
    </Card>
  );
}

/** A card that is a button while open and a plain box when locked (a locked one may hold the Pro link, and a link can't sit inside a button). */
function Card({ as, children, ...rest }: { as: 'button' | 'div'; 'data-tour'?: string } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'type'>) {
  return as === 'button' ? <button type="button" {...rest}>{children}</button> : <div {...(rest as unknown as React.HTMLAttributes<HTMLDivElement>)}>{children}</div>;
}

/** On the app's own statements, which Pro opens. */
function Upgrade() {
  return (
    <span className="pro-fill" style={{ flexShrink: 0, marginRight: 8, borderRadius: 8, display: 'inline-flex' }}>
      <Link href="/pricing" style={{ display: 'inline-flex', alignItems: 'center', height: 34, padding: '0 14px', borderRadius: 8, fontSize: 13, fontWeight: 600, color: '#fff' }}>Nâng cấp Pro</Link>
    </span>
  );
}
