/**
 * Built-in news posts.
 *
 * Posts are edited in the content admin (friendy21/auraplex-cms); the site
 * reads them through lib/content/news.ts. This list is the fallback used when
 * the admin isn't configured (builds, local dev), can't be reached, or isn't
 * live yet ("Show admin content on the website" unticked), and the source
 * `npm run seed:cms` copied into the admin. Once the admin is live, a change
 * made here never reaches the live site: edit posts in the admin.
 *
 * Editorial guidelines:
 *  - Facts (dates, venues, what happened) come from the company's own announcements on
 *    auraplex.com.my or the organisers; do not add claims the source does not make.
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
  category: 'Cohort' | 'Exhibition' | 'Build' | 'Review' | 'Service' | 'Careers' | 'Award';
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
  /** Each photo's own alt text from the admin, keyed by the photo path as used
   *  in `image`/`gallery`. Renderers prefer photoAlt[path][locale], then
   *  photoAlt[path].en, then their generated text. */
  photoAlt?: Record<string, Partial<Record<'en' | 'ms' | 'zh', string>>>;
  /**
   * Set by localizeNewsPost on a ms/zh page: which shown fields are the
   * English text because the translation was left empty. Those render with
   * lang="en", so a screen reader doesn't read English in a Malay or Chinese
   * voice.
   */
  englishFallback?: { title?: boolean; summary?: boolean; body?: boolean };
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
      'The exhibition gave us the chance to meet people from many industries, which helps us keep up with current industry trends. It also strengthened our public exposure, let us showcase our expertise and gave visitors a good experience with us.',
      'We put understanding our customers\' requirements first, and providing the solutions that suit them. Thank you for supporting us!',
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
      'We took this valuable opportunity to raise our brand’s profile with the public, show what makes us competitive, build strong customer relationships and offer solutions to our customers. Thank you for your support!',
    ],
  },
  // OA-09: the award's event, edition, date and exact title are waiting for
  // the owner to confirm from the certificate. The site has dated it 2024,
  // 2025 and 2026, and the photo it used (mimf-2025.jpg) shows a later MIMF
  // than this date, so the post has no photo until the facts are confirmed.
  {
    slug: 'mimf-best-company-for-innovation',
    date: '2024-12-10',
    category: 'Award',
    title: 'Recognised as a best company for innovation at MIMF',
    summary:
      'Auraplex Sdn Bhd was recognised as a best company for innovation at the Malaysia International Machinery Fair (MIMF), MITEC, Kuala Lumpur.',
    ctaHref: '/products',
    ctaLabel: 'Browse the machines',
    body: [
      'Auraplex specialises in manufacturing labelling machines, packaging machines, 3D printers and customised machines, and is dedicated to delivering high-quality automation solutions tailored to your needs.',
    ],
  },
  // OA-09: this post was titled "Metaltech Hybrid Exhibition 2024, 13 to 15
  // July", but its photo shows the 35th MIMF banner (11-13 July 2024). Until
  // the owner confirms which event it was, it says only what both agree on.
  // The slug is kept so the old URL keeps working.
  {
    slug: 'metaltech-hybrid-exhibition-2024',
    date: '2024-07-13',
    category: 'Exhibition',
    title: 'Exhibiting at MITEC, Kuala Lumpur — July 2024',
    summary:
      'Auraplex exhibited at MITEC, Kuala Lumpur, in July 2024, presenting our company to the general public.',
    image: '/exhibitions/mimf-2024.jpg',
    imageAlt: 'The Auraplex team at its exhibition booth, MITEC Kuala Lumpur, July 2024',
    ctaHref: '/contact',
    ctaLabel: 'Talk to us',
    body: [
      'The exhibition gave us an excellent chance to market and introduce our company to the general public. If you could not visit us there, please get in touch.',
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
      'It was an excellent opportunity for us to market and present our company to the general public. If you were unable to visit us there, please contact us.',
    ],
  },
  {
    slug: 'malaysia-international-machinery-fair-2022',
    date: '2022-12-01',
    category: 'Exhibition',
    title: 'Malaysia International Machinery Fair 2022',
    summary:
      'Auraplex Sdn Bhd joined the Malaysia International Machinery Fair 2022 at MITEC, Kuala Lumpur, from 1 to 3 December 2022.',
    image: '/exhibitions/mimf-2022.jpg',
    imageAlt: 'Auraplex at the Malaysia International Machinery Fair 2022',
    ctaHref: '/products',
    ctaLabel: 'Browse the machines',
    body: [
      'It was a great exposure for us to promote and introduce our company to the outside world. If you missed us there, contact us now.',
    ],
  },
  {
    slug: 'metaltech-hybrid-exhibition-2022',
    date: '2022-06-22',
    category: 'Exhibition',
    title: 'Metaltech Hybrid Exhibition 2022 — MITEC',
    summary:
      'Auraplex Sdn Bhd joined the Metaltech Hybrid Exhibition 2022 at MITEC, Kuala Lumpur, on 22–25 June 2022.',
    image: '/exhibitions/metaltech-2022.jpg',
    imageAlt: 'Auraplex at the Metaltech Hybrid Exhibition 2022, MITEC',
    ctaHref: '/contact',
    ctaLabel: 'Talk to us',
    body: [
      'We had the opportunity to meet thousands of local and international exhibitors across many industry sectors, with specialised profiles in machine tools and sheet metal technology, industrial hardware and supplies, robotics and automation, and precision metrology, arranged in different exhibition halls.',
    ],
  },
  {
    slug: 'agro-job-fair-maha-2022',
    date: '2022-08-04',
    category: 'Exhibition',
    title: 'Agro Job Fair at MAHA Exhibition 2022',
    summary:
      'Auraplex took part in the Agro Job Fair held in conjunction with MAHA 2022 (4–14 August 2022, Serdang).',
    image: '/exhibitions/agro-2022.jpg',
    imageAlt: 'Auraplex at the Agro Job Fair, MAHA Exhibition 2022',
    body: [
      'Auraplex Sdn Bhd joined the Agro Job Fair held in conjunction with the Malaysia Agriculture, Horticulture and Agro-tourism (MAHA) Exhibition 2022. It was a great opportunity for us and helped change young people’s perceptions of their careers.',
    ],
  },
];

export function getNewsPost(slug: string): NewsPost | undefined {
  return NEWS.find((n) => n.slug === slug);
}

export function getNewsByDate(): NewsPost[] {
  return [...NEWS].sort((a, b) => b.date.localeCompare(a.date));
}
