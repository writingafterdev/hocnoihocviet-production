import { getUser } from '@/lib/auth';
import { getLook, setLook } from '@/lib/db/account';
import { fail, json } from '@/lib/http';
import { isCloudColor } from '@/lib/cloud-colors';

// A JPEG data URL resized in the browser; the cap keeps a row well under D1's limit.
const MAX = { avatar: 200_000, cover: 600_000 };
const ok = (v: unknown, max: number) => v === null || (typeof v === 'string' && v.length <= max && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v));

/** The signed-in student's profile picture and cover: { avatar, cover } (null = the default). */
export async function GET(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  return json(await getLook(user.id));
}

/** { avatar?, cover?, cloud? } → sets either (a data URL; cloud is a colour id; null goes back to the default). */
export async function PUT(request: Request) {
  const user = await getUser(request);
  if (!user) return fail('unauthorized', 401);
  let body: { avatar?: unknown; cover?: unknown; cloud?: unknown; badge?: unknown } = {};
  try { body = await request.json(); } catch { return fail('invalid', 400); }
  const patch: { avatar?: string | null; cover?: string | null; cloud?: string | null; badge?: string | null } = {};
  if (body.avatar !== undefined) { if (!ok(body.avatar, MAX.avatar)) return fail('invalid', 400); patch.avatar = body.avatar as string | null; }
  if (body.cover !== undefined) { if (!ok(body.cover, MAX.cover)) return fail('invalid', 400); patch.cover = body.cover as string | null; }
  if (body.cloud !== undefined) { if (body.cloud !== null && !isCloudColor(body.cloud)) return fail('invalid', 400); patch.cloud = body.cloud as string | null; }
  if (body.badge !== undefined) { if (body.badge !== null && body.badge !== 'verified') return fail('invalid', 400); patch.badge = body.badge as string | null; }
  return json(await setLook(user.id, patch));
}
