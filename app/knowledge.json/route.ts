import { NextResponse, type NextRequest } from 'next/server';
import { KNOWLEDGE_LOCALES, getKnowledge, type KnowledgeLocale } from '@/lib/knowledge';
import { SITE } from '@/lib/seo';

/**
 * GET /knowledge.json?locale=en|ms|zh|all (default all)
 * Everything on the site as plain-text documents, for the AI service to
 * ingest as its reference material. Rebuilt from the live content (including
 * the content admin), so re-ingesting picks up new machines, guides and news.
 */
export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get('locale') ?? 'all';
  const locales: KnowledgeLocale[] = (KNOWLEDGE_LOCALES as string[]).includes(raw)
    ? [raw as KnowledgeLocale]
    : KNOWLEDGE_LOCALES;
  const docs = (await Promise.all(locales.map((l) => getKnowledge(l)))).flat();
  return NextResponse.json(
    { site: SITE, generatedAt: new Date().toISOString(), locales, count: docs.length, docs },
    { headers: { 'cache-control': 'public, max-age=600', 'x-robots-tag': 'noindex' } },
  );
}
