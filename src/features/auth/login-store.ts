/** Any button can ask for the sign-in card: `openLogin('/pricing')` opens it right where the student is, and signing in brings them back to that page. */
const EVENT = 'hnhv:login';

export const openLogin = (next?: string) => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<string>(EVENT, { detail: next ?? location.pathname + location.search }));
};

export const onLoginRequest = (cb: (next: string) => void) => {
  const h = (e: Event) => cb((e as CustomEvent<string>).detail);
  window.addEventListener(EVENT, h);
  return () => window.removeEventListener(EVENT, h);
};

/** For a sign-in link: a plain click opens the card in place; a new-tab click still follows the href to /login. */
export const loginClick = (next?: string) => (e: { preventDefault: () => void; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; button: number }) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  e.preventDefault();
  openLogin(next);
};
