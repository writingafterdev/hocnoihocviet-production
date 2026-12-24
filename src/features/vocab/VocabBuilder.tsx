'use client';

import { Trash2, Volume2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';

/** The detail card fits the part of the screen below it, so its own scrollbar is always on screen (it follows the page scroll and the window size). */
function fitBelow(el: HTMLElement | null) {
  if (!el) return;
  const fit = () => {
    if (innerWidth <= 980) { el.style.maxHeight = ''; return; }
    el.style.maxHeight = Math.max(240, innerHeight - el.getBoundingClientRect().top - 16) + 'px';
  };
  fit();
  addEventListener('resize', fit);
  document.addEventListener('scroll', fit, true);
  const off = new MutationObserver(() => { if (!el.isConnected) { removeEventListener('resize', fit); document.removeEventListener('scroll', fit, true); off.disconnect(); } });
  off.observe(document.body, { childList: true, subtree: true });
}
import { PageHeader } from '@/components/shell/BrandHeader';
import { toast } from '@/components/ui/toast';
import { Checkbox } from '@/components/ui/checkbox/checkbox';
import { GW_VOCAB_PALETTE, type GuidedSample } from '@/core/essay/guided-data';
import { GuidedWriting } from '@/features/task2/sample-copy/GuidedWriting';
import { GuidedBone } from '@/features/task2/sample-copy/GuidedBone';
import { AI_ERROR_TEXT, aiErrorText, AiRequestError, postAi } from '../shared/ai/request';
import { SignedOutError } from '../attempts/store';
import { topicsFor } from '@/lib/vocab-topics';
import { vocabHref, type VocabSkillId } from '@/core/vocab/nav';
import { takeVocab } from '@/core/vocab/handoff';
import { GROUP_MAX, groupPhrases, VB_SKILLS, type VocabItem, type VocabSkill, type VocabTopic } from '@/core/vocab/data';
import { Chip } from '@/components/ui/badges/chip';
import { SkeletonText } from '@/components/ui/skeleton/skeleton';
import { ProBeam } from '@/components/ui/pro-beam';
import { HCard } from '@/components/ui/h-card';
import { track } from '@/lib/track';
import { Guide } from '@/features/guide/store';

const VB = {
  head: 'var(--ink-50)', border: 'var(--ink-200)', line: 'var(--ink-100)', strong: 'var(--ink-300)',
  ink: 'var(--ink-900)', ink2: 'var(--ink-700)', ink3: 'var(--ink-500)', ink4: 'var(--ink-400)',
  yellow: 'var(--brand-yellow)', yellowSoft: 'var(--brand-yellow-soft)', success: 'var(--semantic-success)',
  sans: 'var(--font-sans)', label: 'var(--font-mono, var(--font-sans))',
};

/** Bold the phrase (or its first word's stem) inside an example sentence. */
function Example({ text, phrase }: { text: string; phrase: string }) {
  const i = text.toLowerCase().indexOf(phrase.toLowerCase());
  const mark: React.CSSProperties = { fontWeight: 500, color: VB.ink, background: '#E3F1DE', borderRadius: 3, padding: '1px 2px', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' };
  if (i >= 0) return <span>{text.slice(0, i)}<b style={mark}>{text.slice(i, i + phrase.length)}</b>{text.slice(i + phrase.length)}</span>;
  const key = phrase.replace(/^(a|an|the|be)\s+/i, '').split(/\s+/)[0].toLowerCase().slice(0, 4);
  return <span>{text.split(/(\s+)/).map((w, k) => (w.toLowerCase().replace(/[^a-z]/g, '').startsWith(key) ? <b key={k} style={mark}>{w}</b> : w))}</span>;
}

const speak = (t: string) => {
  try { const u = new SpeechSynthesisUtterance(t); u.lang = 'en-GB'; u.rate = 0.9; window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); } catch { /* speech not supported */ }
};

/** A brand drawing for each topic (and for the saved list), on its card and beside the title of the topic page. `skill:id` wins over `id`. */
const TOPIC_DRAWING: Record<string, string> = {
  'task2:general': 'woman-brainstorming-and-choosing-ideas',
  education: 'person-reaching-for-star-on-podium-using-books-achievement-through-education-personal-growth-and-learning-motivation',
  environment: 'sad-woman-with-rain-cloud',
  work: 'office-worker-balancing-projects-and-priorities',
  government: 'voting-ballot-for-something',
  technology: 'scientists-conducting-experiment-in-a-lab',
  health: 'employee-meditating-among-work-tasks-work-life-balance',
  entertainment: 'woman-using-vr-glasses',
  society: 'women-hugging-for-emotional-support',
  cities: 'people-in-a-cafe-windows',
  food: 'woman-picking-apple-from-tree-branch',
  media: 'television-broadcasting-and-social-media',
  economics: 'online-banking-via-mobile-app',
  travel: 'woman-seated-by-a-plane-window',
  trends: 'person-running-up-the-stairs-by-drawing-and-creating-their-own-path-to-successs',
  comparison: 'man-standing-out-from-crowd',
  process: 'man-fixing-or-building-construction',
  map: 'woman-reaching-destination-by-using-gps-on-phone',
  saved: 'finishing-tasks-on-checklist-task-completion-or-productivity-concept',
};
const drawingOf = (skill: string, id: string) => TOPIC_DRAWING[skill + ':' + id] || TOPIC_DRAWING[id] || TOPIC_DRAWING.saved;

/** A skill's topics as cards: "Chung" first, then the topics, then the phrases the student saved. */
function TopicGrid({ skill, saved, practiced, onOpen }: { skill: VocabSkill; saved: number; practiced: (t: VocabTopic) => number; onOpen: (id: string) => void }) {
  const topics = [...skill.topics.filter((t) => t.general), ...skill.topics.filter((t) => !t.general)];
  const card = (id: string, title: string, meta: string) => <HCard key={id} drawing={drawingOf(skill.id, id)} tint={skill.pillar} title={title} meta={meta} onClick={() => onOpen(id)} />;
  return (
    <main style={{ maxWidth: 1560, margin: '0 auto', padding: '24px 32px 24px', fontFamily: VB.sans, color: VB.ink }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 20, paddingBottom: 24, borderBottom: '1px solid rgba(0,0,0,0.1)' }}>
        <div style={{ width: 88, height: 88, borderRadius: 14, background: skill.pillar, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
          <img src={skill.ill} alt="" style={{ width: 76, height: 76, objectFit: 'contain', mixBlendMode: 'multiply' }} />
        </div>
        <div style={{ flex: 1, minWidth: 200 }}>
          <span style={cardLabel}>{skill.eyebrow}</span>
          <h1 style={{ margin: '6px 0 0', fontSize: 32, fontWeight: 600, letterSpacing: '-0.02em', lineHeight: 1.15 }}>{skill.title}</h1>
        </div>
      </div>
      <div style={{ paddingTop: 24, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 420px), 1fr))', gap: 12 }}>
        <Guide id="vocab" />
        <div style={{ gridColumn: '1 / -1' }}>{card('saved', 'Từ đã lưu', saved + ' cụm')}</div>
        {topics.map((t, k) => { const p = practiced(t), one = card(t.id, t.general ? 'Chung' : t.vi, t.items.length + ' cụm' + (p ? ' · đã luyện ' + p : '')); return k === 0 ? <div key={t.id} data-tour="vocab-card">{one}</div> : one; })}
      </div>
    </main>
  );
}

/** Landing: one card per skill. */
function Landing({ savedCount, onOpen }: { savedCount: (sk: VocabSkill) => number; onOpen: (id: VocabSkill['id']) => void }) {
  return (
    <main style={{ maxWidth: 1560, margin: '0 auto', padding: '24px 32px 24px', fontFamily: VB.sans, color: VB.ink }}>
      <section style={{ display: 'flex', alignItems: 'flex-start', gap: 32, borderBottom: '1px solid rgba(0,0,0,0.1)', paddingBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 24 }}>
          <div style={{ width: 96, height: 96, borderRadius: 12, background: '#EDF7EA', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <img src="/illustrations/person-studying-different-sciences.svg" style={{ width: 84, height: 84, objectFit: 'contain', mixBlendMode: 'multiply' }} alt="" />
          </div>
          <div style={{ paddingTop: 4 }}>
            <p style={{ fontFamily: VB.label, fontSize: 12, fontWeight: 600, color: '#737373', margin: '0 0 8px' }}>Vocabulary</p>
            <h1 style={{ fontSize: 38, fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1, margin: 0 }}>Học từ vựng</h1>
          </div>
        </div>
      </section>
      <section style={{ paddingTop: 24 }}>
        <h2 style={{ fontSize: 15, fontWeight: 700, letterSpacing: '-0.01em', margin: '0 0 22px' }}>Bộ từ vựng</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 420px), 1fr))', gap: 12 }}>
          {VB_SKILLS.map((sk) => {
            const words = sk.topics.reduce((n, t) => n + t.items.length, 0);
            return <HCard key={sk.id} drawing={sk.ill.replace(/^\/illustrations\/|\.svg$/g, '')} tint={sk.pillar} title={sk.title} desc={sk.desc} meta={words + ' cụm · ' + sk.topics.length + ' chủ đề' + (savedCount(sk) ? ' · ' + savedCount(sk) + ' đã lưu' : '')} onClick={() => onOpen(sk.id)} />;
          })}
        </div>
      </section>
    </main>
  );
}

interface MinePhrase { id: string; skill: string; topic: string; en: string; vi: string; createdAt: number; detail: Omit<VocabItem, 'en' | 'vi'> | null }

/** A saved phrase as a phrase of the built-in sets; before its details are written, only the phrase and its meaning. */
const asItem = (m: MinePhrase): VocabItem => ({ en: m.en, vi: m.vi, ipa: '', pos: '', deep: '', colls: [], ex: [], ...(m.detail || {}) });

/**
 * The phrase in full. On a laptop: the column beside the list. On one column (a phone or tablet): a sheet that slides up
 * when a phrase is tapped; the list behind it still scrolls, so another phrase can be tapped while it is open.
 */
function DetailCard({ id, open, onClose, children }: { id: string; open: boolean; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLElement | null>(null);
  useEffect(() => fitBelow(box.current), []);
  useEffect(() => {
    if (box.current) box.current.scrollTop = 0;
    if (!open || innerWidth > 980) return;
    // Keep the tapped phrase in view above the sheet.
    const row = document.querySelector('.vb-row[aria-current]');
    const at = row?.getBoundingClientRect();
    if (row && at && (at.bottom > innerHeight * 0.4 || at.top < 60)) row.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [id, open]);
  return (
    <aside ref={box} aria-live="polite" className="vb-detail cl-scroll" data-open={open || undefined} style={{ position: 'sticky', top: 16, minWidth: 0, overflowY: 'auto', overscrollBehavior: 'contain', borderRadius: 12, border: '1px solid ' + VB.border, background: '#fff' }}>
      <button type="button" className="cl-btn vb-x" onClick={onClose}>Xong</button>
      {children}
    </aside>
  );
}

/**
 * "Từ đã lưu" of one skill: phrases saved from the translator, laid out like a topic page (the list on the left,
 * the phrase in full on the right). The topic filter sits above the list; the topic of a phrase is changed on its card.
 */
function SavedList({ skill, items, loaded, focus, picked, count, bar, onPick, onPickAll, onFocus, onTopic, onDelete, onEnrich, onAdd }: { skill: VocabSkill; items: MinePhrase[]; loaded: boolean; focus: string | undefined; picked: string[]; count: Record<string, number>; bar: ReactNode; onPick: (en: string) => void; onPickAll: (ens: string[], on: boolean) => void; onFocus: (id: string) => void; onTopic: (id: string, topic: string) => void; onDelete: (id: string) => void; onEnrich: (id: string) => Promise<boolean>; onAdd: (en: string) => Promise<string | null> }) {
  /** Phone: the detail sheet is up. */
  const [sheet, setSheet] = useState(false);
  const [topic, setTopic] = useState<string>('');
  const [draft, setDraft] = useState('');
  /** The phrase the AI is still filling in: it shows at the top of the list as soon as it is sent. */
  const [adding, setAdding] = useState<string | null>(null);
  const add = async () => {
    const en = draft.replace(/\s+/g, ' ').trim();
    if (!en || adding) return;
    setAdding(en); setDraft('');
    const err = await onAdd(en);
    setAdding(null);
    if (err) { setDraft(en); toast.error(err); }
  };
  const [q, setQ] = useState('');
  const [filling, setFilling] = useState<Record<string, 'busy' | 'error'>>({});
  const topics = topicsFor(skill.id);
  const counts = new Map<string, number>();
  items.forEach((it) => counts.set(it.topic, (counts.get(it.topic) || 0) + 1));
  const shown = items.filter((it) => (!topic || it.topic === topic) && (!q.trim() || (it.en + ' ' + it.vi).toLowerCase().includes(q.trim().toLowerCase())));
  const focused = shown.find((it) => it.id === focus) || shown[0] || null;
  const fill = async (id: string) => {
    setFilling((f) => ({ ...f, [id]: 'busy' }));
    const ok = await onEnrich(id);
    setFilling((f) => { const n = { ...f }; if (ok) delete n[id]; else n[id] = 'error'; return n; });
  };
  const chip = (id: string, label: string, n: number) => (
    <button key={id} type="button" className="cl-btn" aria-pressed={topic === id} onClick={() => setTopic(id)} style={{ borderRadius: 8, border: 'none', boxShadow: topic === id ? 'none' : '0 0 0 1px rgba(0,0,0,0.1)', background: topic === id ? '#EEF3FC' : '#fff', color: topic === id ? '#2F62C4' : VB.ink2, padding: '5px 11px', fontFamily: VB.sans, fontSize: 12.5, fontWeight: 600, whiteSpace: 'nowrap' }}>{label} <span style={{ opacity: 0.7 }}>{n}</span></button>
  );
  const empty = (text: ReactNode) => <div style={{ padding: '40px 24px 48px', fontFamily: VB.sans, fontSize: 14, lineHeight: 1.6, color: VB.ink3 }}>{text}</div>;
  const state = focused ? filling[focused.id] : undefined;
  const allPicked = shown.length > 0 && shown.every((it) => picked.includes(it.en));
  return (
    <div className="vb-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 440px', gap: 22, alignItems: 'start' }}>
      <section aria-label="Từ đã lưu" style={{ minWidth: 0, borderRadius: 12, border: '1px solid ' + VB.border, background: '#fff' }}>
        <form className="vb-add" onSubmit={(e) => { e.preventDefault(); add(); }} style={{ display: 'flex', gap: 8, padding: '12px 14px', borderBottom: '1px solid ' + VB.line }}>
          <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={100} placeholder="Thêm từ của bạn, ví dụ: bridge the gap" aria-label="Thêm từ của bạn" style={{ flex: 1, minWidth: 0, height: 38, borderRadius: 8, border: '1px solid ' + VB.border, background: '#fff', padding: '0 12px', fontFamily: VB.sans, fontSize: 14, color: VB.ink, outline: 'none' }} />
          <button type="submit" className="cl-btn" disabled={!draft.trim() || !!adding} style={{ height: 38, borderRadius: 8, border: 'none', background: '#2F62C4', color: '#fff', padding: '0 18px', fontFamily: VB.sans, fontSize: 14, fontWeight: 600, cursor: draft.trim() && !adding ? 'pointer' : 'default', opacity: draft.trim() && !adding ? 1 : 0.5 }}>Thêm</button>
        </form>
        {items.length > 0 && (
          <div className="vb-filter" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', padding: '11px 14px 11px 18px', borderBottom: '1px solid ' + VB.line, borderRadius: '12px 12px 0 0', background: '#FAFAFA' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, marginRight: 8, fontFamily: VB.sans, fontSize: 12.5, fontWeight: 600, color: VB.ink2 }}>
              <CheckBox on={allPicked} label="Chọn tất cả" onClick={() => onPickAll(shown.map((it) => it.en), !allPicked)} />Chọn tất cả
            </span>
            {/* Phone: the topics share one line that scrolls sideways. */}
            <span className="vb-chips">
            {chip('', 'Tất cả', items.length)}
            {[...counts.keys()].sort((a, b) => topics.indexOf(a) - topics.indexOf(b)).map((t) => chip(t, t, counts.get(t) || 0))}
            </span>
            {items.length > 8 && <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm trong từ đã lưu…" aria-label="Tìm trong từ đã lưu" style={{ marginLeft: 'auto', width: 220, height: 32, borderRadius: 8, border: '1px solid ' + VB.border, background: '#fff', padding: '0 10px', fontFamily: VB.sans, fontSize: 13, outline: 'none' }} />}
          </div>
        )}
        {!loaded ? (
          <div style={{ padding: '24px' }}><SkeletonText lines={4} lineClassName="h-5" /></div>
        ) : shown.length || adding ? (
          <ul className="vb-list" style={{ listStyle: 'none', margin: 0, padding: 6, display: 'flex', flexDirection: 'column' }}>
            {adding && (
              <li aria-busy="true" style={{ display: 'grid', gridTemplateColumns: '28px minmax(0,1fr)', alignItems: 'center', gap: 12, padding: '12px 12px 12px 10px' }}>
                <span />
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 17, fontWeight: 600, letterSpacing: '-0.02em', lineHeight: 1.35, color: VB.ink, overflowWrap: 'anywhere' }}>{adding}</span>
                  <span role="status" className="sr-only">Đang bổ sung</span>
                  <SkeletonText lines={1} lineClassName="h-3" />
                </span>
              </li>
            )}
            {shown.map((it) => (
              <li key={it.id} className="vb-row" onClick={() => { onFocus(it.id); setSheet(true); }} aria-current={focused === it || undefined} style={{ display: 'grid', gridTemplateColumns: '28px minmax(0,1fr) auto', alignItems: 'center', gap: 12, padding: '12px 12px 12px 10px', borderRadius: 12, cursor: 'pointer', background: focused === it ? '#FAFAFA' : 'transparent', transition: 'background-color .2s' }}>
                <span onClick={(e) => e.stopPropagation()}><CheckBox on={picked.includes(it.en)} label={'Chọn ' + it.en} onClick={() => onPick(it.en)} /></span>
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 17, fontWeight: 600, letterSpacing: '-0.02em', lineHeight: 1.35, color: VB.ink, overflowWrap: 'anywhere' }}>{it.en}</span>
                  <span style={{ display: 'block', marginTop: 2, fontFamily: VB.sans, fontSize: 13, lineHeight: 1.45, color: VB.ink3 }}>{it.vi}</span>
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {it.detail?.pos && <Chip variant="caption" color="gray">{it.detail.pos}</Chip>}
                  <span title={count[it.en] ? 'Đã luyện ' + count[it.en] + ' lần' : 'Chưa luyện'} style={{ width: 8, height: 8, borderRadius: 999, background: count[it.en] ? VB.success : VB.strong }} />
                </span>
              </li>
            ))}
          </ul>
        ) : empty(items.length ? 'Không có cụm nào khớp.' : 'Chưa có từ nào. Gõ từ của bạn vào ô trên, hoặc lưu từ ở các chủ đề, hoặc mở Dịch rồi bấm "Lưu từ".')}
        {loaded && items.length > 0 && bar}
      </section>
      {focused && (
        <DetailCard id={focused.id} open={sheet} onClose={() => setSheet(false)}>
          <PhraseCard item={asItem(focused)} drawing={drawingOf(skill.id, 'saved')} tint={skill.pillar}>
            {!focused.detail && (state === 'busy'
              ? <div aria-busy="true"><span role="status" className="sr-only">Đang viết</span><SkeletonText lines={4} lineClassName="h-3" /></div>
              : <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start' }}>
                  <p style={{ margin: 0, fontFamily: VB.sans, fontSize: 13.5, lineHeight: 1.6, color: VB.ink3 }}>Cụm này chưa có IPA, cách dùng, collocation và ví dụ.</p>
                  <button type="button" className="cl-btn" onClick={() => fill(focused.id)} style={{ height: 36, borderRadius: 8, border: '1px solid ' + VB.border, background: '#fff', padding: '0 14px', fontFamily: VB.sans, fontSize: 14, fontWeight: 500, color: '#2F62C4' }}>{state === 'error' ? 'Chưa được, thử lại' : 'Bổ sung chi tiết'}</button>
                </div>)}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 16, borderTop: '1px solid ' + VB.line }}>
              <select value={focused.topic} onChange={(e) => onTopic(focused.id, e.target.value)} aria-label={'Chủ đề của ' + focused.en} style={{ flex: 1, minWidth: 0, height: 36, borderRadius: 8, border: '1px solid ' + VB.border, background: '#fff', padding: '0 10px', fontFamily: VB.sans, fontSize: 14, color: VB.ink2 }}>
                {(topics.includes(focused.topic) ? topics : [...topics, focused.topic]).map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <button type="button" className="cl-btn vb-say" onClick={() => { setSheet(false); onDelete(focused.id); }} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 36, borderRadius: 8, border: '1px solid ' + VB.border, background: '#fff', padding: '0 12px', fontFamily: VB.sans, fontSize: 14, fontWeight: 500, color: VB.ink2 }}><Trash2 size={15} strokeWidth={2} />Xoá</button>
            </div>
          </PhraseCard>
        </DetailCard>
      )}
    </div>
  );
}

function CheckBox({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return <Checkbox isSelected={on} onChange={onClick} aria-label={label} />;
}

/** One phrase in the list: the phrase, its meaning, its word type and whether it has been practised. Click to see it in full. */
function PhraseRow({ item, tour, selected, focused, practiced, onSelect, onFocus }: { item: VocabItem; tour?: string; selected: boolean; focused: boolean; practiced: number; onSelect: () => void; onFocus: () => void }) {
  return (
    <li className="vb-row" data-tour={tour} onClick={onFocus} aria-current={focused || undefined} style={{ display: 'grid', gridTemplateColumns: '28px minmax(0,1fr) auto', alignItems: 'center', gap: 12, padding: '12px 12px 12px 10px', borderRadius: 12, cursor: 'pointer', background: focused ? '#FAFAFA' : 'transparent', transition: 'background-color .2s' }}>
      <span onClick={(e) => e.stopPropagation()}><CheckBox on={selected} label={'Chọn ' + item.en} onClick={onSelect} /></span>
      <span style={{ minWidth: 0 }}>
        <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 17, fontWeight: 600, letterSpacing: '-0.02em', lineHeight: 1.35, color: VB.ink, overflowWrap: 'anywhere' }}>{item.en}</span>
        <span style={{ display: 'block', marginTop: 2, fontFamily: VB.sans, fontSize: 13, lineHeight: 1.45, color: VB.ink3 }}>{item.vi}</span>
      </span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Chip variant="caption" color="gray">{item.pos}</Chip>
        <span title={practiced ? 'Đã luyện ' + practiced + ' lần' : 'Chưa luyện'} style={{ width: 8, height: 8, borderRadius: 999, background: practiced ? VB.success : VB.strong }} />
      </span>
    </li>
  );
}

const cardLabel: React.CSSProperties = { fontFamily: VB.sans, fontSize: 12, fontWeight: 500, color: VB.ink3 };

/** The focused phrase in full: pronunciation, meaning, usage notes, collocations and examples. */
function PhraseCard({ item, drawing, tint, children }: { item: VocabItem; drawing: string; tint: string; children?: ReactNode }) {
  return (
    <>
    <div style={{ height: 132, background: tint, display: 'grid', placeItems: 'center' }}>
      <img key={drawing} src={'/illustrations/' + drawing + '.svg'} alt="" className="co-rise" style={{ height: 112, width: 'auto', objectFit: 'contain', mixBlendMode: 'multiply' }} />
    </div>
    <div key={item.en} className="vb-card-in" style={{ padding: '22px 24px 24px', display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {item.pos && <span style={cardLabel}>{item.pos}</span>}
        <h2 style={{ margin: 0, fontFamily: 'var(--font-sans)', fontSize: 28, fontWeight: 600, letterSpacing: '-0.02em', lineHeight: 1.2, color: VB.ink, textWrap: 'balance' }}>{item.en}</h2>
        <span style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontFamily: VB.sans, fontSize: 13, color: VB.ink3 }}>
          {item.ipa}
          <button type="button" className="cl-btn vb-say" onClick={() => speak(item.en)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, borderRadius: 8, border: '1px solid ' + VB.border, padding: '4px 10px', fontFamily: VB.sans, fontSize: 12, fontWeight: 600, color: VB.ink2 }}><Volume2 size={13} strokeWidth={2} />Nghe</button>
        </span>
      </div>
      <div style={{ fontFamily: VB.sans, fontSize: 16, fontWeight: 600, color: VB.ink }}>{item.vi}</div>
      {item.deep && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={cardLabel}>Hiểu sâu</span>
          <p style={{ margin: 0, fontFamily: VB.sans, fontSize: 13.5, lineHeight: 1.65, color: VB.ink2 }}>{item.deep}</p>
        </div>
      )}
      {item.colls.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={cardLabel}>Hay đi với</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{item.colls.map((c) => <span key={c} style={{ borderRadius: 8, background: VB.yellowSoft, color: '#2F62C4', padding: '5px 10px', fontFamily: 'var(--font-sans)', fontSize: 14, lineHeight: 1.4 }}>{c}</span>)}</div>
        </div>
      )}
      {item.ex.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={cardLabel}>Ví dụ</span>
          <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {item.ex.map((e) => <li key={e} style={{ borderLeft: '2px solid ' + VB.border, paddingLeft: 12, fontFamily: 'var(--font-sans)', fontSize: 15, lineHeight: 1.55, color: VB.ink }}><Example text={e} phrase={item.en} /></li>)}
          </ul>
        </div>
      )}
      {children}
    </div>
    </>
  );
}

/**
 * Vocab builder: skill cards → topic rail + phrase table → tick phrases → "Ôn từ"
 * → rewrite the sample paragraph from hints (Chép sample engine).
 * Practice counts are stored per student (/api/vocab); phrases saved from the translator are listed under "Đã lưu" (/api/vocab/mine). Practice paragraphs are written by
 * the AI from the ticked phrases (/api/ai/vocab-paragraph); the pre-written ones are the fallback.
 */
/** `skillId` and `topicId` (a topic id, or 'saved') come from the path: each level is its own page, so moving between them pushes a URL. */
/**
 * What the student has ticked, which phrase is open, and the progress and saved phrases already loaded, kept while
 * they move between Từ vựng's pages (each page mounts the screen afresh). Browser only: on the server every
 * request starts empty, so nothing is shared between students, and a full page load starts empty on both sides.
 */
const kept: { sel?: Record<string, string[]>; focus?: Record<string, string>; count?: Record<string, number>; mine?: MinePhrase[] } = {};
function useKept<K extends keyof typeof kept>(key: K, initial: NonNullable<(typeof kept)[K]>) {
  const browser = typeof window !== 'undefined';
  const [v, setV] = useState<NonNullable<(typeof kept)[K]>>(() => (browser && kept[key]) || initial);
  useEffect(() => { kept[key] = v; }, [key, v]);
  return [v, setV] as const;
}

export function VocabBuilder({ skillId, topicId }: { skillId: VocabSkillId | null; topicId: string | null }) {
  const [sel, setSel] = useKept('sel', {} as Record<string, string[]>);
  const router = useRouter();
  const [count, setCount] = useKept('count', {} as Record<string, number>);
  /** The paragraph being practised; `groups` are the paragraph-sized groups of the ticked phrases, `at` the current one. */
  const [practice, setPractice] = useState<{ sample: GuidedSample; topic: string; phrases: string[]; groups: { name: string; phrases: string[] }[]; at: number } | null>(null);
  /** Phone: the detail sheet is up. */
  const [sheet, setSheet] = useState(false);
  const [round, setRound] = useState(0);
  const [making, setMaking] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => { if (note) toast.error(note); }, [note]);
  const [mine, setMine] = useKept('mine', [] as MinePhrase[]);
  const [mineLoaded, setMineLoaded] = useState(() => typeof window !== 'undefined' && !!kept.mine);
  /** The phrase shown in full on the right, per topic. */
  const [focus, setFocus] = useKept('focus', {} as Record<string, string>);

  const signedOut = () => router.replace('/login?next=' + encodeURIComponent(vocabHref(skillId || undefined, topicId || undefined)));
  const send = (body: unknown) => fetch('/api/vocab', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(body) })
    .then((r) => { if (r.status === 401) signedOut(); }, () => {});
  useEffect(() => {
    fetch('/api/vocab', { credentials: 'same-origin' }).then(async (r) => {
      if (r.status === 401) return signedOut();
      if (!r.ok) return;
      const d = await r.json();
      setCount(d.practiced || {});
    }, () => {});
    fetch('/api/vocab/mine', { credentials: 'same-origin' }).then(async (r) => {
      if (r.ok) setMine((await r.json()).items || []);
      setMineLoaded(true);
    }, () => setMineLoaded(true));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Opened from Trang chủ with phrases to practise: they are ticked and their paragraph is written at once.
  const [handed, setHanded] = useState<string[] | null>(null);
  const start = useRef<(() => void) | null>(null);
  useEffect(() => {
    const phrases = takeVocab(skillId, topicId);
    if (phrases) { setSel((s) => ({ ...s, [skillId + ':' + topicId]: phrases })); setHanded(phrases); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (handed) { setHanded(null); start.current?.(); } }, [handed]);
  const deleteMine = (id: string) => {
    setMine((m) => m.filter((x) => x.id !== id));
    fetch('/api/vocab/mine?id=' + encodeURIComponent(id), { method: 'DELETE', credentials: 'same-origin' }).then((r) => { if (r.status === 401) signedOut(); }, () => {});
  };
  const enrichMine = async (id: string) => {
    try {
      const r = await fetch('/api/vocab/mine', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ id }) });
      if (r.status === 401) { signedOut(); return false; }
      if (!r.ok) return false;
      const { item } = await r.json();
      setMine((m) => m.map((x) => (x.id === id ? { ...x, detail: item.detail } : x)));
      return !!item.detail;
    } catch { return false; }
  };
  /** Phrases of the built-in sets saved to "Từ đã lưu", with their meaning and details. */
  const saveBuiltin = async (ens: string[]) => {
    if (!skillId || !ens.length) return;
    try {
      const r = await fetch('/api/vocab/mine', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ skill: skillId, builtin: ens }) });
      if (r.status === 401) return signedOut();
      if (!r.ok) return toast.error('Chưa lưu được. Thử lại nhé.');
      const d = await r.json() as { items: MinePhrase[]; full: boolean };
      track('vocab_save', { count: d.items.length });
      setMine((m) => [...d.items.filter((x) => !m.some((y) => y.id === x.id)), ...m]);
      toast.success(d.full ? 'Sổ từ đã đầy, chỉ lưu được một phần.' : d.items.length === 1 ? 'Đã lưu vào Từ đã lưu.' : 'Đã lưu ' + d.items.length + ' cụm vào Từ đã lưu.');
    } catch { toast.error('Chưa lưu được. Thử lại nhé.'); }
  };
  /** A phrase the student typed in; the AI checks it and fills in the meaning, topic and details. Returns the error to show, or null. */
  const addOwn = async (en: string): Promise<string | null> => {
    if (!skillId) return null;
    try {
      const r = await fetch('/api/vocab/mine', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ skill: skillId, en, own: true }) });
      if (r.status === 401) { signedOut(); return null; }
      const d = await r.json().catch(() => ({})) as { item?: MinePhrase; already?: boolean; error?: string };
      if (!r.ok || !d.item) {
        track(d.error === 'refused' ? 'vocab_add_refused' : 'ai_error', { route: 'vocab-own', code: d.error || String(r.status) });
        if (d.error === 'refused') return 'Mình chưa hiểu cụm này. Bạn thử viết lại bằng tiếng Anh nhé.';
        if (d.error === 'full') return 'Sổ từ đã đầy rồi, xoá bớt từ cũ trước nhé.';
        if (d.error === 'rate') return AI_ERROR_TEXT.rate;
        if (d.error === 'limit') return AI_ERROR_TEXT.limit;
        return 'Chưa thêm được. Thử lại nhé.';
      }
      const item = d.item;
      track('vocab_add_own');
      setMine((m) => [item, ...m.filter((x) => x.id !== item.id)]);
      setFocus((f) => ({ ...f, [skillId + ':saved']: item.id }));
      if (d.already) toast.success('Từ này đã có trong sổ rồi.');
      return null;
    } catch { return 'Mạng đang chập chờn. Thử lại nhé.'; }
  };
  const changeTopic = (id: string, topic: string) => {
    const it = mine.find((x) => x.id === id);
    if (!it || it.topic === topic) return;
    setMine((m) => m.map((x) => (x.id === id ? { ...x, topic } : x)));
    fetch('/api/vocab/mine', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ id, skill: it.skill, topic }) })
      .then((r) => { if (r.status === 401) signedOut(); else if (!r.ok) setMine((m) => m.map((x) => (x.id === id ? { ...x, topic: it.topic } : x))); }, () => setMine((m) => m.map((x) => (x.id === id ? { ...x, topic: it.topic } : x))));
  };

  const skill = VB_SKILLS.find((s) => s.id === skillId);
  const savedCount = (sk: VocabSkill) => mine.filter((m) => m.skill === sk.id).length;
  const shell = (body: ReactNode) => (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: '#fff' }}>
      <PageHeader />
      {/* relative: the checkboxes' hidden inputs are absolutely placed, and without it they hang off the app frame and stretch it past the last phrase. */}
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', position: 'relative' }} className="cl-scroll">{body}</div>
    </div>
  );

  if (!skill) return shell(<Landing savedCount={savedCount} onOpen={(id) => router.push(vocabHref(id))} />);

  if (!topicId) return shell(<TopicGrid skill={skill} saved={savedCount(skill)} practiced={(t) => t.items.filter((it) => count[it.en]).length} onOpen={(id) => router.push(vocabHref(skill.id, id))} />);

  const isSaved = topicId === 'saved';
  const topic = skill.topics.find((t) => t.id === topicId);
  const savedItems = mine.filter((m) => m.skill === skill.id);
  const savedTopic: VocabTopic = { id: 'saved', name: 'Từ đã lưu', vi: 'Từ đã lưu', items: [], samples: [] };
  const rows: { it: VocabItem; t: VocabTopic }[] = isSaved ? savedItems.map((m) => ({ it: asItem(m), t: savedTopic })) : topic.items.map((it) => ({ it, t: topic }));
  const key = skillId + ':' + topicId;
  const picked = (sel[key] || []).filter((p) => rows.some((r) => r.it.en === p));
  const toggle = (en: string) => setSel((s) => ({ ...s, [key]: picked.includes(en) ? picked.filter((x) => x !== en) : [...picked, en] }));
  // Fallback when the AI is off or fails: the pre-written paragraph (in this view's topics) that uses most of the chosen phrases.
  const pool = (isSaved ? skill.topics : [topic]).flatMap((t) => t.samples.map((s) => ({ s, t })));
  const fallback = (afterId: string | null, phrases: string[], groups: { name: string; phrases: string[] }[], at: number) => {
    if (!pool.length) return false;
    const score = ({ s }: { s: GuidedSample }) => s.paragraphs.flat().flatMap((g) => g.vocab).filter((v) => phrases.includes(v)).length;
    const order = [...pool].sort((a, b) => score(b) - score(a));
    const k = afterId ? (order.findIndex((x) => x.s.id === afterId) + 1) % order.length : 0;
    setPractice({ sample: order[k].s, topic: order[k].t.name, phrases, groups, at }); setRound((r) => r + 1);
    return true;
  };
  const MAX_TICK = 30;
  // Nothing ticked: practise up to 4 phrases from this view, least-practised first.
  const choose = () => (picked.length ? picked : [...rows].sort((a, b) => (count[a.it.en] || 0) - (count[b.it.en] || 0)).slice(0, 4).map((r) => r.it.en)).slice(0, MAX_TICK);
  const fail = (e: unknown) => {
    if (e instanceof SignedOutError) { signedOut(); return true; }
    return false;
  };
  /** Writes the paragraph for group `at`; `afterId` asks for a different one than the current. */
  const paragraph = async (groups: { name: string; phrases: string[] }[], at: number, afterId: string | null) => {
    const phrases = groups[at].phrases;
    setMaking(true); setNote(null);
    try {
      const r = await postAi<{ sample: GuidedSample }>('vocab-paragraph', { skillId, topicId, phrases });
      setPractice({ sample: r.sample, topic: groups[at].name || (isSaved ? 'Từ đã lưu' : topic.name), phrases, groups, at }); setRound((x) => x + 1);
    } catch (e) {
      if (!fail(e)) {
        const used = fallback(afterId, phrases, groups, at);
        if (!used && e instanceof AiRequestError && e.code === 'not_configured') setNote('Chủ đề này chưa có đoạn mẫu.');
        else if (!(e instanceof AiRequestError && e.code === 'not_configured')) setNote(used ? 'Chưa tạo được đoạn mới (' + (aiErrorText(e)) + '). Đang dùng đoạn có sẵn.' : aiErrorText(e));
      }
    }
    setMaking(false);
  };
  /** Saved phrases are grouped by the topic they are filed under, each topic split into paragraph-sized groups. */
  const savedGroups = (phrases: string[]) => {
    if (phrases.length <= GROUP_MAX) return [{ name: '', phrases }];
    const byTopic = new Map<string, string[]>();
    phrases.forEach((p) => { const t = savedItems.find((m) => m.en === p)?.topic || ''; byTopic.set(t, [...(byTopic.get(t) || []), p]); });
    const out: { name: string; phrases: string[] }[] = [];
    byTopic.forEach((ps, name) => { const k = Math.ceil(ps.length / GROUP_MAX), size = Math.ceil(ps.length / k); for (let i = 0; i < ps.length; i += size) out.push({ name, phrases: ps.slice(i, i + size) }); });
    return out;
  };
  // Many ticked phrases are split into paragraph-sized groups of the same theme; each group is one paragraph.
  const go = async () => {
    const phrases = choose();
    if (!phrases.length || making) return;
    // More than 6: the decision model classifies the phrases into themes (server); the hand-tagged themes are the fallback.
    let groups = isSaved ? savedGroups(phrases) : groupPhrases(skill, phrases);
    if (phrases.length > 6 && !isSaved) {
      setMaking(true);
      try { groups = (await postAi<{ groups: typeof groups }>('vocab-groups', { skillId, phrases })).groups; }
      catch (e) { if (fail(e)) return; }
    }
    await paragraph(groups, 0, null);
  };
  start.current = go;

  if (making) return shell(<GuidedBone phases={['Đang đọc các cụm bạn chọn', 'Đang viết đoạn mẫu', 'Đang chia câu']} />);

  if (practice) {
    const all = [...skill.topics.flatMap((t) => t.items), ...savedItems.map(asItem)];
    const idx = (v: string) => Math.max(0, all.findIndex((it) => it.en === v));
    const base = practice.sample;
    const sample: GuidedSample = { ...base, paragraphs: base.paragraphs.map((p) => p.map((sg) => ({ ...sg, vocabVi: sg.vocab.map((v) => all[idx(v)].vi), vocabStyle: sg.vocab.map((v) => GW_VOCAB_PALETTE[idx(v) % GW_VOCAB_PALETTE.length]) }))) };
    const markPracticed = () => {
      const used = [...new Set(base.paragraphs.flat().flatMap((g) => g.vocab || []))];
      setCount((c) => { const n = { ...c }; used.forEach((v) => (n[v] = (n[v] || 0) + 1)); return n; });
      send({ practiced: used });
    };
    const { groups, at } = practice, more = at + 1 < groups.length;
    const tag = groups.length > 1 ? 'Đoạn ' + (at + 1) + '/' + groups.length + ' · ' : '';
    return shell(<GuidedWriting key={base.id + round} sample={sample} label={'Từ vựng · ' + tag + practice.topic} taskLabel={skill.eyebrow} textLabel="Đoạn mẫu" backLabel={skill.title} onBack={() => setPractice(null)} onFinish={markPracticed}
      onNext={() => (more ? paragraph(groups, at + 1, null) : paragraph(groups, at, base.id))}
      nextLabel={making ? 'Đang tạo…' : more ? 'Đoạn tiếp · ' + (at + 2) + '/' + groups.length : 'Tạo đoạn khác'} />);
  }

  const allPicked = picked.length === rows.length && rows.length > 0;
  const focused = rows.find((r) => r.it.en === focus[key])?.it || rows[0]?.it || null;
  const n = picked.length;
  const label = n > MAX_TICK ? 'Tối đa ' + MAX_TICK + ' cụm; sẽ dùng ' + MAX_TICK + ' cụm đầu' : n > 6 ? 'Đã chọn ' + n + ' cụm · chia thành vài đoạn' : n ? 'Đã chọn ' + n + ' cụm' : 'Chưa chọn cụm nào. Ôn ngay 4 cụm bạn ít luyện nhất.';

  /** The bar under the list: what is ticked, and "Ôn n cụm". */
  const bar = (
    <div className="vb-bar" style={{ position: 'sticky', bottom: 12, margin: '0 6px 6px', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', borderRadius: 10, border: '1px solid ' + VB.border, background: '#fff', padding: '10px 10px 10px 18px', boxShadow: '0 10px 30px rgba(20,20,19,.10)' }}>
      <span style={{ fontSize: 13, color: n > MAX_TICK ? '#B33A1A' : VB.ink3 }}>{n ? <><b style={{ color: VB.ink, fontWeight: 600 }}>{label.split(' · ')[0]}</b>{label.includes(' · ') ? ' · ' + label.split(' · ')[1] : ''}</> : label}</span>
      {n > 0 && !isSaved && <button type="button" className="cl-btn cl-link" onClick={() => saveBuiltin(picked)} style={{ fontSize: 12, fontWeight: 600, color: '#2F62C4', textDecoration: 'underline', textUnderlineOffset: 3 }}>Lưu {n} cụm</button>}
      {n > 0 && <button type="button" className="cl-btn cl-link" onClick={() => setSel((s) => ({ ...s, [key]: [] }))} style={{ fontSize: 12, fontWeight: 600, color: VB.ink3, textDecoration: 'underline', textUnderlineOffset: 3 }}>Bỏ chọn</button>}
      <ProBeam className="ml-auto"><button type="button" data-tour="vocab-go" className="cl-btn cl-primary" disabled={!rows.length || making} onClick={() => go()} style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 8, height: 38, borderRadius: 10, color: '#fff', padding: '0 16px', fontFamily: VB.sans, fontSize: 12.5, fontWeight: 700, opacity: !rows.length || making ? 0.5 : 1 }}>{making ? 'Đang tạo đoạn…' : 'Ôn ' + Math.min(n || Math.min(4, rows.length), MAX_TICK) + ' cụm →'}</button></ProBeam>
    </div>
  );

  return shell(
    <div style={{ maxWidth: 1560, margin: '0 auto', padding: '24px 32px 24px', fontFamily: VB.sans, color: VB.ink }}>
      <Guide id="vocab-topic" on={!isSaved && !making} />
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, marginBottom: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <div style={{ width: 88, height: 88, borderRadius: 14, background: skill.pillar, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
            <img key={isSaved ? 'saved' : topicId} src={'/illustrations/' + drawingOf(skill.id, isSaved ? 'saved' : topicId) + '.svg'} alt="" className="co-rise" style={{ width: 76, height: 76, objectFit: 'contain', mixBlendMode: 'multiply' }} />
          </div>
          <div>
          <span style={cardLabel}>{skill.eyebrow}</span>
          <h1 style={{ margin: '6px 0 0', fontFamily: 'var(--font-sans)', fontSize: 32, fontWeight: 600, letterSpacing: '-0.02em', lineHeight: 1.15, textWrap: 'balance' }}>{isSaved ? 'Từ đã lưu' : topic.general ? 'Chung' : topic.vi}</h1>
          </div>
        </div>
      </div>

      {isSaved ? <SavedList skill={skill} items={mine.filter((m) => m.skill === skill.id)} loaded={mineLoaded} focus={focus[key]} picked={picked} count={count} bar={bar} onPick={toggle} onPickAll={(ens, on) => setSel((s) => ({ ...s, [key]: on ? [...new Set([...picked, ...ens])] : picked.filter((p) => !ens.includes(p)) }))} onFocus={(id) => setFocus((f) => ({ ...f, [key]: id }))} onTopic={changeTopic} onDelete={deleteMine} onEnrich={enrichMine} onAdd={addOwn} /> : (
        <div className="vb-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 440px', gap: 22, alignItems: 'start' }}>
          <section aria-label="Danh sách cụm từ" style={{ minWidth: 0, borderRadius: 12, border: '1px solid ' + VB.border, background: '#fff' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 18px', borderBottom: '1px solid ' + VB.line, borderRadius: '18px 18px 0 0', background: '#FAFAFA', fontSize: 12.5, color: VB.ink3 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, fontWeight: 600, color: VB.ink2 }}>
                <CheckBox on={allPicked} label="Chọn tất cả" onClick={() => setSel((s) => ({ ...s, [key]: allPicked ? [] : rows.map((r) => r.it.en) }))} />Chọn tất cả
              </span>
            </div>
            {rows.length ? (
              <ul key={key} className="vb-list" style={{ listStyle: 'none', margin: 0, padding: 6, display: 'flex', flexDirection: 'column' }}>
                {rows.map(({ it, t: tp }, k) => <PhraseRow key={tp.id + it.en} item={it} tour={k < 3 ? 'vocab-row' : undefined} selected={picked.includes(it.en)} focused={focused === it} practiced={count[it.en] || 0} onSelect={() => toggle(it.en)} onFocus={() => { setFocus((f) => ({ ...f, [key]: it.en })); setSheet(true); }} />)}
              </ul>
            ) : (
              <div style={{ padding: '40px 24px 48px', fontSize: 14, color: VB.ink3 }}>Chủ đề này chưa có cụm nào.</div>
            )}
            {bar}
          </section>
          {focused && (
            <DetailCard id={focused.en} open={sheet} onClose={() => setSheet(false)}>
              <PhraseCard item={focused} drawing={drawingOf(skill.id, topicId)} tint={skill.pillar}>
                {(() => {
                  const have = savedItems.find((m) => m.en.toLowerCase() === focused.en.toLowerCase());
                  return (
                    <button type="button" className="cl-btn" onClick={() => (have ? deleteMine(have.id) : saveBuiltin([focused.en]))} style={{ height: 38, width: '100%', borderRadius: 8, border: have ? '1px solid ' + VB.border : 'none', background: have ? '#fff' : '#2F62C4', color: have ? VB.ink2 : '#fff', fontFamily: VB.sans, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
                      {have ? 'Bỏ lưu' : 'Lưu vào Từ đã lưu'}
                    </button>
                  );
                })()}
              </PhraseCard>
            </DetailCard>
          )}
        </div>
      )}
      <style>{'.vb-x{display:none}.vb-chips{display:contents}.vb-row:hover{background:#FBFBFA}.vb-say:hover{border-color:#171717!important;color:#171717!important}.vb-card-in>*{animation:vb-rise .45s cubic-bezier(.22,1,.36,1) both}.vb-card-in>*:nth-child(2){animation-delay:.04s}.vb-card-in>*:nth-child(3){animation-delay:.08s}.vb-card-in>*:nth-child(4){animation-delay:.12s}.vb-card-in>*:nth-child(5){animation-delay:.16s}.vb-list{animation:vb-rise .45s cubic-bezier(.22,1,.36,1)}@keyframes vb-rise{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}@media (max-width:980px){.vb-grid{grid-template-columns:minmax(0,1fr)!important}.vb-grid:has(.vb-detail[data-open]){padding-bottom:60dvh}.vb-row{scroll-margin-top:12px}.vb-detail{position:fixed!important;top:auto!important;left:0;right:0;bottom:0;z-index:60;max-height:60dvh;border:0!important;border-radius:16px 16px 0 0!important;box-shadow:0 -10px 36px rgba(20,20,19,.18);transform:translateY(105%);visibility:hidden;transition:transform .38s cubic-bezier(.22,1,.36,1),visibility 0s .38s}.vb-detail[data-open]{transform:none;visibility:visible;transition:transform .38s cubic-bezier(.22,1,.36,1)}.vb-x{display:flex!important;position:sticky;top:0;z-index:1;width:100%;align-items:center;justify-content:flex-end;height:38px;padding:0 20px;border:0;background:#fff;font-size:13px;font-weight:600;color:#2F62C4}.vb-detail>:not(.vb-x):has(+.vb-card-in){display:none!important}.vb-card-in{padding-top:4px!important}}@media (max-width:700px){.vb-add{padding:6px 8px 6px 6px!important}.vb-add>input{border-color:transparent!important}.vb-add>button{height:34px!important;align-self:center;background:none!important;color:#2F62C4!important;padding:0 10px!important}.vb-add>button:disabled{display:none}.vb-filter{padding:8px 12px 10px 16px!important;background:#fff!important;border-radius:0!important}.vb-filter>span:first-child{font-weight:500!important}.vb-filter>input{flex:1 1 0;width:auto!important;min-width:0;background:#F7F7F7!important;border-color:transparent!important}.vb-chips{display:flex;order:3;flex:0 0 calc(100% + 28px);margin:0 -12px 0 -16px;padding:0 12px 0 10px;gap:2px;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none}.vb-chips::-webkit-scrollbar{display:none}.vb-chips>button{flex-shrink:0;box-shadow:none!important;font-weight:500!important;padding:5px 9px!important}.vb-chips>button[aria-pressed=false]{background:none!important;color:#737373!important}}@media (prefers-reduced-motion:reduce){.vb-card-in>*,.vb-list{animation:none!important}.vb-detail{transition:none!important}}'}</style>
    </div>
  );
}
