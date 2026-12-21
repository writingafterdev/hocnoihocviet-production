/** The element a guide step points at, if it is on screen. A page that lives in the top menu is pointed at through the menu button where the menu is folded (phone, small window). */
export function tourTarget(name: string): { el: HTMLElement; inMenu: boolean } | null {
  const shown = (n: string) => [...document.querySelectorAll<HTMLElement>(`[data-tour="${n}"]`)].find((e) => e.getClientRects().length > 0);
  const el = shown(name);
  if (el) return { el, inMenu: false };
  const menu = name.startsWith('nav:') ? shown('menu') : undefined;
  return menu ? { el: menu, inMenu: true } : null;
}

/** Whether a guide has this step at all: its place is on the page (it may still be loading in), or in the folded menu. */
export const tourHas = (name: string) => !!document.querySelector(`[data-tour="${name}"]`) && (!name.startsWith('nav:') || !!tourTarget(name));
