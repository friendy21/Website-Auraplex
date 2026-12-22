import { NextResponse, type NextRequest } from 'next/server';
import { KNOWLEDGE_LOCALES, getPassages, type KnowledgeLocale } from '@/lib/knowledge';
import { cardsFromHits, searchPassages } from '@/lib/site-search';

/**
 * GET /api/site-search?q=<question>&locale=en|ms|zh
 * The pages (and FAQ entries) of this site that best match a question — used by
 * the AI chat widget to attach real links to its answers. Public, read-only.
 */
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get('q') ?? '').slice(0, 300);
  const raw = req.nextUrl.searchParams.get('locale') ?? 'en';
  const locale = (KNOWLEDGE_LOCALES as string[]).includes(raw) ? (raw as KnowledgeLocale) : 'en';
  const hits = q.trim() ? cardsFromHits(searchPassages(await getPassages(locale), q), 3) : [];
  return NextResponse.json(
    { results: hits },
    { headers: { 'cache-control': 'public, max-age=300', 'x-robots-tag': 'noindex' } },
  );
}
