/** Phát triển ý attempts (drill_attempt): one row per mạch ý that passed Kiểm tra, plus the paragraph written from it. */
import { getCloudflareContext } from '@opennextjs/cloudflare';
import type { DrillAttempt, DrillErr } from '@/features/drill/drill-attempts';

const db = async () => (await getCloudflareContext({ async: true })).env.DB;
const parse = <T,>(s: string | null, fallback: T): T => { try { return s ? (JSON.parse(s) as T) : fallback; } catch { return fallback; } };

/** The student's attempts, newest first (at most 500). */
export async function listDrillAttempts(userId: string): Promise<DrillAttempt[]> {
  const rows = (await (await db()).prepare('select "id", "statementId", "createdAt", "errs", "paragraph", "paraErrs" from "drill_attempt" where "userId" = ? order by "createdAt" desc limit 500').bind(userId)
    .all<{ id: string; statementId: string; createdAt: number; errs: string; paragraph: string | null; paraErrs: string | null }>()).results;
  return rows.map((r) => ({ id: r.id, statementId: r.statementId, createdAt: r.createdAt, errs: parse(r.errs, []), paragraph: r.paragraph, paraErrs: parse(r.paraErrs, []) }));
}

/** A new attempt; returns its id. */
export async function addDrillAttempt(userId: string, statementId: string, steps: string[], errs: DrillErr[]) {
  const id = crypto.randomUUID();
  await (await db()).prepare('insert into "drill_attempt" ("id", "userId", "statementId", "createdAt", "steps", "errs") values (?, ?, ?, ?, ?, ?)')
    .bind(id, userId, statementId, Date.now(), JSON.stringify(steps), JSON.stringify(errs)).run();
  return id;
}

/** Saves the paragraph written from an attempt and its first review's comments (only once: later reviews don't overwrite). */
export async function setDrillParagraph(userId: string, id: string, paragraph: string, paraErrs: DrillErr[]) {
  await (await db()).prepare('update "drill_attempt" set "paragraph" = ?, "paraErrs" = ? where "id" = ? and "userId" = ? and "paragraph" is null')
    .bind(paragraph, JSON.stringify(paraErrs), id, userId).run();
}

/** The statements the student has finished (at least one attempt passed), for the library's ✓. */
export async function drillDoneIds(userId: string): Promise<string[]> {
  const rows = (await (await db()).prepare('select distinct "statementId" from "drill_attempt" where "userId" = ?').bind(userId).all<{ statementId: string }>()).results;
  return rows.map((r) => r.statementId);
}
