/** The "just went Pro" moment: the pricing page sets a flag, the home page reads it once (the colours spread over the page, then a short walk through what Pro gives). */
const KEY = 'hnhv-pro-welcome';
let active: boolean | null = null;

/** Called when a student has just gone Pro, right before they are sent to the home page. */
export function markProWelcome() {
  try { sessionStorage.setItem(KEY, '1'); } catch { /* private mode: no celebration, nothing else lost */ }
  active = null;
}

/** True once, on the home page right after going Pro (read again, it keeps the same answer until the walk ends). */
export function proWelcomeActive(): boolean {
  if (typeof window === 'undefined') return false;
  if (active === null) {
    try { active = sessionStorage.getItem(KEY) === '1'; sessionStorage.removeItem(KEY); } catch { active = false; }
  }
  return active;
}

export function endProWelcome() { active = false; }
