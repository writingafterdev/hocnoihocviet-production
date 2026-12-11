'use client';

import { useEffect, useState } from 'react';

export interface Look { avatar: string | null; cover: string | null; cloud: string | null; badge: string | null }
export type LookPatch = Partial<Look>;

// One copy for the whole page: the menu, the profile and the settings all show the same picture, and a change in one reaches the others.
let shared: Look = { avatar: null, cover: null, cloud: null, badge: null };
let asked = false;
const subs = new Set<(l: Look) => void>();
const publish = (l: Look) => { shared = l; subs.forEach((f) => f(l)); };

/** Reads a picked image and shrinks it in the browser to a JPEG data URL that covers w×h (centred). */
export function shrink(file: File, w: number, h: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.max(w / img.width, h / img.height);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d')!.drawImage(img, (w - img.width * s) / 2, (h - img.height * s) / 2, img.width * s, img.height * s);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image')); };
    img.src = url;
  });
}

/** The picture and cover the student set (null = default), and a way to change either. */
export function useLook() {
  const [look, setLook] = useState<Look>(shared);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    subs.add(setLook);
    setLook(shared);
    if (!asked) {
      asked = true;
      fetch('/api/me/look', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((d) => d && publish(d), () => { asked = false; });
    }
    return () => { subs.delete(setLook); };
  }, []);
  const save = async (patch: LookPatch) => {
    const before = shared;
    publish({ ...before, ...patch }); setFailed(false);
    const r = await fetch('/api/me/look', { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) }).catch(() => null);
    if (!r || !r.ok) { publish(before); setFailed(true); }
  };
  return { look, save, failed };
}
