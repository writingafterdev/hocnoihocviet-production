import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getAdmin, notFound } from '@/lib/admin';
import { vnDay } from '@/lib/ai/config';
import { geminiKeys, geminiModels, keyTail, keyUse, kindUse, modelUse, probeKeys, probeModels } from '@/lib/ai/providers/gemini';
import { json } from '@/lib/http';


/**
 * Admin "Mô hình AI": which provider is on, the Gemini models in rotation order, and per model today and over 7 days how
 * many calls it answered, how many times it was used up, how many failed, tokens and average time.
 */
export async function GET(request: Request) {
  if (!(await getAdmin(request))) return notFound();
  const { env } = await getCloudflareContext({ async: true });
  const gemini = geminiKeys(env).length > 0;
  const today = vnDay(0);
  const rows = gemini ? await modelUse(env, vnDay(6)).catch(() => []) : [];
  const models = geminiModels(env).map((model) => {
    const mine = rows.filter((r) => r.model === model), t = mine.find((r) => r.day === today);
    const week = mine.reduce((a, r) => ({ ok: a.ok + r.ok, limited: a.limited + r.limited, failed: a.failed + r.failed }), { ok: 0, limited: 0, failed: 0 });
    return {
      model,
      today: { ok: t?.ok || 0, limited: t?.limited || 0, failed: t?.failed || 0, tokens: (t?.inputTokens || 0) + (t?.outputTokens || 0), avgMs: t && t.ok ? Math.round(t.ms / Math.max(1, t.ok + t.failed + t.limited)) : null },
      week,
      last: t?.lastStatus ? { status: t.lastStatus, at: t.lastAt } : null,
    };
  });
  // Each key by its last 4 characters (never the key itself): today's answered, used-up and refused calls, and the last status.
  const keyRows = gemini ? await keyUse(env, today).catch(() => []) : [];
  const keyList = geminiKeys(env).map((key, i) => {
    const r = keyRows.find((x) => x.tail === keyTail(key));
    return { n: i + 1, tail: keyTail(key), today: { ok: r?.ok || 0, limited: r?.limited || 0, bad: r?.bad || 0 }, last: r?.lastStatus ? { status: r.lastStatus, at: r.lastAt } : null };
  });
  const byKind = await kindUse(env, vnDay(6)).catch(() => []);
  return json({
    byKind,
    keyList: gemini ? keyList : [],
    provider: gemini ? 'gemini' : env.ANTHROPIC_API_KEY ? 'anthropic' : 'none',
    keys: geminiKeys(env).length,
    custom: !!env.GEMINI_MODELS,
    fallback: env.ANTHROPIC_API_KEY ? (env.AI_MODEL || 'claude') + ' · ' + (env.AI_BASE_URL ? new URL(env.AI_BASE_URL).host : 'api.anthropic.com') : null,
    models: gemini ? models : [],
  });
}

/**
 * "Kiểm tra từng mô hình": one tiny request per model (uses one request of each model's free allowance).
 * With ?what=keys, "Kiểm tra từng khoá": one tiny request per key instead.
 */
export async function POST(request: Request) {
  if (!(await getAdmin(request))) return notFound();
  const { env } = await getCloudflareContext({ async: true });
  if (new URL(request.url).searchParams.get('what') === 'keys') return json({ keys: await probeKeys(env) });
  return json({ results: await probeModels(env) });
}
