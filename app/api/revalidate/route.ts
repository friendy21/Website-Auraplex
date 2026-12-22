import { revalidateTag } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';
import { timingSafeEqual } from 'node:crypto';

/**
 * Called by the content admin (friendy21/auraplex-cms) whenever something is
 * published, and once by the Nomad poststart task after every container start.
 *
 *   POST /api/revalidate
 *   Authorization: Bearer <REVALIDATE_SECRET>
 *   { "tags": ["machines", "machine:top-labelling-machine"] }
 *
 * Tags match the cacheTag() calls in lib/content/*. `cms` covers everything.
 */
const ALLOWED = /^(cms|settings|machines|news|guides|(machine|news|guide):[a-z0-9-]{1,200})$/;

function authorized(req: NextRequest): boolean {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret) return false;
  const given = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  let tags: unknown;
  try {
    tags = ((await req.json()) as { tags?: unknown }).tags;
  } catch {
    return NextResponse.json({ ok: false, error: 'Body must be JSON' }, { status: 400 });
  }
  if (!Array.isArray(tags) || tags.length === 0 || tags.length > 50) {
    return NextResponse.json({ ok: false, error: 'Expected { tags: string[] }' }, { status: 400 });
  }
  const valid = tags.filter((t): t is string => typeof t === 'string' && ALLOWED.test(t));
  if (valid.length !== tags.length) {
    return NextResponse.json({ ok: false, error: 'Unknown tag' }, { status: 400 });
  }

  // A webhook from another service can't use updateTag(); { expire: 0 } makes
  // the next request fetch fresh content instead of serving the stale copy.
  for (const tag of valid) revalidateTag(tag, { expire: 0 });
  return NextResponse.json({ ok: true, revalidated: valid });
}
