/** What students send to be checked ("submission"), and everything one student has written, for the owner (Quản trị → Học viên). */
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { findDrillStatement } from '@/content/drill';
import { findMbxPrompt } from '@/content/missbacxiu';
import { findPrompt } from '@/content/prompts';
import { plainSentence } from '@/content/statements';
import { essayRow, essayWork, groupChains, type EssayRow, type EssayWork, type ParagraphWork, type PassedChain, type SentChain, type StudentWork } from '@/core/admin/work';
import type { Attempt } from '@/core/attempt/types';
import type { DrillErr } from '@/core/drill/attempts';
import { maskEmail } from '@/lib/admin';
import { SKIPPED } from './drill';

const db = async () => (await getCloudflareContext({ async: true })).env.DB;
const parse = <T,>(s: string | null, fallback: T): T => { try { return s ? (JSON.parse(s) as T) : fallback; } catch { return fallback; } };

/** Keeps one thing a student sent, with the AI's answer (or its error). Never gets in the way of the answer itself. */
export async function keepSubmission(userId: string, kind: 'chain' | 'paragraph', ref: string, data: unknown) {
  try {
    await (await db()).prepare('insert into "submission" ("userId", "at", "kind", "ref", "data") values (?, ?, ?, ?, ?)').bind(userId, Date.now(), kind, ref, JSON.stringify(data)).run();
  } catch { /* not worth failing the check for */ }
}

const ESSAYS = 100, SENT = 400;
const promptText = (id: string) => findPrompt(id)?.text || findMbxPrompt(id)?.text || '';

/** Everything one student has written; null when there is no such student. */
export async function studentWork(userId: string): Promise<StudentWork | null> {
  const d = await db(), now = Date.now();
  const u = await d.prepare(`select u.id, u.name, u.email, u.createdAt,
      exists (select 1 from pro p where p.userId = u.id and (p.until is null or p.until > ?2)) as pro,
      exists (select 1 from buyer b where b.email = lower(u.email)) as macro from "user" u where u.id = ?1`).bind(userId, now)
    .first<{ id: string; name: string; email: string; createdAt: string; pro: number; macro: number }>();
  if (!u) return null;
  const [att, sub, drill, run] = await Promise.all([
    d.prepare('select data from attempt where userId = ? order by updatedAt desc limit ?').bind(userId, ESSAYS).all<{ data: string }>(),
    d.prepare('select "at", "kind", "ref", "data" from "submission" where "userId" = ? order by "at" desc limit ?').bind(userId, SENT).all<{ at: number; kind: string; ref: string; data: string }>(),
    d.prepare('select "statementId", "createdAt", "steps", "errs", "paragraph", "paraErrs" from "drill_attempt" where "userId" = ? order by "createdAt" desc limit ?').bind(userId, SENT)
      .all<{ statementId: string; createdAt: number; steps: string; errs: string; paragraph: string | null; paraErrs: string | null }>(),
    d.prepare('select "paragraph", "paraDoneAt", "startedAt" from "challenge_run" where "userId" = ?').bind(userId).first<{ paragraph: string | null; paraDoneAt: number | null; startedAt: number }>(),
  ]);

  const essays = att.results.map((r) => parse<Attempt | null>(r.data, null)).filter((a): a is Attempt => !!a?.essay).map((a) => essayRow(a, promptText(a.promptId))).filter((x): x is EssayRow => !!x);

  const sent: SentChain[] = [], paragraphs: ParagraphWork[] = [];
  for (const r of sub.results) {
    const x = parse<Record<string, unknown>>(r.data, {});
    if (r.kind === 'chain') sent.push({ at: r.at, ref: r.ref, sentence: '', start: '', end: '', steps: [], notes: [], good: false, ...x } as SentChain);
    else paragraphs.push({ at: r.at, sentence: '', text: '', notes: [], ...x } as ParagraphWork);
  }
  const passed: PassedChain[] = [];
  for (const r of drill.results) {
    const s = findDrillStatement(r.statementId), sentence = s ? plainSentence(s.sentence) : promptText(r.statementId);
    const steps = parse<string[]>(r.steps, []).filter((x) => x !== SKIPPED);
    if (steps.length) passed.push({ at: r.createdAt, ref: r.statementId, sentence, start: s?.start || '', end: s?.end || '', steps, errs: parse<DrillErr[]>(r.errs, []).map((e) => ({ label: e.label, text: e.quote, fix: e.fix })) });
    if (r.paragraph && r.paragraph !== SKIPPED) paragraphs.push({ at: r.createdAt, sentence, text: r.paragraph, notes: parse<DrillErr[]>(r.paraErrs, []).map((e) => ({ label: e.label, quote: e.quote, text: '', fix: e.fix })) });
  }
  if (run?.paragraph && run.paragraph !== SKIPPED) paragraphs.push({ at: run.paraDoneAt || run.startedAt, sentence: 'Đoạn văn trong Thử thách', text: run.paragraph, notes: [] });
  // The same text can be kept twice (as sent, and with its mạch ý): the one as sent has the fuller comments and comes first here.
  const seen = new Set<string>();
  const once = paragraphs.filter((p) => { const k = p.text.trim(); if (!p.error && seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => b.at - a.at);

  return { student: { id: u.id, name: u.name || '(chưa đặt tên)', email: maskEmail(u.email), joined: u.createdAt, plan: u.pro ? 'pro' : u.macro ? 'macro' : 'free' }, essays, more: att.results.length === ESSAYS, chains: groupChains(sent, passed), paragraphs: once };
}

/** One essay of a student, with every version kept. */
export async function studentEssay(userId: string, id: string): Promise<EssayWork | null> {
  const r = await (await db()).prepare('select data from attempt where id = ? and userId = ?').bind(id, userId).first<{ data: string }>();
  const a = r && parse<Attempt | null>(r.data, null);
  return a?.essay ? essayWork(a, promptText(a.promptId)) : null;
}
