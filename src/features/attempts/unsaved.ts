/**
 * Work the server didn't take (signed out by a sign-in on another computer, no connection), kept in this browser until the essay is opened again.
 * It is only put back while the server still holds the version it was made from: an essay changed on another device since is never written over.
 * The server is asked first, so another account on the same browser never sees it.
 */
const PREFIX = 'hnhv-unsaved:';
const DAYS = 7;

type Kept = { at: number; /** Marks of the versions the server may hold: the last one saved, and the last one sent. */ from: string[]; work: { id: string } };

/** A short mark of an essay's content (two FNV-1a hashes and the length): the content itself would be kept twice. */
export function markOf(key: string) {
  let a = 0x811c9dc5, b = 0x1000193;
  for (let i = 0; i < key.length; i++) { const c = key.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995); }
  return key.length + '.' + (a >>> 0).toString(36) + '.' + (b >>> 0).toString(36);
}

const read = (k: string): Kept | null => { try { const x = JSON.parse(localStorage.getItem(k) || 'null'); return x && x.work && Array.isArray(x.from) ? x : null; } catch { return null; } };

export function keepUnsaved(work: { id: string }, from: (string | null)[]) {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX) && !((read(k)?.at || 0) > Date.now() - DAYS * 86_400_000)) localStorage.removeItem(k);
    localStorage.setItem(PREFIX + work.id, JSON.stringify({ at: Date.now(), from: from.filter((x): x is string => x != null).map(markOf), work } satisfies Kept));
  } catch { /* private mode, or the browser's storage is full */ }
}

export function dropUnsaved(id: string) { try { localStorage.removeItem(PREFIX + id); } catch { /* private mode */ } }

/** The kept work, when the server still holds what it was made from (`serverKey`); anything else kept for this essay is thrown away. */
export function takeUnsaved<T extends { id: string }>(id: string, serverKey: string): T | null {
  const k = read(PREFIX + id);
  if (!k) return null;
  if (k.work.id === id && k.at > Date.now() - DAYS * 86_400_000 && k.from.includes(markOf(serverKey))) return k.work as T;
  dropUnsaved(id);
  return null;
}
