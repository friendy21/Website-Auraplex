import type { NextRequest } from 'next/server';
import { cmsUrl } from '@/lib/content/cms';

/**
 * Photos uploaded in the content admin, re-served from www.auraplex.info so
 * image URLs stay on the indexed domain (the admin host is noindex):
 *
 *   /media/v<updatedAt ms>/<file>  →  CMS_URL/api/media/file/<file>
 *   /media/<file>                  →  same (links written before versioning)
 *
 * mediaPath() (lib/content/cms.ts) puts the photo's last-change time in the
 * URL. A photo deleted and re-uploaded under the same name gets a new version,
 * so a versioned URL never changes content and is cached for a year. The bare
 * form can be reused that way, so it is only cached for a week.
 */
const SAFE_NAME = /^[^/\\]+$/;
const VERSION = /^v\d+$/;

const CACHE_VERSIONED = 'public, max-age=31536000, immutable';
const CACHE_LEGACY = 'public, max-age=604800';

// Errors must not be cached: Cloudflare otherwise keeps a 404 for hours, so a
// photo restored from backup (or a brief CMS outage) stays broken.
function fail(status: 404 | 503, body: string): Response {
  const headers = new Headers({ 'cache-control': 'no-store' });
  if (status === 503) headers.set('retry-after', '60');
  return new Response(body, { status, headers });
}

export async function GET(_req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const base = cmsUrl();
  const { path } = await ctx.params;
  // Next has already decoded each segment once and mediaPath() encodes once,
  // so the name is used as is. Decoding again would turn a stored
  // "Brochure%20cover.jpg" into "Brochure cover.jpg" and miss the file.
  let name = '';
  let cache = CACHE_LEGACY;
  if (path.length === 1) {
    name = path[0];
  } else if (path.length === 2 && VERSION.test(path[0])) {
    name = path[1];
    cache = CACHE_VERSIONED;
  }
  if (!base || !SAFE_NAME.test(name) || name === '.' || name === '..') {
    return fail(404, 'Not found');
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${base}/api/media/file/${encodeURIComponent(name)}`, {
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    return fail(503, 'Media unavailable');
  }
  // Payload answers 500 (not 404) for a file that isn't on disk, and its body
  // can't reliably be told apart from a real server error. Every 5xx is
  // treated as temporary: a 503 that isn't cached is retried, while a 404
  // would stick after the file is restored.
  if (upstream.status >= 500) return fail(503, 'Media unavailable');
  if (!upstream.ok || !upstream.body) return fail(404, 'Not found');

  const type = upstream.headers.get('content-type') ?? 'application/octet-stream';
  if (!type.startsWith('image/')) return fail(404, 'Not found');

  const headers = new Headers({
    'content-type': type,
    'cache-control': cache,
    'x-content-type-options': 'nosniff',
  });
  const length = upstream.headers.get('content-length');
  if (length) headers.set('content-length', length);
  return new Response(upstream.body, { status: 200, headers });
}
