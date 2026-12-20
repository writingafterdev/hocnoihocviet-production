import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getAdmin, maskEmail, notFound } from '@/lib/admin';
import { POOL_LIMIT, vnDay } from '@/lib/ai/config';
import { studentsPage } from '@/lib/db/admin';
import { json } from '@/lib/http';


/** ?q=&filter=all|active|limit|idle&offset=&limit= → one page of students with their activity. Emails are masked. */
export async function GET(request: Request) {
  if (!(await getAdmin(request))) return notFound();
  const { env } = await getCloudflareContext({ async: true });
  const sp = new URL(request.url).searchParams;
  const q = (sp.get('q') || '').trim().slice(0, 60).replace(/[\\%_]/g, (c) => '\\' + c);
  const filter = ['active', 'limit', 'idle', 'pro', 'macro', 'free'].includes(sp.get('filter') || '') ? sp.get('filter') : 'all';
  const limit = Math.min(50, Math.max(1, Number(sp.get('limit')) || 10));
  const offset = Math.max(0, Number(sp.get('offset')) || 0);
  const now = Date.now(), today = vnDay(0), week = vnDay(6);

  const { total, results } = await studentsPage(env.DB, { q, filter, limit, offset, now, today, week });

  return json({
    total: total?.n || 0, limit: POOL_LIMIT.day,
    items: results.map((r) => ({
      id: r.id, name: r.name || '(chưa đặt tên)', email: maskEmail(r.email), joined: r.createdAt,
      lastActive: Math.max(r.lastAttempt || 0, r.lastSession ? Date.parse(r.lastSession) || 0 : 0) || null,
      essays: r.essays, chains: r.chains, vocab: r.vocab, usedToday: r.usedToday, aiUsd: r.aiUsd,
      plan: r.proSource ? 'pro' : r.macro ? 'macro' : 'free', proSource: r.proSource, proUntil: r.proUntil,
    })),
  });
}
