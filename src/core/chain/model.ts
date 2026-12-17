import type { Chain, Level, PromptSpec, Shape } from '@/core/chain/types';

export const shapeOf = (spec: PromptSpec, c: Chain): Shape =>
  (spec.questions.find((q) => q.n === (c.q || 1)) || { shape: 'verdict' as Shape }).shape;

export const hasVerdict = (spec: PromptSpec) => spec.questions.some((q) => q.shape === 'verdict');

/** Rope end labels from the verdict question. */
export function sidesOf(spec: PromptSpec): [string, string] {
  const v = spec.questions.find((q) => q.shape === 'verdict');
  return (v && v.sides) || ['Phản đối', 'Đồng ý'];
}




export const filledSteps = (c: Chain) => c.steps.filter((s) => s.trim()).length;

/** The upstream (system) steps of a cause chain; the last step is always the individual's. */
export const upstreamSteps = (c: Chain) => c.steps.slice(0, Math.min(c.sys || 0, Math.max(0, c.steps.length - 1)));

/** A cause chain is Hệ thống once it has a written upstream step, Cá nhân while it stops at the individual. */
export function levelOf(c: Chain): Level | null {
  if (filledSteps(c) === 0) return null;
  if (upstreamSteps(c).some((s) => s.trim())) return 'Hệ thống';
  return c.sys === undefined && c.level === 'Hệ thống' ? 'Hệ thống' : 'Cá nhân';
}


