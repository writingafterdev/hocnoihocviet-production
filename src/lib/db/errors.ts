import { getCloudflareContext } from '@opennextjs/cloudflare';
import { errorType } from '@/lib/error-types';

async function db() {
  return (await getCloudflareContext({ async: true })).env.DB;
}

/** One saved error type of one grading: how many times it came up, and one example of the words and their fix. */
export interface SavedError { id: string; kind: string; crit: string; n: number; bad: string; good: string; at: number }

export const ERROR_LIBRARY_MAX = 3000;

export async function listErrors(userId: string): Promise<SavedError[]> {
  const { results } = await (await db()).prepare('select id, kind, crit, n, bad, good, at from error_library where userId = ? order by at desc limit ?').bind(userId, ERROR_LIBRARY_MAX).all<SavedError>();
  return results;
}

/** Saves (or re-saves) rows; unknown types are skipped. Returns false when the library is full. */
export async function saveErrors(userId: string, rows: { id: string; kind: string; n: number; bad: string; good: string }[]): Promise<boolean> {
  const d = await db(), now = Date.now();
  const have = await d.prepare('select count(*) as c from error_library where userId = ?').bind(userId).first<{ c: number }>();
  if ((have?.c ?? 0) + rows.length > ERROR_LIBRARY_MAX) return false;
  const stmts = rows.flatMap((r) => {
    const t = errorType(r.kind);
    return t ? [d.prepare('insert into error_library (userId, id, kind, crit, n, bad, good, at) values (?, ?, ?, ?, ?, ?, ?, ?) on conflict (userId, id) do update set n = excluded.n, bad = excluded.bad, good = excluded.good, at = excluded.at').bind(userId, r.id, t.id, t.crit, r.n, r.bad, r.good, now)] : [];
  });
  if (stmts.length) await d.batch(stmts);
  return true;
}

export async function deleteErrors(userId: string, ids: string[]) {
  const d = await db();
  if (ids.length) await d.batch(ids.map((id) => d.prepare('delete from error_library where userId = ? and id = ?').bind(userId, id)));
}
