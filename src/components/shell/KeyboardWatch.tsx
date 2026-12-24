'use client';

import { useEffect } from 'react';
import { keyboardRoom } from './keyboard-room';

const FIELD = 'textarea, input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=range]):not([type=file]), [contenteditable=true]';
/** The sheets that slide up from the bottom of the page on a phone (see globals.css). */
const SHEET = '.pv-sheet, .pv-card:has(.co-fold[data-open]), .ws-notes:has([data-on]), .co-grid.drawer:not(.shut) > .co-side';

/**
 * A phone's keyboard lies over the page without resizing it, so anything pinned to the bottom ends up behind it.
 * While a box is being typed in, this puts how far a sheet must rise (--kb), the keyboard's height (--kbh) and the height left above it
 * (--vvh) on <html data-kb>, and the bottom sheets stand on the keyboard instead. It also keeps the box in view above the sheet, and with a
 * sheet open it undoes the slide iPhone Safari gives the whole page, so the page's own bar and the sheet are where they should be.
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
    let frame = 0, later = 0, watch = 0, undone = 0;
    // The height in view with no keyboard, for this width (turning the phone starts over).
    let tallest = vv.height, width = window.innerWidth;

    const keepInView = () => {
      const el = field();
      if (!el || !root.hasAttribute('data-kb')) return;
      const own = el.closest<HTMLElement>(SHEET);
      // A box inside a sheet scrolls within the sheet (the translator keeps its box at its own bottom edge).
      if (own) { if (!own.classList.contains('co-side')) el.scrollIntoView({ block: 'nearest' }); return; }
      const scroller = el.closest<HTMLElement>('.co-grid');
      if (!scroller) return;
      const sheet = Math.max(0, ...[...document.querySelectorAll<HTMLElement>(SHEET)].map((s) => s.getBoundingClientRect().height));
      // With a sheet open the page goes back to its place, so the room is counted from the page's top; if the browser keeps it slid, from there.
      const start = sheet && undone < 3 ? 0 : vv.offsetTop;
      const box = el.getBoundingClientRect(), floor = start + vv.height - sheet - 16;
      if (box.bottom > floor + 1) scroller.scrollBy({ top: box.bottom - floor });
      else if (start && box.top < start) scroller.scrollBy({ top: box.top - start - 16 });
      // Only when the box stays in view there, and not again and again if the browser insists.
      if (sheet && vv.offsetTop > 1 && undone < 3 && el.getBoundingClientRect().bottom <= floor + 8) { undone++; window.scrollTo(0, 0); settle(); }
    };
    function settle() { clearTimeout(later); later = window.setTimeout(keepInView, 320); }
    const set = (k: string, v: number) => { const t = v + 'px'; if (root.style.getPropertyValue(k) !== t) root.style.setProperty(k, t); };
    const read = () => {
      const on = !!field();
      if (window.innerWidth !== width) { width = window.innerWidth; tallest = vv.height; }
      tallest = Math.max(tallest, vv.height);
      const room = keyboardRoom({ floor: probe.getBoundingClientRect().bottom, top: vv.offsetTop, height: vv.height, tallest });
      // Only while typing: iOS can keep reporting an old offset after the keyboard is gone. A zoomed page is left alone.
      if (on && vv.scale < 1.05 && room.up) {
        const was = root.hasAttribute('data-kb');
        set('--kb', room.under); set('--kbh', room.cover); set('--vvh', Math.round(vv.height));
        if (!was) { root.setAttribute('data-kb', ''); settle(); }
      } else if (root.hasAttribute('data-kb')) {
        root.removeAttribute('data-kb');
        for (const k of ['--kb', '--kbh', '--vvh']) root.style.removeProperty(k);
      }
      // Safari does not always tell when the keyboard or the page has moved, so while a box is being typed in it is looked at again and again.
      if (on && !watch) watch = window.setInterval(measure, 200);
      else if (!on && watch) { clearInterval(watch); watch = 0; }
    };
    const measure = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(read); };
    const onInput = () => { measure(); settle(); };
    const onFocus = () => { undone = 0; measure(); settle(); };
    // A sheet opened (or closed) while typing: the box may now be behind it.
    let sheets = 0;
    const seen = new MutationObserver(() => { if (!watch) return; const n = document.querySelectorAll(SHEET).length; if (n !== sheets) { sheets = n; undone = 0; settle(); } });
    seen.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-open', 'data-on', 'class'] });
    vv.addEventListener('resize', measure); vv.addEventListener('scroll', measure);
    document.addEventListener('focusin', onFocus); document.addEventListener('focusout', measure);
    document.addEventListener('input', onInput);
    return () => {
      cancelAnimationFrame(frame); clearTimeout(later); clearInterval(watch); seen.disconnect(); probe.remove();
      root.removeAttribute('data-kb');
      for (const k of ['--kb', '--kbh', '--vvh']) root.style.removeProperty(k);
      vv.removeEventListener('resize', measure); vv.removeEventListener('scroll', measure);
      document.removeEventListener('focusin', onFocus); document.removeEventListener('focusout', measure);
      document.removeEventListener('input', onInput);
    };
  }, []);
  return null;
}
