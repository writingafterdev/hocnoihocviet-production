import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * AI calls made inside Thử thách / Dùng thử do not count against anyone's allowance. A route that has checked the call belongs to the
 * student's own run runs its work inside `runExempt`, and `reserve` (quota.ts) lets those calls through without taking a use.
 */
const store = new AsyncLocalStorage<{ exempt: true }>();
export const runExempt = <T>(fn: () => T): T => store.run({ exempt: true }, fn);
export const isExempt = () => !!store.getStore()?.exempt;
