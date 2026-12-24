import { getCloudflareContext } from '@opennextjs/cloudflare';
import { isGuideId, type GuideId } from '@/core/guide/ids';

async function db() {
  return (await getCloudflareContext({ async: true })).env.DB;
}

/** The first-time guides this student has already been shown. */
export async function seenGuides(userId: string): Promise<GuideId[]> {
  const { results } = await (await db()).prepare('select "id" from "guide_seen" where "userId" = ?').bind(userId).all<{ id: string }>();
  return results.map((r) => r.id).filter(isGuideId);
}

export async function markGuideSeen(userId: string, id: GuideId) {
  await (await db()).prepare('insert into "guide_seen" ("userId", "id", "at") values (?, ?, ?) on conflict do nothing').bind(userId, id, Date.now()).run();
}
