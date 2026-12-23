import { VND_PER_USD } from '@/lib/ai/config';
import type { ModelId } from './ModelLogos';

/** "12.345 ₫"; under 10 ₫ one decimal ("3,4 ₫") so tiny per-call costs don't show as 0. Costs are stored in dollars at VND_PER_USD, so this gives back what Vilao charged. */
export const vnd = (usd: number) => { const v = usd * VND_PER_USD; return (v > 0 && v < 10 ? v.toFixed(1).replace('.', ',') : Math.round(v).toLocaleString('vi-VN')) + ' ₫'; };
/** Which logo a model name gets. "old" = the models used before 23/12/2026 (Muse, GLM, Claude...), still in the log. */
export const logoOf = (model: string): ModelId => (/gemini|gemma/i.test(model) ? 'gemini' : /^(chib|chim|creq|deepsek)(\/|$)|vilao/i.test(model) ? 'deepseek' : 'old');
