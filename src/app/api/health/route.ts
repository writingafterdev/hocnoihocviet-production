import { geminiKeys, geminiModels } from '@/lib/ai/providers/gemini';
import { vilaoConfigured } from '@/lib/ai/providers/vilao';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { json } from '@/lib/http';

/**
 * Setup check: database tables and which secrets are present (never their values).
 * Safe to leave public; it reveals nothing a visitor could use.
 */
export async function GET(request: Request) {
  const { env } = await getCloudflareContext({ async: true });
  let tables: string[] | string;
  try {
    const { results } = await env.DB.prepare("select name from sqlite_master where type = 'table' and name not like '\\_cf%' escape '\\' order by name").all<{ name: string }>();
    tables = results.map((r) => r.name);
  } catch (e) {
    tables = 'error: ' + (e instanceof Error ? e.message : String(e));
  }
  const need = ['user', 'session', 'account', 'verification', 'attempt', 'ai_usage', 'vocab_progress'];
  return json({
    origin: new URL(request.url).origin,
    host: request.headers.get('host'),
    database: { tables, ready: Array.isArray(tables) && need.every((t) => tables.includes(t)) },
    secrets: {
      BETTER_AUTH_SECRET: !!env.BETTER_AUTH_SECRET && env.BETTER_AUTH_SECRET.length >= 32,
      GOOGLE_CLIENT_ID: !!env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_ID.endsWith('.apps.googleusercontent.com'),
      GOOGLE_CLIENT_SECRET: !!env.GOOGLE_CLIENT_SECRET,
      VILAO_API_KEY: vilaoConfigured(env),
    },
    // The two providers (see lib/ai/ask.ts); the key count is shown, never the keys.
    ai: { vilao: vilaoConfigured(env), gemini: { keys: geminiKeys(env).length, models: geminiModels(env) } },
  });
}
