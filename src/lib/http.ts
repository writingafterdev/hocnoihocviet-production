/** Shared pieces for API routes: JSON replies that are never cached, the signed-in user + body, and AI calls. */
import { getAdmin, notFound } from '@/lib/admin';
import { getUser } from '@/lib/auth';
import { aiErrorResponse } from '@/lib/ai/errors';
import { tooFast } from '@/lib/ai/rate';

export const NO_STORE = { 'Cache-Control': 'no-store' } as const;
export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: NO_STORE });
export const fail = (error: string, status: number) => json({ error }, status);

type User = NonNullable<Awaited<ReturnType<typeof getUser>>>;

/**
 * The signed-in user and the request's JSON body, or the error response: 401 signed out, 400 unreadable,
 * 413 over `maxBytes`. With `admin`, only accounts in ADMIN_EMAILS get through; everyone else gets 404.
 */
export async function readJson<T = Record<string, unknown>>(request: Request, { admin = false, maxBytes = 200 * 1024 } = {}): Promise<{ user: User; body: T } | Response> {
  const user = admin ? await getAdmin(request) : await getUser(request);
  if (!user) return admin ? notFound() : fail('unauthorized', 401);
  // The AI routes have a speed limit per account (a script looping on them would run up the bill).
  if (!admin && new URL(request.url).pathname.startsWith('/api/ai/') && (await tooFast(user.id))) return fail('rate', 429);
  const raw = await request.text();
  if (raw.length > maxBytes) return fail('invalid', 413);
  try {
    const body = JSON.parse(raw);
    return body && typeof body === 'object' ? { user, body: body as T } : fail('invalid', 400);
  } catch { return fail('invalid', 400); }
}

/**
 * Runs an AI call and answers with its result as JSON, or with the AI error (logged under `route` for the admin page).
 * A Response returned by `run` (e.g. a 400 for a bad field) is sent as it is.
 */
export async function aiReply(route: string, userId: string, run: () => unknown): Promise<Response> {
  try {
    const out = await run();
    return out instanceof Response ? out : json(out);
  } catch (err) {
    return aiErrorResponse(err, { route, userId });
  }
}
