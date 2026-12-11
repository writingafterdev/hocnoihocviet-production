/**
 * Coaching one chain: "Bí? Gợi ý" asks one open question, "Kiểm tra" finds missing steps and the places
 * where a group's situation or a detail would make the chain more convincing (prompts in ./prompts).
 *
 * Used by "Phát triển ý" (a ready-made statement) and by ① Dựng mạch (one chain per body paragraph).
 * A chain is read as positions: 0 = starting point, 1…n = the student's middle steps, n+1 = ending point.
 */
import type { Prompt } from '@/content/prompts';
import { ask } from './ask';
import { CHECK_BUDGET, NOTE_BUDGET, RECHECK_BUDGET } from './budget-rules';
import { describePrompt } from './describe';
import { BANK_TASK, CHECK_TASK, HINT_TASK } from './prompts/coach';
import { CHAIN_RECHECK_TASK, NOTE_CHECK_TASK, STEP_SCAN_TASK, STEP_VOCAB_TASK } from './prompts/drill';

const PHRASES_SCHEMA = { type: 'array', items: { type: 'object', additionalProperties: false, required: ['en', 'vi'], properties: { en: { type: 'string' }, vi: { type: 'string' } } } };
const cleanPhrases = (xs: unknown, max: number): { en: string; vi: string }[] => {
  const seen = new Set<string>();
  return (Array.isArray(xs) ? xs : [])
    .map((x) => ({ en: String((x as { en?: unknown })?.en || '').trim(), vi: String((x as { vi?: unknown })?.vi || '').trim() }))
    .filter((x) => x.en && x.en.length <= 60 && x.vi && !seen.has(x.en.toLowerCase()) && !!seen.add(x.en.toLowerCase()))
    .slice(0, max);
};

export interface StepVocab { question: string; phrases: { en: string; vi: string }[]; sample: string; sampleVi: string }

/** Quick drill, "Gợi ý" on step `index` (0-based among the middle steps): a guiding question, three phrases, and a sample sentence kept behind "Xem câu mẫu". */
export async function aiStepVocab(userId: string, prompt: Prompt, chain: ChainIn, index: number, question: string, last = false): Promise<StepVocab> {
  const { text, at, next } = describeChainAt(chain, index);
  const out = await ask<{ question: unknown; phrases: unknown; sample: unknown; sample_vi: unknown }>({
    userId, kind: 'assist', task: STEP_VOCAB_TASK, effort: 'low', maxTokens: 1800, budget: true,
    schema: { type: 'object', additionalProperties: false, required: ['question', 'phrases', 'sample', 'sample_vi'], properties: { question: { type: 'string' }, phrases: PHRASES_SCHEMA, sample: { type: 'string' }, sample_vi: { type: 'string' } } },
    input: describePrompt(prompt) + '\n\n' + text + '\n\nBƯỚC ĐANG VIẾT: vị trí ' + at + ', nằm giữa vị trí ' + (at - 1) + ' và ' + next + (question ? ' · câu hỏi đang hiện: ' + question : '')
      + (last ? '\nĐÂY LÀ LƯỢT GỢI Ý CUỐI cho mạch này: sample phải dẫn THẲNG tới điểm cuối, để từ câu đó sang điểm cuối không còn thiếu bước nào.' : ''),
  });
  return {
    question: String(out.question || '').trim().slice(0, 200), phrases: cleanPhrases(out.phrases, 3),
    sample: String(out.sample || '').trim().slice(0, 400), sampleVi: String(out.sample_vi || '').trim().slice(0, 400),
  };
}

export interface StepScan { used: string[]; parts: { text: string; phrases: { en: string; vi: string }[] }[] }

/** Quick drill, after Enter on step `index`: phrases used, and better wording for every rough part. */
export async function aiStepScan(userId: string, prompt: Prompt, chain: ChainIn, index: number, step: string, suggested: string[]): Promise<StepScan> {
  const { text, at } = describeChainAt(chain, index, step);
  const out = await ask<{ used: unknown; parts: unknown }>({
    userId, kind: 'assist', task: STEP_SCAN_TASK, effort: 'low', maxTokens: 3000, budget: true,
    schema: {
      type: 'object', additionalProperties: false, required: ['used', 'parts'],
      properties: {
        used: { type: 'array', items: { type: 'string' } },
        parts: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['text', 'phrases'], properties: { text: { type: 'string' }, phrases: PHRASES_SCHEMA } } },
      },
    },
    input: describePrompt(prompt) + '\n\n' + text + '\n\nBƯỚC VỪA VIẾT (vị trí ' + at + '): ' + step + '\n\nCỤM ĐÃ GỢI Ý CHO BƯỚC NÀY: ' + (suggested.length ? suggested.join(' | ') : '(không có)'),
  });
  const sug = new Set(suggested.map((x) => x.toLowerCase()));
  const used = (Array.isArray(out.used) ? out.used : []).map((x) => String(x).trim()).filter((x) => sug.has(x.toLowerCase()));
  const parts = (Array.isArray(out.parts) ? out.parts : [])
    .map((p) => ({ text: String((p as { text?: unknown })?.text || '').trim(), phrases: cleanPhrases((p as { phrases?: unknown })?.phrases, 2) }))
    .filter((p) => p.text && p.phrases.length);
  return { used, parts };
}

export type ChainKind = 'cause' | 'impact' | 'solution';

export interface ChainIn {
  kind: ChainKind;
  tone?: 'benefit' | 'cost' | null;
  start: string;
  end: string;
  steps: string[];
  /** The statement being proved (drill only), or the stakeholder the statement names. */
  sentence?: string;
  stakeholder?: string;
  /** Viết có hướng dẫn: the job this mạch ý has in the essay (e.g. "Lợi ích của việc …"). */
  role?: string;
}

/** jump: a missing step between `at` and `at + 1`; the rest sit on step `at`: repeat (only says again what is already said), overclaim (a result far bigger than the step before can produce), trait (why this group), detail (too general). */
export type NoteType = 'jump' | 'repeat' | 'overclaim' | 'trait' | 'detail';
export const NOTE_TYPES: NoteType[] = ['jump', 'repeat', 'overclaim', 'trait', 'detail'];
/** Notes that mean the chain doesn't hold yet (good = false). */
const BREAKS: NoteType[] = ['jump', 'repeat', 'overclaim'];
/** `text`: what is wrong; `fix`: what to do about it (an instruction, never a question). Older saved checks have no `fix`. */
export interface ChainNote { type: NoteType; at: number; text: string; fix?: string }
/** One step of the sample chain built on the student's own (middle steps only): kept as written, edited, or added. */
export interface SampleStep { text: string; tag: 'keep' | 'edit' | 'add' }
/** `steps`: only when a step held several things and was split: the whole middle of the chain after the split (the notes' positions count in it). */
export interface ChainCheckOut { notes: ChainNote[]; summary: string; good: boolean; sample?: SampleStep[]; steps?: string[] }

export const KIND_VI: Record<ChainKind, string> = {
  cause: 'nguyên nhân (điểm đầu là một nguyên nhân, điểm cuối là hiện tượng đề hỏi)',
  impact: 'tác động (điểm đầu là điều đề nói tới, điểm cuối là tác động lên một người cụ thể)',
  solution: 'giải pháp (điểm đầu là một biện pháp, điểm cuối là vấn đề được giải quyết)',
};

const ROLE_LINE = 'Việc của mạch ý trong bài (mạch chỉ bàn đúng mặt này; câu hỏi, từ vựng và câu mẫu phải đi đúng mặt đó, lợi ích thì chỉ nói lợi ích, tác hại thì chỉ nói tác hại): ';

export function describeChain(c: ChainIn) {
  const mid = c.steps.map((s) => s.trim()).filter(Boolean);
  const lines = ['MẠCH CỦA HỌC SINH', 'Loại mạch: ' + KIND_VI[c.kind] + (c.kind === 'impact' && c.tone ? ' · tông: ' + (c.tone === 'cost' ? 'tác hại' : 'lợi ích') : '')];
  if (c.sentence) lines.push('Câu chủ đề: ' + c.sentence);
  if (c.stakeholder) lines.push('Stakeholder trong câu: ' + c.stakeholder);
  if (c.role) lines.push(ROLE_LINE + c.role);
  lines.push('vị trí 0 · điểm đầu: ' + (c.start.trim() || '(trống)'));
  mid.forEach((s, i) => lines.push('vị trí ' + (i + 1) + ': ' + s));
  lines.push('vị trí ' + (mid.length + 1) + ' · điểm cuối: ' + (c.end.trim() || '(trống)'));
  return { text: lines.join('\n'), n: mid.length };
}

/**
 * The whole chain with one step marked: the steps before it, the step being written (or just written) in its own
 * place, the steps after it, then the ending point. Each has its own position, so the AI sees exactly where the step
 * sits between its neighbours and the end, and never mistakes it for the end.
 */
export function describeChainAt(c: ChainIn, index: number, current?: string) {
  const all = c.steps.map((x) => x.trim());
  const before = all.slice(0, index).filter(Boolean), after = all.slice(index + 1).filter(Boolean);
  const here = (current ?? all[index] ?? '').trim();
  const lines = ['MẠCH CỦA HỌC SINH', 'Loại mạch: ' + KIND_VI[c.kind] + (c.kind === 'impact' && c.tone ? ' · tông: ' + (c.tone === 'cost' ? 'tác hại' : 'lợi ích') : '')];
  if (c.sentence) lines.push('Câu chủ đề: ' + c.sentence);
  if (c.stakeholder) lines.push('Stakeholder trong câu: ' + c.stakeholder);
  if (c.role) lines.push(ROLE_LINE + c.role);
  lines.push('vị trí 0 · điểm đầu: ' + (c.start.trim() || '(trống)'));
  before.forEach((x, i) => lines.push('vị trí ' + (i + 1) + ': ' + x));
  const at = before.length + 1;
  lines.push('vị trí ' + at + ' · BƯỚC ĐANG XÉT: ' + (here || '(chưa viết)'));
  after.forEach((x, i) => lines.push('vị trí ' + (at + 1 + i) + ': ' + x));
  lines.push('vị trí ' + (at + after.length + 1) + ' · điểm cuối: ' + (c.end.trim() || '(trống)'));
  return { text: lines.join('\n'), at, next: after.length ? 'vị trí ' + (at + 1) : 'điểm cuối' };
}

const HINT_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['q', 'why'],
  properties: { q: { type: 'string' }, why: { type: 'string' } },
};

const CHECK_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['good', 'takeaway', 'notes', 'sample'],
  properties: {
    steps: { type: 'array', items: { type: 'string' } },
    good: { type: 'boolean' },
    takeaway: { type: 'string' },
    notes: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false, required: ['type', 'at', 'text', 'fix'],
        properties: { type: { type: 'string', enum: NOTE_TYPES }, at: { type: 'integer' }, text: { type: 'string' }, fix: { type: 'string' } },
      },
    },
    sample: {
      type: 'array',
      items: { type: 'object', additionalProperties: false, required: ['text', 'tag'], properties: { text: { type: 'string' }, tag: { type: 'string', enum: ['keep', 'edit', 'add'] } } },
    },
  },
};

export async function aiChainHint(userId: string, prompt: Prompt, chain: ChainIn, asked: string[]): Promise<{ q: string; why: string }> {
  const { text } = describeChain(chain);
  const prev = asked.length ? '\n\nCâu đã hỏi (đừng lặp lại):\n' + asked.map((a) => '- ' + a).join('\n') : '';
  const out = await ask<{ q: string; why: string }>({
    userId, kind: 'hint', task: HINT_TASK, schema: HINT_SCHEMA, effort: 'low', maxTokens: 2000, budget: true,
    input: describePrompt(prompt) + '\n\n' + text + prev,
  });
  return { q: (out.q || '').trim(), why: (out.why || '').trim() };
}

const BANK_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['phrases'],
  properties: { phrases: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['en', 'vi'], properties: { en: { type: 'string' }, vi: { type: 'string' } } } } },
};

export interface BankPhrase { en: string; vi: string }

/** English phrases for the whole chain, from its two ends only (never per step). */
export async function aiVocabBank(userId: string, prompt: Prompt, chain: ChainIn): Promise<{ phrases: BankPhrase[] }> {
  const { text } = describeChain({ ...chain, steps: [] });
  const out = await ask<{ phrases: BankPhrase[] }>({
    userId, kind: 'assist', task: BANK_TASK, schema: BANK_SCHEMA, effort: 'low', maxTokens: 2000, budget: true,
    input: describePrompt(prompt) + '\n\n' + text,
  });
  const seen = new Set<string>();
  const phrases = (out.phrases || [])
    .map((x) => ({ en: String(x.en || '').trim().toLowerCase(), vi: String(x.vi || '').trim() }))
    .filter((x) => x.en && x.en.length <= 40 && x.vi && !seen.has(x.en) && !!seen.add(x.en))
    .slice(0, 8);
  return { phrases };
}

/** What the last check said, sent back with "Kiểm tra lại" so the recheck only has to judge those notes. */
export interface PrevCheck { steps: string[]; notes: ChainNote[] }

/**
 * `trusted`: positions (1 = first middle step) whose step is the app's own sample sentence, copied as given. They are
 * taken as right: no note on them, and no jump into them (each was written to follow the step before it); only a jump
 * out of one (to a step the student wrote, or to the ending point) can still be pointed out.
 */
export async function aiChainCheck(userId: string, prompt: Prompt, chain: ChainIn, prev?: PrevCheck | null, trusted: number[] = []): Promise<ChainCheckOut> {
  // A step with arrows in it ("a -> b -> c") is already several steps: split on the arrows here, before the AI reads it (it splits the other kinds of bundle).
  const orig = chain.steps.map((x) => x.trim()).filter(Boolean);
  const pre = orig.flatMap((x) => x.split(/\s*(?:→|->|=>)\s*/).map((y) => y.trim()).filter(Boolean));
  const trustedText = new Set(trusted.filter((i) => i >= 1 && i <= orig.length).map((i) => orig[i - 1]));
  const sent = { ...chain, steps: pre };
  const { text: plain, n } = describeChain(sent);
  const ok = new Set(pre.map((x, i) => (trustedText.has(x) ? i + 1 : 0)).filter((i) => i > 0));
  const text = plain + (ok.size ? '\n\nCÂU MẪU CỦA APP (học sinh chép đúng câu app gợi ý; coi là ĐÚNG, không nhận xét chúng, không báo nhảy bước VÀO chúng): vị trí ' + [...ok].join(', ') + '. Chỉ còn có thể báo nhảy bước TỪ một câu mẫu sang bước học sinh tự viết hoặc sang điểm cuối.' : '');
  // A mạch ý counts once, at its first Kiểm tra (kind chain); checking it again after edits is a fix.
  // A recheck after notes: short prompt, no METHOD, low effort. Otherwise the full read of the chain.
  const out = prev && prev.notes.length
    ? await ask<ChainCheckOut>({
      userId, kind: 'fix', task: CHAIN_RECHECK_TASK, schema: CHECK_SCHEMA, effort: 'low', maxTokens: 1500, grounded: false, budget: RECHECK_BUDGET,
      input: 'ĐỀ BÀI\n' + prompt.text + '\n\nCHUỖI CŨ\nvị trí 0 · điểm đầu: ' + chain.start + '\n' + prev.steps.map((s, i) => 'vị trí ' + (i + 1) + ': ' + s).join('\n') + '\nvị trí ' + (prev.steps.length + 1) + ' · điểm cuối: ' + chain.end
        + '\n\nNHẬN XÉT LẦN TRƯỚC\n' + JSON.stringify(prev.notes) + '\n\nCHUỖI MỚI\n' + text,
    })
    : await ask<ChainCheckOut>({
      userId, kind: prev ? 'fix' : 'chain', task: CHECK_TASK, schema: CHECK_SCHEMA, effort: 'medium', maxTokens: 8000, modelCapMs: 30_000, budget: CHECK_BUDGET,
      input: describePrompt(prompt) + '\n\n' + text,
    });
  // A step that held several things comes back split (full check only): taken when it is a sane list (no step lost, none empty,
  // not too many); then the notes count in it, and the app's sample steps are found again by their text.
  const got = (!prev || !prev.notes.length) && Array.isArray(out.steps) ? out.steps.map((x) => String(x ?? '').trim()).filter(Boolean) : [];
  const cut = got.length >= pre.length && got.length <= 12 && got.every((x) => x.length <= 600) ? got : pre;
  const split = cut.length > orig.length || cut.some((x, i) => x !== orig[i]) ? cut : null;
  const m = (split || pre).length;
  const okNow = split ? new Set(split.map((x, i) => (trustedText.has(x) ? i + 1 : 0)).filter((i) => i > 0)) : ok;
  const notes = (out.notes || [])
    .map((x) => ({ type: x.type, at: Math.round(Number(x.at)), text: (x.text || '').trim(), fix: (x.fix || '').trim() }))
    // A jump sits between `at` and `at + 1`, so it can't start at the ending point; a trait or detail is on a middle step.
    .filter((x) => x.text && NOTE_TYPES.includes(x.type) && (x.type === 'jump' ? x.at >= 0 && x.at <= m : x.at >= 1 && x.at <= m))
    // The app's own sample steps are right: nothing on them, no jump into them.
    .filter((x) => (x.type === 'jump' ? !okNow.has(x.at + 1) : !okNow.has(x.at)));
  // The sample chain only comes with notes (a clean chain needs none), and only from steps that say something.
  const sample = notes.length ? (Array.isArray(out.sample) ? out.sample : [])
    .map((x) => ({ text: String(x?.text || '').trim().slice(0, 400), tag: (x?.tag === 'edit' || x?.tag === 'add' ? x.tag : 'keep') as SampleStep['tag'] }))
    .filter((x) => x.text).slice(0, 10) : [];
  // `summary` carries the takeaway: what to remember about this chain: define the start, what it changes for whom, and that change, each precisely (shown once the chain holds).
  return { notes, summary: String((out as { takeaway?: string }).takeaway || '').trim().slice(0, 460), good: !!out.good && !notes.some((x) => BREAKS.includes(x.type)), sample, ...(split ? { steps: split } : {}) };
}

export interface NoteCheckOut { fixed: boolean; why: string }

/**
 * Enter on a step that had a note: does the chain now do what the note asked? One note, a short prompt, low effort,
 * so the card can collapse (or say what is still missing) right away.
 */
export async function aiNoteCheck(userId: string, prompt: Prompt, chain: ChainIn, note: ChainNote): Promise<NoteCheckOut> {
  const { text } = describeChain(chain);
  const out = await ask<{ fixed: unknown; why: unknown }>({
    userId, kind: 'fix', task: NOTE_CHECK_TASK, effort: 'low', noLite: 'last', maxTokens: 500, grounded: false, budget: NOTE_BUDGET,
    schema: { type: 'object', additionalProperties: false, required: ['fixed', 'why'], properties: { fixed: { type: 'boolean' }, why: { type: 'string' } } },
    input: 'ĐỀ BÀI\n' + prompt.text + '\n\nNHẬN XÉT CẦN XÉT\nloại: ' + note.type + ' · vị trí lúc nhận xét: ' + note.at + '\nvấn đề: ' + note.text + '\ncách sửa: ' + (note.fix || '(không có)') + '\n\n' + text,
  });
  return { fixed: !!out.fixed, why: out.fixed ? '' : String(out.why || '').trim().slice(0, 300) };
}

/** Rough guard against oversized or malformed chain input from the browser. */
export function readChain(x: unknown): ChainIn | null {
  if (!x || typeof x !== 'object') return null;
  const c = x as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === 'string' && v.length <= max ? v.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '') : null);
  const kind = c.kind === 'cause' || c.kind === 'impact' || c.kind === 'solution' ? c.kind : null;
  const start = str(c.start, 600), end = str(c.end, 600);
  if (!kind || start === null || end === null || !Array.isArray(c.steps) || c.steps.length > 12) return null;
  const steps = c.steps.map((s) => str(s, 600));
  if (steps.some((s) => s === null)) return null;
  return {
    kind, start, end, steps: steps as string[],
    tone: c.tone === 'benefit' || c.tone === 'cost' ? c.tone : null,
    sentence: str(c.sentence, 600) || undefined,
    stakeholder: str(c.stakeholder, 200) || undefined,
    role: str(c.role, 300) || undefined,
  };
}
