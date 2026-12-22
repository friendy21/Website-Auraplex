import { NextResponse, type NextRequest } from 'next/server';
import { KNOWLEDGE_LOCALES, getKnowledge, getPassages, type KnowledgeLocale } from '@/lib/knowledge';
import { SITE } from '@/lib/seo';

/**
 * GET /knowledge.json?locale=en|ms|zh|all (default all)[&format=passages]
 * Everything on the site as plain-text documents, for the AI service to
 * ingest as its reference material. With format=passages the same text comes
 * as small passages (one per FAQ entry, ~500 characters of a long page), each
 * with its own link — better pieces to retrieve from than whole pages. Rebuilt from the live content (including
 * the content admin), so re-ingesting picks up new machines, guides and news.
 */
export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get('locale') ?? 'all';
  const locales: KnowledgeLocale[] = (KNOWLEDGE_LOCALES as string[]).includes(raw)
    ? [raw as KnowledgeLocale]
    : KNOWLEDGE_LOCALES;
  if (req.nextUrl.searchParams.get('format') === 'passages') {
    const passages = (await Promise.all(locales.map((l) => getPassages(l)))).flat();
    return NextResponse.json(
      { site: SITE, generatedAt: new Date().toISOString(), locales, count: passages.length, passages },
      { headers: { 'cache-control': 'public, max-age=600', 'x-robots-tag': 'noindex' } },
    );
  }
  const docs = (await Promise.all(locales.map((l) => getKnowledge(l)))).flat();
  return NextResponse.json(
    { site: SITE, generatedAt: new Date().toISOString(), locales, count: docs.length, docs },
    { headers: { 'cache-control': 'public, max-age=600', 'x-robots-tag': 'noindex' } },
  );
}
