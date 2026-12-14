import type { ModelId } from './ModelLogos';

/** 1 USD = 28.500 VND (the middle of 28–29 nghìn): every money figure in the admin uses this one rate. OpenRouter bills in dollars. */
export const VND_RATE = 28_500;
/** "12.345 ₫"; under 10 ₫ one decimal ("3,4 ₫") so tiny per-call costs don't show as 0. */
export const vnd = (usd: number) => { const v = usd * VND_RATE; return (v > 0 && v < 10 ? v.toFixed(1).replace('.', ',') : Math.round(v).toLocaleString('vi-VN')) + ' ₫'; };
/** Which logo a model name gets. */
export const logoOf = (model: string): ModelId => (/gemini/i.test(model) ? 'gemini' : /muse|meta/i.test(model) ? 'muse' : /glm/i.test(model) ? 'glm' : 'claude');
