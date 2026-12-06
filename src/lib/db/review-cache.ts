import { getCloudflareContext } from '@opennextjs/cloudflare';

/**
 * Finished essay gradings by fingerprint (see `essayFingerprint`): the same essay sent again gets the stored review back,
 * so it always gets the same band, and it takes no grading. Kept as long as tickets (60 days).
 */
const KEEP_MS = 60 * 24 * 60 * 60 * 1000;
const MAX_BYTES = 256 * 1024;

async function db() {
  return (await getCloudflareContext({ async: true })).env.DB;
}

export async function getCachedReview(userId: string, hash: string): Promise<unknown | null> {
  const row = await (await db()).prepare('select review from review_cache where userId = ? and hash = ? and createdAt > ?').bind(userId, hash, Date.now() - KEEP_MS).first<{ review: string }>();
  if (!row) return null;
  try { return JSON.parse(row.review); } catch { return null; }
}

/** Stores (or replaces) a finished review; false when it is too large. */
export async function putCachedReview(userId: string, hash: string, review: unknown): Promise<boolean> {
  const body = JSON.stringify(review);
  if (body.length > MAX_BYTES) return false;
  const d = await db();
  await d.batch([
    d.prepare('delete from review_cache where createdAt < ?').bind(Date.now() - KEEP_MS),
    d.prepare('insert into review_cache (userId, hash, review, createdAt) values (?, ?, ?, ?) on conflict (userId, hash) do update set review = excluded.review, createdAt = excluded.createdAt').bind(userId, hash, body, Date.now()),
  ]);
  return true;
}
