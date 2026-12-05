/**
 * Guest mode: a visitor without an account can open every page like a student, but nothing is kept on the server and
 * no AI runs. AI calls stop in postAi (see shared/ai/request). Every other call to /api/* is answered in the browser:
 * their essays live in memory for the visit (so writing works until they reload), lists come back empty, and anything
 * that would save to an account is refused with a note to sign in.
 */
export const guest = { on: false };

const EVENT = 'hnhv-guest-blocked';

/** Called where a feature needs an account. Shows the sign-in note (see GuestGate). */
export function guestBlocked() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENT));
}

export function onGuestBlocked(fn: () => void) {
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const missing = () => json({ error: 'not_found' }, 404);
const refused = () => { guestBlocked(); return json({ error: 'guest' }, 403); };

/** The visit's essays (Task 2 and Task 1), by id. */
const essays = new Map<string, { promptId?: string; updatedAt?: number }>();
const listOf = (promptId: string | null) => [...essays.values()].filter((a) => !promptId || a.promptId === promptId).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

async function answer(path: string, query: URLSearchParams, method: string, body: string | null): Promise<Response> {
  const essay = path.match(/^\/api\/(attempts|task1\/attempts)\/([^/]+)$/);
  if (essay) {
    const id = decodeURIComponent(essay[2]);
    if (method === 'GET') return essays.has(id) ? json({ attempt: essays.get(id) }) : missing();
    if (method === 'PUT' && body) { essays.set(id, JSON.parse(body)); return json({ ok: true }); }
    return missing();
  }
  if (method === 'GET') {
    if (path === '/api/attempts' || path === '/api/task1/attempts') return json({ attempts: listOf(query.get('promptId')) });
    if (path === '/api/vocab') return json({ practiced: {} });
    if (path === '/api/vocab/mine') return json({ items: [] });
    if (path === '/api/drill/done') return json({ ids: [] });
    if (path === '/api/drill/attempts') return json({ list: [] });
    return missing(); // admin, Task 1 access and anything else an account unlocks
  }
  // Practice counts are saved quietly in the background: nothing to tell the visitor.
  if (path === '/api/vocab') return json({ ok: true });
  return refused();
}

let installed = false;

/** Answers /api/* in the browser from now on (sign-in calls still go out). */
export function startGuest() {
  guest.on = true;
  if (installed || typeof window === 'undefined') return;
  installed = true;
  const real = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, location.href);
    if (!guest.on || url.origin !== location.origin || !url.pathname.startsWith('/api/') || url.pathname.startsWith('/api/auth/')) return real(input, init);
    const method = (init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
    return answer(url.pathname, url.searchParams, method, typeof init?.body === 'string' ? init.body : null);
  };
}
