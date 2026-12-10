/**
 * Tells Google Analytics that something happened (a button pressed, a step finished). Only the event's name goes out,
 * with at most a few plain labels: never the student's name, email or anything they wrote. A no-op where Analytics isn't
 * loaded (the dev server, a blocker).
 */
export function track(name: string, params?: Record<string, string | number | boolean>) {
  try { (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag?.('event', name, params); } catch { /* analytics must never break the app */ }
}

const sent = new Set<string>();
/** The same, but only the first time for this `key` in this visit (a step reached, a milestone crossed), so a re-render never counts twice. */
export function trackOnce(key: string, name: string, params?: Record<string, string | number | boolean>) {
  if (sent.has(key)) return;
  sent.add(key);
  track(name, params);
}
