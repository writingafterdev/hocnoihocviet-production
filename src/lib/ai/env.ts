import { getCloudflareContext } from '@opennextjs/cloudflare';
import { geminiKeys } from './providers/gemini';

export async function env() {
  return (await getCloudflareContext({ async: true })).env;
}

/** An AI provider is set: Gemini (GEMINI_API_KEYS / GEMINI_API_KEY, used first) or the Anthropic-compatible one. */
export const configured = (e: CloudflareEnv) => geminiKeys(e).length > 0 || !!e.ANTHROPIC_API_KEY;

export async function aiConfigured() {
  return configured(await env());
}
