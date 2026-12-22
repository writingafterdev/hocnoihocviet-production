'use client';

import { useEffect } from 'react';

const FIELD = 'textarea, input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=range]):not([type=file]), [contenteditable=true]';
/** The sheets that slide up from the bottom of the page on a phone (see globals.css). */
const SHEET = '.pv-sheet, .pv-card:has(.co-fold[data-open]), .ws-notes:has([data-on]), .co-grid.drawer:not(.shut) > .co-side';

/**
 * A phone's keyboard lies over the page without resizing it, so anything pinned to the bottom ends up behind it.
 * While a box is being typed in, this puts the keyboard's height (--kb) and the height left above it (--vvh) on
 * <html data-kb>, and the bottom sheets stand on the keyboard instead. It also keeps the box in view above the sheet.
 */
export function KeyboardWatch() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    // Where "bottom: 0" really is: browsers disagree on which window height a fixed element follows, so it is measured.
    const probe = document.createElement('div');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position:fixed;bottom:0;left:0;width:0;height:0;pointer-events:none;visibility:hidden';
    document.body.appendChild(probe);
    const field = () => { const el = document.activeElement; return el instanceof HTMLElement && el.matches(FIELD) ? el : null; };
    let frame = 0, later = 0;

    const keepInView = () => {
      const el = field();
      if (!el || !root.hasAttribute('data-kb')) return;
      const own = el.closest<HTMLElement>(SHEET);
      // A box inside a sheet scrolls within the sheet (the translator keeps its box at its own bottom edge).
      if (own) { if (!own.classList.contains('co-side')) el.scrollIntoView({ block: 'nearest' }); return; }
      const scroller = el.closest<HTMLElement>('.co-grid');
      if (!scroller) return;
      const sheets = [...document.querySelectorAll<HTMLElement>(SHEET)].map((s) => s.getBoundingClientRect().top);
      const floor = Math.min(vv.offsetTop + vv.height, ...sheets) - 16;
      const over = el.getBoundingClientRect().bottom - floor;
      if (over > 0) scroller.scrollBy({ top: over, behavior: 'smooth' });
    };
    const settle = () => { clearTimeout(later); later = window.setTimeout(keepInView, 320); };
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const kb = Math.round(probe.getBoundingClientRect().bottom - (vv.offsetTop + vv.height));
        // Only while typing: iOS can keep reporting an old offset after the keyboard is gone. A zoomed page is left alone.
        if (field() && vv.scale < 1.05 && kb > 100) {
          const was = root.hasAttribute('data-kb');
          root.style.setProperty('--kb', kb + 'px');
          root.style.setProperty('--vvh', Math.round(vv.height) + 'px');
          root.setAttribute('data-kb', '');
          if (!was) settle();
        } else {
          root.removeAttribute('data-kb');
          root.style.removeProperty('--kb'); root.style.removeProperty('--vvh');
        }
      });
    };
    const onFocus = () => { measure(); settle(); };
    vv.addEventListener('resize', measure); vv.addEventListener('scroll', measure);
    document.addEventListener('focusin', onFocus); document.addEventListener('focusout', measure);
    document.addEventListener('input', settle);
    return () => {
      cancelAnimationFrame(frame); clearTimeout(later); probe.remove();
      root.removeAttribute('data-kb'); root.style.removeProperty('--kb'); root.style.removeProperty('--vvh');
      vv.removeEventListener('resize', measure); vv.removeEventListener('scroll', measure);
      document.removeEventListener('focusin', onFocus); document.removeEventListener('focusout', measure);
      document.removeEventListener('input', settle);
    };
  }, []);
  return null;
}
