import { getCloudflareContext } from '@opennextjs/cloudflare';
import { geminiKeys } from './providers/gemini';
import { vilaoConfigured } from './providers/vilao';

export async function env() {
  return (await getCloudflareContext({ async: true })).env;
}

/** An AI provider is set: Gemini (GEMINI_API_KEYS / GEMINI_API_KEY) or Vilao (VILAO_API_KEY). */
export const configured = (e: CloudflareEnv) => geminiKeys(e).length > 0 || vilaoConfigured(e);

export async function aiConfigured() {
  return configured(await env());
}
