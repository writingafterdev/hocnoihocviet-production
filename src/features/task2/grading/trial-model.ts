/**
 * Admin only: the model to try for the next grading ("" = the normal route). Kept in this browser; every essay-review call carries it
 * (reviewBody), and the server obeys it only for an admin. A tool to compare models on the same essay, not a student feature.
 */
export const TRIAL_MODELS = [
  { id: '', label: 'Model: như thường' },
  { id: 'mistral-nano', label: 'Mistral 5 Nano' },
  { id: 'vilao', label: 'Vilao' },
  { id: 'muse-glimmer', label: 'Muse Glimmer 1.5' },
  { id: 'deepseek', label: 'DeepSeek V4.1 Flash (rẻ nhất)' },
] as const;
const KEY = 'trial-model';
export const getTrialModel = (): string => {
  if (typeof window === 'undefined') return '';
  const v = window.localStorage.getItem(KEY) || '';
  return TRIAL_MODELS.some((m) => m.id === v) ? v : '';
};
export const setTrialModel = (id: string) => { if (typeof window !== 'undefined') window.localStorage.setItem(KEY, id); };
