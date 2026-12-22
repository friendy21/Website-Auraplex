/**
 * Built-in news posts.
 *
 * Posts are edited in the content admin (friendy21/auraplex-cms); the site
 * reads them through lib/content/news.ts. This list is the fallback used when
 * the admin isn't configured (builds, local dev) or can't be reached, and the
 * source `npm run seed:cms` copied into the admin.
 *
 * Editorial guidelines:
 *  - Posts are the REAL events published on auraplex.com.my (MIMF /
 *    Metaltech / MAHA / Poultry Asia exhibitions, the UPM career fair +
 *    the MIMF innovation recognition).
 *    No fabricated customer names, specs, or throughput numbers.
 *  - Cross-link to /products, /contact, /2026 where natural.
 *  - Body is plain markdown-ish strings — the detail page renders them
 *    as paragraphs without parsing markdown syntax (keep it simple).
 */

import type { RichText } from './content/rich-text';

export type NewsPost = {
  slug: string;
  /** ISO 8601, e.g. '2026-11-12'. Used for sort + display. */
  date: string;
  /** One-word category for the chip — Cohort / Exhibition / Build / Review. */
  category: 'Cohort' | 'Exhibition' | 'Build' | 'Review' | 'Service' | 'Careers';
  /** Headline, sentence-case, no trailing period unless it's a question. */
  title: string;
  /** One-sentence summary for the list view. */
  summary: string;
  /**
   * Hero image — path under /public. Used as the thumbnail in the
   * list view and as the full-bleed hero on the detail page. Pull
   * from the machine catalog so every post is illustrated with real
   * Auraplex product photography rather than stock.
   */
  image?: string;
  /** Optional descriptive alt text for the hero image. */
  imageAlt?: string;
  /** Extra event photos, shown as a grid under the body (alt = imageAlt + n). */
  gallery?: string[];
  /** Optional related route (e.g. '/internship', '/2026') for the CTA. */
  ctaHref?: string;
  ctaLabel?: string;
  /** Body — array of paragraph strings, rendered in order. */
  body: string[];
  /** Formatted body from the content admin; when present it replaces `body`. */
  rich?: RichText;
  /** Present on posts from the content admin: their own Malay/Chinese text.
   *  localizeNewsPost prefers it over the overlays in lib/news-i18n.ts. */
  i18n?: Partial<
    Record<'ms' | 'zh', { title?: string; summary?: string; imageAlt?: string; ctaLabel?: string; rich?: RichText }>
  >;
  /** ISO time of the last edit in the admin (sitemap lastmod). */
  updatedAt?: string;
};

export const NEWS: NewsPost[] = [
  // ── 2026 posts ported from auraplex.com.my/latestnews (nids 193283,
  // 208614, 232802) so they keep their search value after the 301s.
  {
    slug: 'upm-career-fair-2026',
    date: '2026-11-26',
    category: 'Careers',
    title: 'UPM Career Fair 2026',
    summary:
      'Auraplex took part in the career fair at Universiti Putra Malaysia (UPM) on 26 November 2026, meeting students and growing our talent pool.',
    image: '/exhibitions/upm-career-fair-2026.webp',
    imageAlt: 'Auraplex team talking with students at the UPM Career Fair 2026',
    gallery: [
      '/exhibitions/upm-career-fair-2026-2.webp',
      '/exhibitions/upm-career-fair-2026-3.webp',
      '/exhibitions/upm-career-fair-2026-4.webp',
    ],
    ctaHref: '/internship',
    ctaLabel: 'See internships',
    body: [
      'Auraplex took part in the career fair organized at Universiti Putra Malaysia (UPM) on 26 November 2026.',
      'We joined to find talented individuals, understand their thinking and, most importantly, enrich our talent pool so we can keep improving how we operate.',
      'At our booth, we explained to everyone who stopped by the value we create for our customers and what our daily operations look like.',
      'A big thank you to all the students who supported us throughout the career fair!',
    ],
  },
  {
    slug: 'poultry-asia-2026',
    date: '2026-09-22',
    category: 'Exhibition',
    title: 'Poultry Asia 2026 — World Trade Centre',
    summary:
      'Auraplex Sdn Bhd exhibited at Poultry Asia 2026 at the World Trade Centre (WTC), 22–24 September 2026.',
    image: '/exhibitions/poultry-asia-2026.webp',
    imageAlt: 'The Auraplex team at the Poultry Asia 2026 booth, World Trade Centre',
    gallery: ['/exhibitions/poultry-asia-2026-2.webp', '/exhibitions/poultry-asia-2026-3.webp'],
    ctaHref: '/products/labelling-machines',
    ctaLabel: 'See our labelling machines',
    body: [
      'Auraplex Sdn Bhd joined the Poultry Asia 2026 exhibition, held at the World Trade Centre (WTC) from 22 to 24 September 2026.',
      'The exhibition gave us the chance to meet people from many industries, which helps us keep up with current industry trends. It also strengthened our public exposure, let us showcase our expertise and gave visitors a good experience with us.',
      "We put understanding our customers' requirements first, and providing the solutions that suit them. Thank you for supporting us!",
    ],
  },
  {
    slug: 'malaysia-international-machinery-fair-2026',
    date: '2026-07-16',
    category: 'Exhibition',
    title: 'Malaysia International Machinery Fair 2026',
    summary:
      'Auraplex Sdn Bhd joined the 37th Malaysia International Machinery Fair (MIMF) at MITEC, Kuala Lumpur, from 16 to 18 July 2026.',
    image: '/exhibitions/mimf-2026.webp',
    imageAlt: 'The Auraplex team at its booth at the Malaysia International Machinery Fair 2026, MITEC',
    gallery: [
      '/exhibitions/mimf-2026-2.webp',
      '/exhibitions/mimf-2026-3.webp',
      '/exhibitions/mimf-2026-4.webp',
      '/exhibitions/mimf-2026-5.webp',
      '/exhibitions/mimf-2026-6.webp',
    ],
    ctaHref: '/products/labelling-machines',
    ctaLabel: 'See our labelling machines',
    body: [
      'Auraplex Sdn Bhd joined the 37th Malaysia International Machinery Fair (MIMF), held at MITEC from 16 to 18 July 2026.',
      'We took this valuable opportunity to raise our brand’s profile with the public, show what makes us competitive, build strong customer relationships and offer solutions to our customers. Thank you for your support!',
    ],
  },
  {
    slug: 'mimf-best-company-for-innovation',
    date: '2024-12-10',
    category: 'Review',
    title: 'Recognised as a best company for innovation at MIMF',
    summary:
      'Auraplex SDN BHD was recognised as a best company for innovation at the Malaysia International Machinery Fair (MITEC, Kuala Lumpur).',
    image: '/exhibitions/mimf-2025.jpg',
    imageAlt: 'Auraplex at the Malaysia International Machinery Fair, MITEC Kuala Lumpur',
    ctaHref: '/products',
    ctaLabel: 'Browse the machines',
    body: [
      'Auraplex SDN BHD was recognised as a best company for innovation at the Malaysia International Machinery Fair, held at MITEC in Kuala Lumpur.',
      'Auraplex specializes in manufacturing labelling machines, packaging machines, 3D printers and customized machines, and is dedicated to delivering high-quality automation solutions tailored to meet your needs.',
    ],
  },
  {
    slug: 'metaltech-hybrid-exhibition-2024',
    date: '2024-07-15',
    category: 'Exhibition',
    title: 'Metaltech Hybrid Exhibition 2024 — MITEC',
    summary:
      'Auraplex joined one of the largest equipment exhibitions at MITEC, Kuala Lumpur, introducing our machines to the manufacturing public.',
    image: '/exhibitions/mimf-2024.jpg',
    imageAlt: 'Auraplex booth at the Metaltech Hybrid Exhibition 2024, MITEC',
    ctaHref: '/contact',
    ctaLabel: 'Talk to us',
    body: [
      'Auraplex Sdn Bhd joined one of the largest equipment exhibitions, held at MITEC in Kuala Lumpur, introducing our company and machines to the general public.',
      'Visitors saw our labelling, packaging and automation machines first-hand and discussed their own line requirements with the engineers who build them.',
    ],
  },
  {
    slug: 'malaysia-international-machinery-fair-2023',
    date: '2023-07-13',
    category: 'Exhibition',
    title: 'Malaysia International Machinery Fair 2023',
    summary:
      'Auraplex Sdn Bhd joined MIMF 2023 at MITEC, Kuala Lumpur, 13–15 July 2023, presenting our company to the general public.',
    image: '/exhibitions/mimf-2023.png',
    imageAlt: 'Auraplex at the Malaysia International Machinery Fair 2023, MITEC',
    ctaHref: '/products',
    ctaLabel: 'Browse the machines',
    body: [
      'Auraplex Sdn Bhd has joined one of the largest equipment exhibitions, the Malaysia International Machinery Fair 2023, which was held at MITEC in Kuala Lumpur from the 13th to the 15th of July 2023.',
      'The fair was an opportunity to introduce our company and machines to the general public and to meet manufacturers from across the region.',
    ],
  },
  {
    slug: 'malaysia-international-machinery-fair-2022',
    date: '2022-07-15',
    category: 'Exhibition',
    title: 'Malaysia International Machinery Fair 2022',
    summary:
      'Auraplex exhibited at the Malaysia International Machinery Fair 2022, bringing our machines to the manufacturing floor.',
    image: '/exhibitions/mimf-2022.jpg',
    imageAlt: 'Auraplex at the Malaysia International Machinery Fair 2022',
    ctaHref: '/products',
    ctaLabel: 'Browse the machines',
    body: [
      'Auraplex Sdn Bhd exhibited at the Malaysia International Machinery Fair 2022, presenting our labelling, packaging and automation machines to the public.',
      'It was an early opportunity to meet manufacturers and understand the line challenges we now build machines to solve.',
    ],
  },
  {
    slug: 'metaltech-hybrid-exhibition-2022',
    date: '2022-05-18',
    category: 'Exhibition',
    title: 'Metaltech Hybrid Exhibition 2022 — MITEC',
    summary:
      'Auraplex joined the Metaltech Hybrid Exhibition 2022 at MITEC, Kuala Lumpur.',
    image: '/exhibitions/metaltech-2022.jpg',
    imageAlt: 'Auraplex at the Metaltech Hybrid Exhibition 2022, MITEC',
    ctaHref: '/contact',
    ctaLabel: 'Talk to us',
    body: [
      'Auraplex Sdn Bhd joined the Metaltech Hybrid Exhibition 2022, held at MITEC in Kuala Lumpur.',
      'The exhibition put our machines in front of the manufacturing and engineering community in the Klang Valley and beyond.',
    ],
  },
  {
    slug: 'agro-job-fair-maha-2022',
    date: '2022-09-15',
    category: 'Exhibition',
    title: 'Agro Job Fair at MAHA Exhibition 2022',
    summary:
      'Auraplex took part in the Agro Job Fair at the MAHA exhibition in 2022, meeting agri-processing manufacturers.',
    image: '/exhibitions/agro-2022.jpg',
    imageAlt: 'Auraplex at the Agro Job Fair, MAHA Exhibition 2022',
    body: [
      'Auraplex Sdn Bhd participated in the Agro Job Fair at the MAHA (Malaysia Agriculture, Horticulture & Agrotourism) exhibition in 2022.',
      'It was a chance to meet agri-processing manufacturers whose packaging and labelling lines our machines are built to serve.',
    ],
  },
];

export function getNewsPost(slug: string): NewsPost | undefined {
  return NEWS.find((n) => n.slug === slug);
}

export function getNewsByDate(): NewsPost[] {
  return [...NEWS].sort((a, b) => b.date.localeCompare(a.date));
}
