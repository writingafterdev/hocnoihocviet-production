/**
 * missbacxiu's macros ("[missbacxiu] the macros.pdf"), digitized with her permission: her flowcharts as data, and the
 * practice statements made from them (one per chain: the chart's first box to each final result).
 *
 * A (nguyên nhân gốc), B (tác động), C (giải pháp). Each macro has one or more maps (a chart); a map has the boxes
 * that lead into its centre (`lead`: one column, `leads`: several columns that meet), the centre (`core`), and the
 * branches that fan out from it (a head, its steps, and for C the outcome boxes `out`). C maps also have who acts
 * (`actor`), what they do (`action`) and how it works (`mech`). Every box is [English, Vietnamese].
 *
 * `from` / `to` are the statement's two ends in sentence form, written by hand (the box text is not always a phrase
 * that fits "X leads to Y"). B9 is missing in her doc, so B8 goes straight to B10.
 */
import A from './A.json';
import B from './B.json';
import C from './C.json';
import type { Prompt } from '../prompts';
import type { Statement, StatementKind } from '../statements';

export type Box = [en: string, vi: string];
export type Tone = 'benefit' | 'cost' | 'solution';
export type Section = 'A' | 'B' | 'C';
export interface Outcome { n: Box; good: boolean; to: string }
/** A sub-branch under one head (A4: "Ưu điểm", "Hạn chế"): its label is a plain heading, not a box. */
export interface Kid { label: string; steps: Box[]; from?: string; to: string; tone?: Tone }
export interface Branch { head?: Box; /** Missing on a branch that splits into kids (A4). */ steps?: Box[]; to?: string; from?: string; tone?: Tone; kids?: Kid[]; out?: Outcome[] }
/** A lead box, or a labelled row of boxes that the column passes through (A2), the label a plain heading. */
export type LeadItem = Box | { label: string; row: Box[] };
export interface MacroMap {
  name?: string; tone?: Tone; from?: string;
  /** Branchless maps: each column's start in sentence form, and the end (the centre) in sentence form. */
  froms?: string[]; to?: string;
  lead?: LeadItem[]; leads?: Box[][]; core?: Box;
  actor?: Box; action?: Box; mech?: Box[];
  branches: Branch[];
}
export interface Macro { code: string; title: string; sub?: string; section: Section; maps: MacroMap[] }

export const SECTION_LABEL: Record<Section, string> = { A: 'Nguyên nhân gốc', B: 'Tác động', C: 'Giải pháp' };
/** The section colours, as on the Input page: tomato for A, blue for B, green for C. */
export const SECTION_COLOR: Record<Section, { bg: string; fg: string }> = {
  A: { bg: '#FFF0EB', fg: '#B33A1A' },
  B: { bg: '#EEF3FC', fg: '#2F62C4' },
  C: { bg: '#EDF7EA', fg: '#2D6E1E' },
};

const raw = (s: Section, list: unknown) => (list as Omit<Macro, 'section'>[]).map((m) => ({ ...m, section: s }) as Macro);
export const MACROS: Macro[] = [...raw('A', A), ...raw('B', B), ...raw('C', C)];
export const findMacro = (code: string) => MACROS.find((m) => m.code === code) || null;
/** The macro after this one (A1 → A2 … A19 → B1 …), or null after the last. */
export const nextMacro = (code: string) => { const k = MACROS.findIndex((m) => m.code === code); return k >= 0 ? MACROS[k + 1] || null : null; };

/** A practice statement from one chain of a macro: a Phát triển ý statement plus her own chain, shown after the check. */
export interface MacroChain extends Statement {
  macro: string;
  /** Her chain from the first box to the result, as she drew it. */
  hers: Box[];
}

const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
const low = (x: string) => (/^[A-Z]{2}/.test(x) ? x : x.charAt(0).toLowerCase() + x.slice(1));
/** A box's English without its examples in brackets: "Online platforms (Zoom, apps)" → "Online platforms". */
const bare = (b: Box) => b[0].replace(/\s*\([^)]*\)/g, '').replace(/^\(\W\)\s*/, '').trim();
const leadBox = (x: LeadItem): Box => (Array.isArray(x) ? x : x.row[0]);
const leadBoxes = (xs: LeadItem[]) => xs.flatMap((x) => (Array.isArray(x) ? [x] : x.row));

/** "leads" or "lead": a gerund subject is singular; otherwise plural when its head joins two things or is a plural noun. */
const PREP = /^(of|on|in|for|with|without|by|from|that|to|at|about|between|such|like|along)$/i;
const ADJ_ING = /^(rising|improving|distracting|ageing|increasing|declining)$/i;
/** Subjects the rule above gets wrong (an -ing or -ed word read as a verb): plural. */
const PLURAL = new Set(['Shared national or sporting events', 'Early warning and farming technology', 'Strict food safety standards abroad', 'Rising living standards', 'Cheap mass-produced goods', 'Learning programmes and new experiences', 'Cooking lessons at school', 'Relaxing activities']);
function verb(subject: string) {
  if (PLURAL.has(subject)) return 'lead to';
  const words = subject.split(/\s+/);
  if (/ing$/i.test(words[0]) && !ADJ_ING.test(words[0])) return 'leads to';
  const head: string[] = [];
  for (const [k, w] of words.entries()) { if (PREP.test(w) || (k > 0 && /(ing|ed)$/i.test(w))) break; head.push(w); }
  const last = (head[head.length - 1] || '').toLowerCase().replace(/[^a-z-]/g, '');
  if (head.some((w) => w.toLowerCase() === 'and')) return 'lead to';
  if (/^(children|people|women|men|police)$/.test(last)) return 'lead to';
  return /[^su]s$/.test(last) && !/(ness|sis|ics|news)$/.test(last) ? 'lead to' : 'leads to';
}
/** The people a chain is about, for the coach: the branch head when it names people, else (C) who acts. */
const PEOPLE = /\b(people|patients|consumers|retailers|visitors|locals|students|teachers|businesses|employees|households|children|teenagers|parents|workers|women|elderly|governments?|individuals|countries)\b/i;

function kindOf(m: Macro, map: MacroMap, tone?: Tone): { kind: StatementKind; tone?: 'benefit' | 'cost' } {
  const t = tone || map.tone;
  if (m.section === 'C') return t === 'cost' ? { kind: 'impact', tone: 'cost' } : { kind: 'solution' };
  if (t === 'solution') return { kind: 'solution' };
  if (t === 'benefit' || t === 'cost') return { kind: 'impact', tone: t };
  return { kind: 'cause' };
}

function chainsOf(m: Macro): MacroChain[] {
  const out: MacroChain[] = [];
  const push = (map: MacroMap, from: string, to: string, hers: Box[], tone?: Tone, who?: Box) => {
    const k = kindOf(m, map, tone);
    const start = cap(from.trim()), end = to.trim();
    const sentence = k.kind === 'solution' ? `[[${start}]] would lead to ((${end})).` : `[[${start}]] ${verb(start)} ((${end})).`;
    const stakeholder = who && PEOPLE.test(who[0]) && !/^\(/.test(who[0]) ? low(who[0].split(':')[0]) : map.actor ? low(bare(map.actor)) : '';
    out.push({ id: `mac-${m.code}-${out.length + 1}`, promptId: `mac-${m.code}`, macro: m.code, ...k, sentence, start, end: cap(end), stakeholder, ask: '', hers });
  };
  for (const map of m.maps) {
    const cols: Box[][] = map.leads || (map.lead ? [leadBoxes(map.lead)] : []);
    const core = map.core ? [map.core] : [];
    const head = map.actor && map.action ? [map.action, ...(map.mech || [])] : [];
    if (!map.branches.length) {
      // No branches: each column leading into the centre is a chain that ends at the centre.
      cols.forEach((col, k) => { if (map.core) push(map, map.froms?.[k] || bare(col[0]), map.to || low(map.core[0]), [...col, map.core]); });
      continue;
    }
    const paired = cols.length > 1 && cols.length === map.branches.length;
    map.branches.forEach((b, i) => {
      const col = paired ? cols[i] : cols.length === 1 ? cols[0] : [];
      const firstBox = col[0] || (map.lead ? leadBox(map.lead[0]) : null);
      const from = b.from || map.from || (firstBox ? bare(firstBox) : map.action ? bare(map.action) : map.core ? bare(map.core) : '');
      const before = [...col, ...head, ...core];
      const hb = b.head ? [b.head] : [];
      if (b.kids?.length) for (const kid of b.kids) push(map, kid.from || from, kid.to, [...before, ...hb, ...kid.steps], kid.tone || b.tone, b.head);
      else if (b.out?.length) for (const o of b.out) push(map, b.from || map.from || from, o.to, [...before, ...hb, ...(b.steps || []), o.n], b.tone, b.head);
      else if (b.to) push(map, from, b.to, [...before, ...hb, ...(b.steps || [])], b.tone, b.head);
    });
  }
  return out;
}

export const MACRO_CHAINS: MacroChain[] = MACROS.flatMap(chainsOf);
export const chainsOfMacro = (code: string) => MACRO_CHAINS.filter((c) => c.macro === code);
export const findMacroChain = (id: string) => MACRO_CHAINS.find((c) => c.id === id) || null;

/** The prompt the AI coach reads for a macro's chains ("mac-A1"): her macro's title, as the topic the chain is about. */
export function macroPrompt(id: string): Prompt | null {
  const m = id.startsWith('mac-') ? findMacro(id.slice(4)) : null;
  if (!m) return null;
  const text = `${SECTION_LABEL[m.section]} · ${m.title}${m.sub ? ` (${m.sub})` : ''}`;
  return { id, text, questions: [], task: 'task2', category: 'Causes, Problems and Solutions', topic: 'Other Topics', source: 'missbacxiu', reqs: [], driver: '', stakeholders: [] };
}

/**
 * The same prompt with her chain for the statement being proved (found by its two ends), so every coach answer (Gợi ý,
 * the vocabulary, Cách diễn đạt hay hơn, Kiểm tra) steers the student along her steps, without reading them out.
 */
export function macroCoachPrompt(id: string, start: string, end: string): Prompt | null {
  const p = macroPrompt(id);
  if (!p) return null;
  const norm = (x: string) => x.trim().toLowerCase().replace(/[.\s]+$/, '');
  const c = chainsOfMacro(id.slice(4)).find((x) => norm(x.start) === norm(start) && norm(x.end) === norm(end));
  if (!c) return p;
  const steps = c.hers.map(([en, vi], k) => `  ${k + 1}. ${en} (${vi})`).join('\n');
  return {
    ...p,
    text: p.text + '\n\nMẠCH THAM KHẢO của cô missbacxiu cho đúng câu này (từ điểm đầu tới kết quả):\n' + steps +
      '\nDùng mạch này làm hướng đi: câu hỏi gợi ý, từ vựng, cách diễn đạt và nhận xét đều dẫn học sinh tới các bước của mạch này, theo đúng thứ tự. Không đọc nguyên văn các bước cho học sinh. Học sinh đi đường khác mà vẫn hợp lý thì vẫn chấp nhận.',
  };
}
