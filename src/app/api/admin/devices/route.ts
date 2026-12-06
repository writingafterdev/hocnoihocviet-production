import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getAdmin, maskEmail, notFound } from '@/lib/admin';
import { vnDay } from '@/lib/ai/config';
import { json } from '@/lib/http';

/** Browsers used by two or more accounts in the last 30 days, with each account and what the browser used today. */
export async function GET(request: Request) {
  if (!(await getAdmin(request))) return notFound();
  const { env } = await getCloudflareContext({ async: true });
  const since = Date.now() - 30 * 86_400_000;
  const { results } = await env.DB.prepare(`
    select s.device, s.userId, s.firstSeen, s.lastSeen, u.name, u.email, u.createdAt,
      (select coalesce(sum(count), 0) from device_usage d where d.device = s.device and d.day = ?2) as deviceToday
    from device_seen s join "user" u on u.id = s.userId
    where s.device in (select device from device_seen where lastSeen > ?1 group by device having count(*) >= 2)
    order by s.device, s.firstSeen`).bind(since, vnDay(0)).all<{ device: string; userId: string; firstSeen: number; lastSeen: number; name: string | null; email: string; createdAt: string; deviceToday: number }>();

  const map = new Map<string, { device: string; today: number; lastSeen: number; accounts: { id: string; name: string; email: string; joined: string; firstSeen: number; lastSeen: number }[] }>();
  for (const r of results) {
    const g = map.get(r.device) || { device: r.device.slice(0, 8), today: r.deviceToday, lastSeen: 0, accounts: [] };
    g.lastSeen = Math.max(g.lastSeen, r.lastSeen);
    g.accounts.push({ id: r.userId, name: r.name || '(chưa đặt tên)', email: maskEmail(r.email), joined: r.createdAt, firstSeen: r.firstSeen, lastSeen: r.lastSeen });
    map.set(r.device, g);
  }
  const items = [...map.values()].sort((a, b) => b.accounts.length - a.accounts.length || b.lastSeen - a.lastSeen).slice(0, 50);
  return json({ total: map.size, items });
}
