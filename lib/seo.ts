import type { Metadata } from 'next';
import { VIDEO_META, type VideoMeta } from './video-meta';
import { youtubeId, youtubeThumbnail } from './youtube';
import { BUILT_IN_BUSINESS, intlPhone, oneLineAddress, type BusinessDetails } from './content/business';

// Single source of truth for the production origin. Override per-environment
// with NEXT_PUBLIC_SITE_URL; defaults to the verified live business domain.
// Consumed by every canonical, hreflang alternate, OG/Twitter URL, JSON-LD
// entity URL, sitemap and robots entry — change it here (or via env) and the
// whole site follows.
export const SITE =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') ?? 'https://www.auraplex.info';

/** Bare host of SITE (e.g. "www.auraplex.info") for visible copy — legal
 *  pages, share images — so a domain move is a one-env-var change. */
export const SITE_HOST = new URL(SITE).host;

// ── Localized page metadata ──────────────────────────────────────────────
// Per-page title/description in all three locales. Kept here (not in the big
// messages/*.json bundles) so it lives next to buildMetadata and each page's
// generateMetadata is a one-line lookup. ms/zh pages previously emitted the
// English title/description — weak localization signals + duplicate titles
// across the three locale trees.
type MetaLocale = 'en' | 'ms' | 'zh';
type MetaText = { title: string; description: string };

const PAGE_META: Record<string, Record<MetaLocale, MetaText>> = {
  // Title ≤ 60 chars and description ≤ 155 chars so Google shows them whole.
  // Home takes the "manufacturer" angle; the labelling landing page below
  // takes the product-category angle, so the two don't compete for the same
  // query.
  home: {
    en: { title: 'Labelling Machine Manufacturer Malaysia | Auraplex', description: 'Automatic & semi-auto labelling machines for bottles, boxes and pouches, built in Seri Kembangan, Selangor. Installation, parts and service Malaysia-wide.' },
    ms: { title: 'Pengeluar Mesin Label & Pelabel Malaysia | Auraplex', description: 'Pengeluar mesin pelabel automatik & separa auto untuk botol, kotak dan pek di Seri Kembangan, Selangor. Pemasangan, alat ganti dan servis seluruh Malaysia.' },
    zh: { title: '马来西亚贴标机制造商 | Auraplex 雪兰莪', description: 'Auraplex 在雪兰莪史里肯邦安设计制造全自动与半自动贴标机，适用于瓶子、纸盒与袋装产品。全马提供安装、零件与售后服务。' },
  },
  products: {
    en: { title: 'Labelling & Packaging Machines Malaysia | Auraplex', description: 'Top, side, wrap-around, bottle, bottom and print & apply labelling machines, plus band sealers and 3D printers, built in Selangor, Malaysia. Get a quote.' },
    ms: { title: 'Katalog Mesin Pelabel & Pembungkusan Malaysia | Auraplex', description: 'Mesin pelabel atas, sisi, balut keliling, botol bulat, bawah serta cetak & tampal, mesin pengedap jalur dan pencetak 3D. Dibina di Selangor, Malaysia.' },
    zh: { title: '马来西亚贴标机与包装机产品目录 | Auraplex', description: '平面、侧面、圆瓶、环绕、底部与打印贴标机，以及连续封口机和 3D 打印机，全部在马来西亚雪兰莪制造。立即询价。' },
  },
  labelling: {
    en: { title: 'Labelling Machines Malaysia – Auto & Semi-Auto | Auraplex', description: 'Labelling machines for bottles, boxes, egg trays and pouches: top, wrap-around, two-side, bottom, print & apply. Built in Selangor, serviced Malaysia-wide.' },
    ms: { title: 'Mesin Pelabel Malaysia – Automatik & Separa Auto | Auraplex', description: 'Mesin label untuk botol, kotak, dulang telur dan pek: atas, balut keliling, dua sisi, bawah, cetak & tampal. Dibina di Selangor, servis seluruh Malaysia.' },
    zh: { title: '马来西亚贴标机：全自动与半自动机型 | Auraplex', description: '适用于瓶子、纸盒、蛋托与袋装产品的贴标机：平面、环绕、双面、底部与打印贴标机。雪兰莪制造，全马安装与维修服务。' },
  },
  about: {
    en: { title: 'About Auraplex — Malaysian Labelling Machine Maker, Selangor', description: 'Auraplex designs and builds labelling and packaging machines on its own factory floor in Seri Kembangan, Selangor, with local parts and engineers.' },
    ms: { title: 'Tentang Auraplex — Pembuat Mesin Pelabel Malaysia', description: 'Direka di Malaysia, dibina untuk bertahan. Auraplex mereka dan membina mesin pelabel dan pembungkusan di kilangnya sendiri di Seri Kembangan, Selangor.' },
    zh: { title: '关于 Auraplex — 马来西亚本土贴标机制造商', description: '马来西亚设计制造，经久耐用。Auraplex 在雪兰莪史里肯邦安自有工厂设计并制造贴标机与包装机，本地零件与工程师支持。' },
  },
  contact: {
    en: { title: 'Contact Auraplex — Labelling Machine Quote Malaysia', description: 'Get a labelling machine quote, book a factory tour or request service. Auraplex, Seri Kembangan, Selangor, near Kuala Lumpur. Call 1700-82-6502.' },
    ms: { title: 'Hubungi Auraplex — Sebut Harga Mesin Pelabel Malaysia', description: 'Dapatkan sebut harga mesin pelabel, tempah lawatan kilang atau minta servis. Auraplex, Seri Kembangan, Selangor, dekat Kuala Lumpur. Hubungi 1700-82-6502.' },
    zh: { title: '联系 Auraplex — 马来西亚贴标机报价', description: '获取贴标机报价、预约工厂参观或申请维修服务。Auraplex 位于雪兰莪史里肯邦安，邻近吉隆坡、蒲种与布城。热线 1700-82-6502。' },
  },
  services: {
    en: { title: 'Labelling Machine Repair & Service Malaysia | Auraplex', description: 'Installation, maintenance, repair, spare parts, operator training and custom automation for labelling and packaging machines across Malaysia.' },
    ms: { title: 'Servis & Pembaikan Mesin Pelabel Malaysia | Auraplex', description: 'Pemasangan, penyelenggaraan, pembaikan, alat ganti, latihan operator dan automasi tersuai untuk mesin pelabel dan pembungkusan di seluruh Malaysia.' },
    zh: { title: '马来西亚贴标机维修、安装与保养 | Auraplex', description: '贴标机与包装机的安装、保养、维修、零件、操作培训与定制自动化 — Auraplex 工程师服务全马。' },
  },
  machineFinder: {
    en: { title: 'Labelling Machine Finder: Pick the Right Model | Auraplex', description: 'Not sure which labelling machine you need? Describe your product, label and output in your own words and get matching Auraplex machines in a minute.' },
    ms: { title: 'Pencari Mesin Pelabel: Pilih Model Sesuai | Auraplex', description: 'Tidak pasti mesin pelabel mana yang sesuai? Terangkan produk, label dan jumlah pengeluaran anda, dan dapatkan cadangan mesin Auraplex yang sepadan.' },
    zh: { title: '贴标机机型推荐：找到合适的设备 | Auraplex', description: '不确定需要哪种贴标机？用自己的话描述产品、标签与产量，即可获得合适的 Auraplex 机型建议。' },
  },
  news: {
    en: { title: 'News, Exhibitions & Machine Builds | Auraplex Malaysia', description: 'Auraplex news, industry awards, exhibition updates and announcements from the Seri Kembangan floor.' },
    ms: { title: 'Berita, Pameran & Pembinaan Mesin | Auraplex Malaysia', description: 'Berita Auraplex, anugerah industri, kemas kini pameran dan pengumuman dari lantai kilang Seri Kembangan.' },
    zh: { title: '新闻、展会与机器制造动态 | Auraplex 马来西亚', description: 'Auraplex 新闻、行业奖项、展会动态与来自史里肯邦安车间的公告。' },
  },
  guides: {
    en: { title: 'Labelling Machine Guides: Types & How They Work | Auraplex', description: 'What a labelling machine is, how it works, and how to choose between top, wrap-around, two-side, bottom, automatic and semi-automatic machines.' },
    ms: { title: 'Panduan Mesin Pelabel: Jenis & Cara Berfungsi | Auraplex', description: 'Apakah mesin pelabel, cara ia berfungsi dan cara memilih antara mesin pelabel atas, balut keliling, dua sisi, bawah, automatik dan separa automatik.' },
    zh: { title: '贴标机指南：类型与工作原理 | Auraplex', description: '什么是贴标机、贴标机如何工作，以及如何在顶部、环绕、双面、底部、全自动与半自动贴标机之间做出选择。' },
  },
  caseStudies: {
    en: { title: 'Recognition & Milestones — Auraplex', description: 'Auraplex Sdn Bhd was recognised as a best company for innovation, and exhibits at trade shows such as MIMF at MITEC, Kuala Lumpur.' },
    ms: { title: 'Pengiktirafan & Pencapaian — Auraplex', description: 'Auraplex Sdn Bhd diiktiraf sebagai syarikat terbaik untuk inovasi, dan menyertai pameran seperti MIMF di MITEC, Kuala Lumpur.' },
    zh: { title: '荣誉与里程碑 — Auraplex', description: 'Auraplex SDN BHD 获评最佳创新企业，并参加吉隆坡 MITEC 举办的马来西亚国际机械展（MIMF）等展会。' },
  },
  internship: {
    en: { title: 'Engineering Internship in Selangor, Malaysia | Auraplex', description: 'Paid internships at Auraplex Seri Kembangan — mechanical, electrical, controls, software, industrial design, and service. 3–6 months on the factory floor.' },
    ms: { title: 'Latihan Industri Kejuruteraan di Selangor | Auraplex', description: 'Latihan industri bergaji di Auraplex Seri Kembangan — mekanikal, elektrik, kawalan, perisian, reka bentuk industri dan servis. 3–6 bulan di lantai kilang.' },
    zh: { title: '雪兰莪工程实习机会 | Auraplex 马来西亚', description: 'Auraplex 史里肯邦安带薪实习 — 机械、电气、控制、软件、工业设计与服务。工厂车间实战 3–6 个月。' },
  },
  yearReview: {
    en: { title: '2026 on the floor — Auraplex', description: 'A year in machines — the Auraplex 2026 year in review. The full catalogue of labelling, packaging and automation machines, engineered in Selangor.' },
    ms: { title: '2026 di lantai kilang — Auraplex', description: 'Setahun dalam mesin — tinjauan tahun 2026 Auraplex. Katalog penuh mesin pelabel, pembungkusan dan automasi, direka di Selangor.' },
    zh: { title: '2026 车间纪实 — Auraplex', description: '机器里的一年 — Auraplex 2026 年度回顾。贴标机、包装机与自动化设备的完整目录，雪兰莪制造。' },
  },
  privacy: {
    en: { title: 'Privacy Policy (PDPA) | Auraplex Sdn Bhd Malaysia', description: 'How Auraplex SDN BHD collects, uses and protects your personal data under Malaysia’s Personal Data Protection Act 2010 (PDPA).' },
    ms: { title: 'Dasar Privasi (PDPA) | Auraplex Sdn Bhd Malaysia', description: 'Bagaimana Auraplex SDN BHD mengumpul, menggunakan dan melindungi data peribadi anda di bawah Akta Perlindungan Data Peribadi 2010 (PDPA) Malaysia.' },
    zh: { title: '隐私政策 (PDPA) | Auraplex Sdn Bhd 马来西亚', description: 'Auraplex SDN BHD 如何依据马来西亚《2010 年个人资料保护法》(PDPA)收集、使用和保护您的个人资料。' },
  },
  terms: {
    en: { title: 'Website Terms of Use | Auraplex Sdn Bhd Malaysia', description: `The terms governing your use of ${SITE_HOST} and the information it provides about Auraplex SDN BHD machines and services.` },
    ms: { title: 'Terma Penggunaan Laman Web | Auraplex Sdn Bhd', description: `Terma yang mengawal penggunaan ${SITE_HOST} dan maklumat yang disediakannya tentang mesin dan perkhidmatan Auraplex SDN BHD.` },
    zh: { title: '网站使用条款 | Auraplex Sdn Bhd 马来西亚', description: `规范您使用 ${SITE_HOST} 及其提供的 Auraplex SDN BHD 机器与服务信息的条款。` },
  },
};

/** Cities/states listed in the visible "areas we serve" copy and areaServed. */
export const SERVICE_AREAS = [
  'Selangor', 'Kuala Lumpur', 'Putrajaya', 'Negeri Sembilan', 'Melaka', 'Johor',
  'Penang', 'Perak', 'Kedah', 'Perlis', 'Pahang', 'Terengganu', 'Kelantan',
  'Sabah', 'Sarawak', 'Labuan',
] as const;

/** Breadcrumb labels per locale — JSON-LD and the visible trail must read in
 *  the page's language, not English on every locale. */
const CRUMBS: Record<MetaLocale, { home: string; products: string; labelling: string; news: string }> = {
  en: { home: 'Home', products: 'Products', labelling: 'Labelling Machines', news: 'News' },
  ms: { home: 'Laman Utama', products: 'Produk', labelling: 'Mesin Pelabel', news: 'Berita' },
  zh: { home: '首页', products: '产品', labelling: '贴标机', news: '新闻' },
};

export function crumbLabels(locale: string) {
  return CRUMBS[locale === 'ms' || locale === 'zh' ? locale : 'en'];
}

const TITLE_MAX = 60;

// Words a cut must not end on ("…with a", "…dan"), English and Malay.
const DANGLING = new Set([
  'a', 'an', 'and', 'or', 'of', 'the', 'to', 'for', 'with', 'in', 'on', 'by', 'at', 'as', 'from', 'that', 'which',
  'dan', 'atau', 'yang', 'dengan', 'untuk', 'di', 'ke', 'pada', 'dari', 'sebuah',
]);

/** Cut `text` to `max` characters at a word boundary, never ending mid-phrase on a connective. */
function cutAtWord(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(' ');
  const words = (space > max * 0.5 ? cut.slice(0, space) : cut).split(' ');
  while (words.length > 3 && DANGLING.has(words[words.length - 1].toLowerCase().replace(/[^a-z]/g, ''))) words.pop();
  return words.join(' ').replace(/[\s,;:\-–—|&+]+$/, '');
}

/**
 * Product-page <title>, kept within 60 chars so Google shows it whole. Tries
 * "<name> Malaysia | Auraplex", then "<name> | Auraplex", then the bare name;
 * a name that is itself too long needs a seo.title override (lib/catalog.ts,
 * or the admin's Google tab) and is otherwise cut at a word boundary.
 */
export function productTitle(name: string, locale: string): string {
  if (locale === 'zh') return `马来西亚${/^[A-Za-z0-9]/.test(name) ? ' ' : ''}${name} | Auraplex`;
  const candidates = [`${name} Malaysia | Auraplex`, `${name} | Auraplex`, name];
  return candidates.find((c) => c.length <= TITLE_MAX) ?? cutAtWord(name, TITLE_MAX);
}

/** News/article <title>: "<headline> | Auraplex", dropping the brand when that would run long. */
export function articleTitle(headline: string): string {
  const full = `${headline} | Auraplex`;
  return full.length <= TITLE_MAX ? full : cutAtWord(headline, TITLE_MAX);
}

const DESCRIPTION_MAX: Record<MetaLocale, number> = { en: 155, ms: 155, zh: 75 }; // CJK glyphs are ~2x as wide
const MADE_IN: Record<MetaLocale, { full: string; short: string }> = {
  en: {
    full: 'Built in Selangor by Auraplex — installation, spare parts and service across Malaysia. Get a quote.',
    short: 'Built in Selangor by Auraplex. Get a quote.',
  },
  ms: {
    full: 'Dibina di Selangor oleh Auraplex — pemasangan, alat ganti dan servis di seluruh Malaysia. Dapatkan sebut harga.',
    short: 'Dibina di Selangor oleh Auraplex. Dapatkan sebut harga.',
  },
  zh: {
    full: 'Auraplex 雪兰莪制造 — 全马安装、零件与售后服务。立即询价。',
    short: 'Auraplex 雪兰莪制造。立即询价。',
  },
};

/** `text` up to its last clause break (comma, dash, colon or semicolon) within `max`, as a sentence. */
function cutAtClause(text: string, max: number, stop: string): string | undefined {
  const cut = text.slice(0, max);
  const last = (...breaks: string[]) => Math.max(...breaks.map((b) => cut.lastIndexOf(b)));
  const strong = last(' — ', '; ', ': ', '；', '：');
  const comma = last(', ', '，');
  // "… in the same pass — for food.": a stub after a dash or colon goes too.
  const at = comma - strong < 25 && strong >= max * 0.45 ? strong : Math.max(strong, comma);
  return at >= max * 0.45 ? `${cut.slice(0, at).trimEnd()}${stop}` : undefined;
}

/**
 * Shorten to `max` without breaking off mid-phrase: the last full sentence if
 * one fits, else a clause followed by `tail`, else a clause alone, and only
 * then at a word with an ellipsis.
 */
function fitDescription(text: string, max: number, tail: string, stop: string): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const sentence = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('。'), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  if (sentence >= max * 0.55) return cut.slice(0, sentence + 1);
  const withTail = cutAtClause(text, max - tail.length - 1, stop);
  if (withTail) return `${withTail}${stop === '。' ? '' : ' '}${tail}`;
  return cutAtClause(text, max, stop) ?? `${cutAtWord(text, max - 1)}…`;
}

/**
 * Product-page meta description within the length Google shows: the machine
 * summary plus the longest "built in Selangor" tail that still fits. Model
 * numbers (AR320, V2) missing from the summary are put in front, so sibling
 * machines that share a summary don't end up with identical descriptions.
 */
export function productDescription(name: string, summary: string, locale: string): string {
  const loc: MetaLocale = locale === 'ms' || locale === 'zh' ? locale : 'en';
  const max = DESCRIPTION_MAX[loc];
  const models = name.match(/\b[A-Za-z]*\d+[A-Za-z]*\b/g) ?? [];
  const missing = models.some((m) => !summary.toLowerCase().includes(m.toLowerCase()));
  // Short names only: a 60-character machine name would eat the whole budget.
  const body = (missing && name.length <= 30 ? `${name}: ${summary}` : summary).trim();
  const lead = /[.。!?！？]$/.test(body) ? body : `${body}${loc === 'zh' ? '。' : '.'}`;
  const join = loc === 'zh' ? '' : ' ';
  for (const tail of [MADE_IN[loc].full, MADE_IN[loc].short]) {
    const candidate = `${lead}${join}${tail}`;
    if (candidate.length <= max) return candidate;
  }
  return fitDescription(lead, max, MADE_IN[loc].short, loc === 'zh' ? '。' : '.');
}

/** OG locale tag (en_MY / ms_MY / zh_MY) for a given app locale. */
export function ogLocale(locale: string): string {
  return locale === 'ms' ? 'ms_MY' : locale === 'zh' ? 'zh_MY' : 'en_MY';
}

/** Localized title/description for a page; falls back to English. */
export function localizedMeta(page: string, locale: string): MetaText {
  const entry = PAGE_META[page];
  const loc: MetaLocale = locale === 'ms' || locale === 'zh' ? locale : 'en';
  return entry?.[loc] ?? entry?.en ?? { title: 'Auraplex', description: '' };
}

export function buildMetadata(opts: {
  title: string;
  description: string;
  path?: string;
  image?: string;
  locale?: string;
  /** Set for thin/unfinished pages that should not be indexed (still crawled). */
  noindex?: boolean;
  /** News and guides: dates for the share card (og:type article). */
  article?: { publishedTime: string; modifiedTime?: string };
  /**
   * The body exists only in English (privacy, terms): every locale's canonical
   * is the English page and no hreflang siblings are announced, so the ms/zh
   * copies don't count as Malay or Chinese duplicates.
   */
  englishOnly?: boolean;
}): Metadata {
  const path = opts.path ?? '';
  const url = `${SITE}${path}`;
  // Callers pass a locale-prefixed path (e.g. "/en/about"). Strip the leading
  // locale segment so the hreflang alternates point at the correct sibling
  // URLs (…/ms/about, …/zh/about) instead of double-prefixing (…/en/en/about).
  const bare = path.replace(/^\/(en|ms|zh)(?=\/|$)/, '');
  // Without a photo the share image is a text card drawn by /api/og, which is
  // always 1200x630. A photo has its own size, so none is claimed for it.
  const shareImage = opts.image
    ? { url: opts.image, alt: opts.title }
    : {
        url: `/api/og?title=${encodeURIComponent(opts.title)}&subtitle=${encodeURIComponent(opts.description)}`,
        width: 1200,
        height: 630,
        alt: opts.title,
      };
  return {
    metadataBase: new URL(SITE),
    title: opts.title,
    description: opts.description,
    applicationName: 'Auraplex',
    authors: [{ name: 'Auraplex Sdn Bhd', url: SITE }],
    creator: 'Auraplex Sdn Bhd',
    publisher: 'Auraplex Sdn Bhd',
    category: 'Industrial machinery',
    formatDetection: { telephone: true, address: true, email: true },
    other: {
      'geo.region': 'MY-10',
      'geo.placename': 'Seri Kembangan, Selangor, Malaysia',
    },
    alternates: opts.englishOnly
      ? { canonical: `${SITE}/en${bare}` }
      : {
          canonical: url,
          languages: {
            'en-MY': `${SITE}/en${bare}`,
            'ms-MY': `${SITE}/ms${bare}`,
            'zh-MY': `${SITE}/zh${bare}`,
            'x-default': `${SITE}/en${bare}`,
          },
        },
    openGraph: {
      ...(opts.article ? { type: 'article' as const, ...opts.article } : { type: 'website' as const }),
      url,
      title: opts.title,
      description: opts.description,
      siteName: 'Auraplex',
      locale: opts.locale ?? 'en_MY',
      alternateLocale: ['en_MY', 'ms_MY', 'zh_MY'].filter((l) => l !== (opts.locale ?? 'en_MY')),
      images: [shareImage],
    },
    twitter: {
      card: 'summary_large_image',
      title: opts.title,
      description: opts.description,
      images: [{ url: shareImage.url, alt: shareImage.alt }],
    },
    robots: opts.noindex
      ? { index: false, follow: true, googleBot: { index: false, follow: true } }
      : {
          index: true,
          follow: true,
          // Allow large image previews and full snippets/video previews —
          // machine photography and demo videos are the strongest SERP assets.
          googleBot: {
            index: true,
            follow: true,
            'max-image-preview': 'large',
            'max-snippet': -1,
            'max-video-preview': -1,
          },
        },
  };
}

/**
 * The business entity, emitted site-wide from the locale layout. Typed as
 * LocalBusiness (an Organization subtype) so the same @id carries both the
 * brand signals and the local-pack signals (address, hours, map). This
 * replaces the separate LocalBusiness block that only /contact used to emit,
 * which shared this @id but disagreed on areaServed.
 *
 * Address, phones, email, hours and social profiles come from the content
 * admin's Business details (pass getBusinessDetails()). `geo` is emitted only
 * once a Google Business Profile pin has been entered there — never guessed.
 */
export function organizationSchema(b: BusinessDetails = BUILT_IN_BUSINESS) {
  const a = b.address;
  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': `${SITE}/#organization`,
    name: 'Auraplex SDN BHD',
    legalName: 'Auraplex Sdn Bhd',
    alternateName: ['Auraplex', 'Auto Labeller Malaysia', 'Auraplex Labelling Machine'],
    description:
      'Malaysian manufacturer of automatic and semi-automatic labelling machines, sticker label applicators, packaging and band sealing machines, based in Seri Kembangan, Selangor.',
    slogan: 'Your factory automation solution. Engineered in Selangor.',
    url: SITE,
    email: b.email,
    logo: `${SITE}/brand/auraplex-logo.png`,
    image: `${SITE}/brand/auraplex-logo.png`,
    areaServed: [
      { '@type': 'Country', name: 'Malaysia' },
      ...SERVICE_AREAS.map((name) => ({ '@type': 'State', name })),
      { '@type': 'Country', name: 'Singapore' },
      { '@type': 'Country', name: 'Brunei' },
    ],
    knowsAbout: [
      'Labelling machines', 'Self-adhesive label applicators', 'Bottle labelling',
      'Wrap-around labelling', 'Print and apply labelling', 'Packaging machinery',
      'Band sealing machines', 'Industrial 3D printing', 'Factory automation',
    ],
    makesOffer: {
      '@type': 'Offer',
      itemOffered: {
        '@type': 'Service',
        name: 'Labelling machine design, installation, servicing and spare parts',
        areaServed: { '@type': 'Country', name: 'Malaysia' },
      },
    },
    foundingDate: '2021-05-12',
    // Companies Commission of Malaysia (SSM) registration number.
    identifier: {
      '@type': 'PropertyValue',
      propertyID: 'SSM',
      value: '202101018075',
    },
    sameAs: b.social.map((x) => x.url),
    address: {
      '@type': 'PostalAddress',
      streetAddress: a.street,
      postalCode: a.postalCode,
      addressLocality: a.city,
      addressRegion: a.state,
      addressCountry: 'MY',
    },
    ...(a.latitude !== undefined && a.longitude !== undefined
      ? { geo: { '@type': 'GeoCoordinates', latitude: a.latitude, longitude: a.longitude } }
      : {}),
    hasMap: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `Auraplex Sdn Bhd, ${oneLineAddress(b)}`,
    )}`,
    telephone: intlPhone(b.phone),
    openingHoursSpecification: b.openingHours.map((h) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: h.days.length === 1 ? h.days[0] : h.days,
      opens: h.opens,
      closes: h.closes,
    })),
    ...(b.salesHotline
      ? {
          contactPoint: {
            '@type': 'ContactPoint',
            contactType: 'sales',
            telephone: intlPhone(b.salesHotline),
            areaServed: 'MY',
            availableLanguage: ['English', 'Malay', 'Chinese'],
          },
        }
      : {}),
  };
}

/** WebSite entity — lets search engines tie the brand name to this domain. */
export function websiteSchema(locale: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE}/#website`,
    url: SITE,
    name: 'Auraplex',
    alternateName: ['Auraplex Sdn Bhd', 'Auto Labeller Malaysia'],
    inLanguage: locale === 'ms' ? 'ms-MY' : locale === 'zh' ? 'zh-MY' : 'en-MY',
    publisher: { '@id': `${SITE}/#organization` },
  };
}

export function productSchema(p: {
  name: string;
  description: string;
  image: string | null;
  monthlyPrice: number | null;
  slug: string;
  locale?: string;
  category?: string;
}) {
  const url = `${SITE}/${p.locale ?? 'en'}/products/${p.slug}`;
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${url}#product`,
    url,
    sku: p.slug,
    name: p.name,
    description: p.description,
    category: p.category,
    countryOfOrigin: { '@type': 'Country', name: 'Malaysia' },
    manufacturer: { '@id': `${SITE}/#organization` },
    // Absolute URL. Falls back to the dynamic OG image (there is no static
    // /og/default.png) for machines without photography.
    image: p.image
      ? `${SITE}${p.image}`
      : `${SITE}/api/og?title=${encodeURIComponent(p.name)}`,
    brand: { '@type': 'Brand', name: 'Auraplex' },
  };

  // Google treats a Product without offers, review or aggregateRating as an
  // invalid item, and Auraplex sells on "quote on request". So the Product
  // entity is only emitted when a real published price exists; the page keeps
  // its BreadcrumbList and VideoObject markup either way.
  if (p.monthlyPrice == null || p.monthlyPrice <= 0) return null;
  {
    schema.offers = {
      '@type': 'Offer',
      url,
      priceCurrency: 'MYR',
      price: p.monthlyPrice,
      priceSpecification: {
        '@type': 'UnitPriceSpecification',
        price: p.monthlyPrice,
        priceCurrency: 'MYR',
        referenceQuantity: { '@type': 'QuantitativeValue', value: 1, unitText: 'MONTH' },
      },
      availability: 'https://schema.org/InStock',
      seller: { '@type': 'Organization', name: 'Auraplex SDN BHD' },
    };
  }

  return schema;
}

export function articleSchema(a: {
  title: string;
  description: string;
  datePublished: string;
  /** Last edit in the content admin; the publication date when never edited. */
  dateModified?: string;
  image: string | null;
  slug: string;
  locale: string;
  /** 'news' (default) → NewsArticle at /news/…; 'guides' → Article at /guides/…
   *  (evergreen how-tos aren't news, so NewsArticle would misdescribe them). */
  section?: 'news' | 'guides';
}) {
  const section = a.section ?? 'news';
  return {
    '@context': 'https://schema.org',
    '@type': section === 'guides' ? 'Article' : 'NewsArticle',
    headline: a.title,
    description: a.description,
    inLanguage: a.locale === 'ms' ? 'ms-MY' : a.locale === 'zh' ? 'zh-MY' : 'en-MY',
    datePublished: a.datePublished,
    dateModified: a.dateModified ?? a.datePublished,
    image: a.image
      ? `${SITE}${a.image}`
      : `${SITE}/api/og?title=${encodeURIComponent(a.title)}`,
    mainEntityOfPage: `${SITE}/${a.locale}/${section}/${a.slug}`,
    author: {
      '@type': 'Organization',
      name: 'Auraplex SDN BHD',
      '@id': `${SITE}/#organization`,
      url: SITE,
    },
    publisher: {
      '@type': 'Organization',
      '@id': `${SITE}/#organization`,
      name: 'Auraplex SDN BHD',
      logo: { '@type': 'ImageObject', url: `${SITE}/brand/auraplex-logo.png` },
    },
  };
}

/**
 * VideoObject JSON-LD for each YouTube URL that has an entry in VIDEO_META.
 * URLs that don't parse or have no metadata are skipped — a VideoObject
 * without uploadDate is flagged invalid by Search Console, so emitting
 * nothing beats emitting a broken item.
 */
/**
 * @param meta  video details from the content admin (Machine.videoMeta); ids
 *              missing there fall back to the snapshot in lib/video-meta.ts.
 */
export function videoObjectSchemas(urls: string[], meta: Record<string, VideoMeta> = {}) {
  const ids = [...new Set(urls.map((u) => youtubeId(u)).filter((id): id is string => !!id))];
  return ids
    .filter((id) => meta[id] ?? VIDEO_META[id])
    .map((id) => {
      const v = meta[id] ?? VIDEO_META[id];
      return {
        '@context': 'https://schema.org',
        '@type': 'VideoObject',
        '@id': `https://www.youtube.com/watch?v=${id}`,
        name: v.title,
        description: v.description,
        thumbnailUrl: youtubeThumbnail(id),
        uploadDate: v.uploadDate,
        duration: v.duration,
        embedUrl: `https://www.youtube.com/embed/${id}`,
        url: `https://www.youtube.com/watch?v=${id}`,
        publisher: { '@id': `${SITE}/#organization` },
      };
    });
}

export function faqSchema(items: { q: string; a: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((i) => ({
      '@type': 'Question',
      name: i.q,
      acceptedAnswer: { '@type': 'Answer', text: i.a },
    })),
  };
}

export function breadcrumbSchema(items: { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.name,
      item: it.url,
    })),
  };
}
