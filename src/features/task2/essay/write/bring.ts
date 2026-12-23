/** Brings a comment or its words into view. Inside `data-own-scroll` only that box moves: on the landing page the page itself must stay where it is. */
export function bring(el: Element | null | undefined, block: 'start' | 'center' = innerWidth <= 700 ? 'start' : 'center') {
  if (!el) return;
  const own = el.closest('[data-own-scroll]');
  if (!own) { el.scrollIntoView({ block, behavior: 'smooth' }); return; }
  const a = el.getBoundingClientRect(), b = own.getBoundingClientRect();
  own.scrollBy({ top: a.top - b.top - (block === 'start' ? 12 : Math.max(12, (b.height - a.height) / 2)), behavior: 'smooth' });
}
