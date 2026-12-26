import type { NextRequest } from 'next/server';
import { cmsUrl } from '@/lib/content/cms';

/**
 * Photos uploaded in the content admin, re-served from www.auraplex.info so
 * image URLs stay on the indexed domain (the admin host is noindex):
 *
 *   /media/<file>  →  CMS_URL/api/media/file/<file>
 *
 * Uploaded files never change in place (a replaced photo gets a new name), so
 * responses are cached for a year by browsers and Cloudflare.
 */
const SAFE_NAME = /^[^/\\]+$/;

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export async function GET(_req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const base = cmsUrl();
  const { path } = await ctx.params;
  // Next has already decoded the segment once; decoding again throws on a
  // name that contains "%" (100% natural.jpg). Keep the decoded form then.
  const name = path.length === 1 ? safeDecode(path[0]) : '';
  if (!base || !SAFE_NAME.test(name) || name === '.' || name === '..') {
    return new Response('Not found', { status: 404 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${base}/api/media/file/${encodeURIComponent(name)}`, {
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    return new Response('Media unavailable', { status: 502 });
  }
  // Payload answers 500 (not 404) for a file that isn't on disk; to visitors
  // and search engines that is simply a missing photo.
  if (!upstream.ok || !upstream.body) {
    return new Response('Not found', { status: 404 });
  }

  const type = upstream.headers.get('content-type') ?? 'application/octet-stream';
  if (!type.startsWith('image/')) return new Response('Not found', { status: 404 });

  const headers = new Headers({
    'content-type': type,
    'cache-control': 'public, max-age=31536000, immutable',
    'x-content-type-options': 'nosniff',
  });
  const length = upstream.headers.get('content-length');
  if (length) headers.set('content-length', length);
  return new Response(upstream.body, { status: 200, headers });
}
