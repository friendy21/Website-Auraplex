import { getMachines } from '@/lib/content/machines';
import { getGuides } from '@/lib/content/guides';
import { getNewsByDate } from '@/lib/content/news';
import { getBusinessDetails, oneLineAddress } from '@/lib/content/settings';
import { SITE } from '@/lib/seo';
import { getLandingPages, landingPath } from '@/lib/landing-pages';

/**
 * /llms.txt — a plain-Markdown map of the site for AI assistants and search
 * agents (https://llmstxt.org): who Auraplex is, and where each machine, guide
 * and news post lives. Built from the same content as the pages, so it never
 * goes stale; the English URLs are listed and every page links its Malay and
 * Chinese versions through hreflang.
 */
const firstSentence = (text: string) => {
  const m = text.match(/^.*?[.!?](?=\s|$)/);
  return (m ? m[0] : text).trim();
};

export async function GET() {
  const [machines, guides, news, business] = await Promise.all([
    getMachines(),
    getGuides(),
    getNewsByDate(),
    getBusinessDetails(),
  ]);
  const en = (path: string) => `${SITE}/en${path}`;
  const machineLine = (m: (typeof machines)[number]) =>
    `- [${m.name}](${en(`/products/${m.slug}`)}): ${firstSentence(m.summary)}`;

  const lines = [
    '# Auraplex Sdn Bhd',
    '',
    '> Malaysian manufacturer of automatic and semi-automatic labelling machines, packaging machines and 3D printers, built in Seri Kembangan, Selangor. Installation, spare parts and service across Malaysia.',
    '',
    `Address: ${oneLineAddress(business)}. Phone: ${business.phone}${business.salesHotline ? ` (sales hotline ${business.salesHotline})` : ''}. Email: ${business.email}. The site is available in English (/en), Malay (/ms) and Chinese (/zh).`,
    '',
    '## Main pages',
    '',
    `- [Labelling machines in Malaysia](${en('/products/labelling-machines')}): every labelling machine, grouped by type, with an FAQ`,
    ...getLandingPages('en').map((p) => `  - [${p.h1}](${en(landingPath(p.slug))}): ${p.metaDescription}`),
    `- [All products](${en('/products')}): labelling, packaging and 3D-printer catalogue`,
    `- [Services](${en('/services')}): installation, maintenance, repair, spare parts and training`,
    `- [Machine Finder](${en('/machine-finder')}): describe your product and line, get a machine recommendation`,
    `- [About](${en('/about')}): the company and its factory in Seri Kembangan`,
    `- [Contact](${en('/contact')}): quotes, factory tours and service requests`,
    '',
    '## Labelling machines',
    '',
    ...machines.filter((m) => m.category === 'labelling').map(machineLine),
    '',
    '## Packaging machines and 3D printers',
    '',
    ...machines.filter((m) => m.category !== 'labelling').map(machineLine),
    '',
    '## Guides',
    '',
    ...guides.map((g) => `- [${g.text.en.title}](${en(`/guides/${g.slug}`)}): ${g.text.en.summary}`),
    '',
    '## News and events',
    '',
    ...news.map((n) => `- [${n.title}](${en(`/news/${n.slug}`)}): ${n.summary}`),
    '',
  ];

  return new Response(lines.join('\n'), {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, max-age=3600',
    },
  });
}
