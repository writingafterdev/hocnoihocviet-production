import { getCloudflareContext } from '@opennextjs/cloudflare';

async function db() {
  return (await getCloudflareContext({ async: true })).env.DB;
}

export interface SavedThing { crit: string; title: string; note: string; bad: string; good: string }
export interface SavedRecap { id: string; promptId: string; prompt: string; things: SavedThing[]; at: number }

export const RECAP_MAX = 200;

export async function listRecaps(userId: string): Promise<SavedRecap[]> {
  const { results } = await (await db()).prepare('select id, promptId, prompt, things, at from recap_saved where userId = ? order by at desc limit ?').bind(userId, RECAP_MAX).all<{ id: string; promptId: string; prompt: string; things: string; at: number }>();
  return results.flatMap((r) => { try { return [{ ...r, things: JSON.parse(r.things) as SavedThing[] }]; } catch { return []; } });
}

/** Saves (or refreshes) one summary. Returns false when the student already has RECAP_MAX others. */
export async function saveRecap(userId: string, r: { id: string; promptId: string; prompt: string; things: SavedThing[] }): Promise<boolean> {
  const d = await db();
  const have = await d.prepare('select count(*) as c, sum(id = ?2) as me from recap_saved where userId = ?1').bind(userId, r.id).first<{ c: number; me: number | null }>();
  if ((have?.c ?? 0) >= RECAP_MAX && !have?.me) return false;
  await d.prepare('insert into recap_saved (userId, id, promptId, prompt, things, at) values (?, ?, ?, ?, ?, ?) on conflict (userId, id) do update set things = excluded.things, prompt = excluded.prompt, at = excluded.at')
    .bind(userId, r.id, r.promptId, r.prompt, JSON.stringify(r.things), Date.now()).run();
  return true;
}

export async function deleteRecap(userId: string, id: string) {
  await (await db()).prepare('delete from recap_saved where userId = ? and id = ?').bind(userId, id).run();
}
