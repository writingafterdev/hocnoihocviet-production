/**
 * missbacxiu's macros ("[missbacxiu] the macros.pdf"), digitized with her permission: her flowcharts as data, and the
 * practice statements for them (from the "statements _ macros" sheet).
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
import { sentenceParts, type Statement } from '../statements';
import { GROUPS, RAW_MACRO, type MacroGroup } from './statements';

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

/**
 * The practice statements for her macros come from the "statements _ macros" sheet (statements.ts), in groups with the
 * sheet's own codes and titles (A4a, A4b, B9…). A group links to her chart when the chart is about the same thing.
 */
export interface MacroChain extends Statement { macro: string }
export type { MacroGroup };
export const MACRO_GROUPS: MacroGroup[] = GROUPS;
export const findGroup = (code: string) => GROUPS.find((g) => g.code === code) || null;
/** The group after this one (A1 → A2 … C6), or null after the last. */
export const nextGroup = (code: string) => { const k = GROUPS.findIndex((g) => g.code === code); return k >= 0 ? GROUPS[k + 1] || null : null; };
/** Groups whose topic differs from her chart with the same number (the sheet is a newer version of her macros). */
const NO_CHART = new Set(['A4b', 'A6b', 'A12', 'A19a', 'A19b', 'B9', 'B10', 'B11']);
/** Her chart for a group: A15a → A15; null when there is none on the same topic. */
export const chartOf = (code: string) => (NO_CHART.has(code) ? null : findMacro(code.replace(/[ab]$/, '')));

const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
const part = (s: string, mark: 'start' | 'end') => sentenceParts(s).find((x) => x.mark === mark)?.text || '';
export const MACRO_CHAINS: MacroChain[] = RAW_MACRO.map((r) => ({ ...r, promptId: 'mac-' + r.macro, start: cap(part(r.sentence, 'start')), end: cap(part(r.sentence, 'end')), stakeholder: '', ask: '' }));
/** A group's statements (A4a). */
export const chainsOfMacro = (code: string) => MACRO_CHAINS.filter((c) => c.macro === code);
/** Every statement of the groups shown under one of her charts (A15: A15a and A15b), for "Luyện A15 · n mạch". */
export const chainsOfChart = (code: string) => MACRO_CHAINS.filter((c) => chartOf(c.macro)?.code === code);
/** The first group under one of her charts: "Luyện A15" starts there, and the run goes on to A15b. */
export const firstGroupOfChart = (code: string) => GROUPS.find((g) => chartOf(g.code)?.code === code) || null;
export const findMacroChain = (id: string) => MACRO_CHAINS.find((c) => c.id === id) || null;

/** The prompt the AI coach reads for a group's statements ("mac-A4a"): the group's title, as the topic the chain is about. */
export function macroPrompt(id: string): Prompt | null {
  if (!id.startsWith('mac-')) return null;
  const code = id.slice(4), g = findGroup(code), m = findMacro(code);
  if (!g && !m) return null;
  const section = (g?.section || m!.section) as Section;
  const text = `${SECTION_LABEL[section]} · ${g ? g.title : m!.title + (m!.sub ? ` (${m!.sub})` : '')}`;
  return { id, text, questions: [], task: 'task2', category: 'Causes, Problems and Solutions', topic: 'Other Topics', source: 'missbacxiu', reqs: [], driver: '', stakeholders: [] };
}

/** Kept for the coach routes: the macro statements no longer carry her drawn chain, so this is the plain macro prompt. */
export function macroCoachPrompt(id: string, _start: string, _end: string): Prompt | null {
  return macroPrompt(id);
}
