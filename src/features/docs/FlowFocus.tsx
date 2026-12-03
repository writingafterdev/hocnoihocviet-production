'use client';

import { useEffect } from 'react';

const ids = (el: Element) => (el.getAttribute('data-p') || '').trim().split(/\s+/);

/**
 * Focus one flow on a macro page: a click on a box (or curve) in a map fades everything in that map that is not on a
 * flow through it (cells tagged `data-p` by MacroPage). Clicking it again, anywhere else, or Esc brings everything
 * back. Selecting text and clicking links or buttons are left alone. Renders nothing.
 */
export function FlowFocus() {
  useEffect(() => {
    let cur: Element | null = null;
    const clear = () => {
      document.querySelectorAll('.md-map .md-dim').forEach((x) => x.classList.remove('md-dim'));
      cur = null;
    };
    const focus = (el: Element) => {
      clear();
      const map = el.closest('.md-map');
      if (!map) return;
      const want = ids(el);
      map.querySelectorAll('[data-p]').forEach((x) => { if (!ids(x).some((k) => want.includes(k))) x.classList.add('md-dim'); });
      cur = el;
    };
    const onClick = (e: MouseEvent) => {
      if (window.getSelection()?.toString()) return;
      const t = e.target as Element;
      if (t.closest('a, button, summary')) return;
      const el = t.closest('.md-map [data-p]');
      if (el && el !== cur) focus(el);
      else if (cur) clear();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && cur) clear(); };
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('click', onClick); document.removeEventListener('keydown', onKey); clear(); };
  }, []);
  return null;
}
