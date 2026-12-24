import { getCloudflareContext } from '@opennextjs/cloudflare';
import { closesAt, openAt } from '@/core/challenge/open';

const db = async () => (await getCloudflareContext({ async: true })).env.DB;

/** A switch the admin flips (migration 0035). */
export async function getSetting(key: string): Promise<string | null> {
  const r = await (await db()).prepare('select value from app_setting where key = ?').bind(key).first<{ value: string }>();
  return r ? r.value : null;
}

export async function setSetting(key: string, value: string) {
  await (await db()).prepare('insert into app_setting (key, value) values (?, ?) on conflict (key) do update set value = excluded.value').bind(key, value).run();
}

/** Whether AI is paused outside Thử thách for accounts that are free and did not buy the document (off until the admin turns it on). */
export async function aiPaused() { return (await getSetting('ai_pause')) === '1'; }

/** Whether Thử thách and the buyers' "Dùng thử cùng mình" are open (on unless the admin turned them off, or the time set for closing has passed). Closed is closed for everyone, also those half way: only a gift already earned can still be opened. */
export async function challengeOpen() { return openAt(await getSetting('challenge_open'), Date.now()); }

/** When it closes by itself, for the admin's page (null: no time set, or already closed). */
export async function challengeCloses() { return closesAt(await getSetting('challenge_open'), Date.now()); }
