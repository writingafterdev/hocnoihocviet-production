'use client';

import { useEffect } from 'react';

const KEY = 'hnhv_dev';

/** A short hash (32 hex characters) of what this browser says about itself: screen, time zone, language, hardware, and how it draws a small picture. Nothing in it is personal, and it isn't kept on the device. */
async function fingerprint() {
  const parts: (string | number)[] = [
    screen.width, screen.height, screen.colorDepth, Math.round(devicePixelRatio * 100), navigator.hardwareConcurrency || 0,
    (navigator as { deviceMemory?: number }).deviceMemory || 0, navigator.maxTouchPoints || 0, navigator.platform || '', navigator.languages?.join(',') || navigator.language || '',
    Intl.DateTimeFormat().resolvedOptions().timeZone || '',
  ];
  try {
    const c = document.createElement('canvas'); c.width = 220; c.height = 40;
    const g = c.getContext('2d');
    if (g) { g.textBaseline = 'top'; g.font = '16px Arial'; g.fillStyle = '#f60'; g.fillRect(10, 5, 90, 25); g.fillStyle = '#069'; g.fillText('hocnoihocviet Ăâ 7/9', 4, 8); parts.push(c.toDataURL()); }
    const gl = document.createElement('canvas').getContext('webgl');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    if (gl && ext) parts.push(String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL)), String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)));
  } catch { /* some browsers block these: the rest still counts */ }
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('hnhv-fp:' + parts.join('|')));
  return [...new Uint8Array(buf)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Gives this browser a random id (cookie hnhv_dev, kept in localStorage too so clearing one brings it back from the
 * other), and works out its fingerprint (cookie hnhv_fp) on every visit, so a cleared cookie or a private window comes back
 * as the same browser. The free AI allowance is shared by every account used on one browser; neither says anything else.
 */
export function DeviceTag() {
  useEffect(() => {
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    try {
      const fromCookie = /(?:^|;\s*)hnhv_dev=([a-z0-9-]{16,64})/i.exec(document.cookie)?.[1];
      const id = fromCookie || localStorage.getItem(KEY) || crypto.randomUUID();
      localStorage.setItem(KEY, id);
      if (fromCookie !== id) document.cookie = `${KEY}=${id}; Max-Age=${2 * 365 * 86400}; Path=/; SameSite=Lax${secure}`;
    } catch { /* private mode: no id, so only the account's own allowance applies */ }
    fingerprint().then((fp) => { document.cookie = `hnhv_fp=${fp}; Max-Age=${30 * 86400}; Path=/; SameSite=Lax${secure}`; }).catch(() => {});
  }, []);
  return null;
}
