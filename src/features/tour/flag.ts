/**
 * The guest tour (/thu): the real workspace on the hand-written sample, with nothing sent anywhere.
 * While it is on, every AI call and every save stops in the browser and the tour shows a note instead.
 */
export const tour = { on: false };

const EVENT = 'hnhv-tour-blocked';

/** Called where a request would have gone out. */
export function tourBlocked() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENT));
}

export function onTourBlocked(fn: () => void) {
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
}
