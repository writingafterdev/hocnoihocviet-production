'use client';

import { useEffect } from 'react';

/** The boxes that are as tall as their text (`field-sizing: content` in globals.css and in their own styles). */
const BOXES = 'textarea.co-ta, textarea.cl-ta, textarea[data-slot=textarea]';

/**
 * Makes those boxes grow where the browser can't do it by itself: an iPhone that isn't on the newest iOS keeps the box one line high and cuts the
 * second line off. The height is set from the text whenever the text or the width changes. Does nothing where the browser has `field-sizing`.
 */
export function GrowBoxes() {
  useEffect(() => {
    if (CSS.supports('field-sizing', 'content')) return;
    const widths = new WeakMap<Element, number>();
    const fit = (el: HTMLTextAreaElement) => {
      if (!el.isConnected || !el.offsetWidth) return;
      // Measuring needs the box short for a moment, which can pull a scrolled page up: every scroller goes back to where it was.
      const places: [Element, number][] = [];
      for (let p = el.parentElement; p; p = p.parentElement) if (p.scrollTop) places.push([p, p.scrollTop]);
      el.style.height = 'auto';
      el.style.height = el.scrollHeight + el.offsetHeight - el.clientHeight + 'px';
      places.forEach(([p, top]) => { if (p.scrollTop !== top) p.scrollTop = top; });
    };
    const sized = new ResizeObserver((all) => all.forEach(({ target }) => {
      const w = (target as HTMLElement).offsetWidth;
      if (widths.get(target) !== w) { widths.set(target, w); fit(target as HTMLTextAreaElement); }
    }));
    const add = (root: ParentNode) => root.querySelectorAll<HTMLTextAreaElement>(BOXES).forEach((el) => sized.observe(el));
    // React writes the value into the box's own text as well, so words put in by a button (Gợi ý, từ vựng) are seen here too.
    const seen = new MutationObserver((all) => {
      const touched = new Set<HTMLTextAreaElement>();
      for (const m of all) {
        const box = (m.target instanceof Element ? m.target : m.target.parentElement)?.closest('textarea');
        if (box) { if (box.matches(BOXES)) touched.add(box); continue; }
        m.addedNodes.forEach((n) => { if (n instanceof HTMLTextAreaElement) { if (n.matches(BOXES)) sized.observe(n); } else if (n instanceof Element) add(n); });
      }
      touched.forEach(fit);
    });
    const typed = (e: Event) => { if (e.target instanceof HTMLTextAreaElement && e.target.matches(BOXES)) fit(e.target); };
    add(document);
    seen.observe(document.body, { subtree: true, childList: true, characterData: true });
    // Before the keyboard's own watcher measures where the box ends.
    document.addEventListener('input', typed, true);
    return () => { sized.disconnect(); seen.disconnect(); document.removeEventListener('input', typed, true); };
  }, []);
  return null;
}
