import { type NextRequest } from 'next/server';
import { KNOWLEDGE_LOCALES, getKnowledge, type KnowledgeLocale } from '@/lib/knowledge';
import { SITE } from '@/lib/seo';

/**
 * GET /llms-full.txt?locale=en|ms|zh (default en)
 * The complete text of the site in one Markdown file — the long companion to
 * /llms.txt, for AI assistants and for loading into a chatbot's knowledge base.
 */
export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get('locale') ?? 'en';
  const locale = (KNOWLEDGE_LOCALES as string[]).includes(raw) ? (raw as KnowledgeLocale) : 'en';
  const docs = await getKnowledge(locale);
  const body = [
    `# Auraplex Sdn Bhd — full site text (${locale})`,
    '',
    `Source: ${SITE}/${locale}. Each section is one page; its address is on the line below the heading.`,
    '',
    ...docs.flatMap((d) => [`## ${d.title}`, d.url, '', d.text, '']),
  ].join('\n');
  return new Response(body, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, max-age=600',
      // A copy of the pages: for assistants, not for the search results.
      'x-robots-tag': 'noindex',
    },
  });
}
