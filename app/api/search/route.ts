import { NextResponse, type NextRequest } from 'next/server';
import { SEARCH_MAX_QUERY, searchContent, searchLocale } from '@/lib/search-index';

/**
 * GET /api/search?q=<words>&locale=en|ms|zh
 * Machines, news posts and guides matching the words, from the live content
 * (see lib/search-index.ts). Used by the header search next to Pagefind, which
 * only knows the built-in content. Public, read-only.
 */
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get('q') ?? '').slice(0, SEARCH_MAX_QUERY);
  const locale = searchLocale(req.nextUrl.searchParams.get('locale'));
  const results = q.trim() ? await searchContent(q, locale) : [];
  // no-store: every query is different and the list behind it is already cached.
  return NextResponse.json(
    { results },
    { headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } },
  );
}
