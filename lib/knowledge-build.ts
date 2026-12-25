/**
 * Builds the site's plain-text documents (one per machine, guide, news post,
 * static page, plus the company facts) from data the caller has already
 * gathered and localised.
 *
 * This is the pure half of lib/knowledge.ts: no `next/*`, no `'use cache'`, no
 * network. lib/knowledge.ts fetches the data (CMS, catalogue, messages) and
 * calls it; scripts/fixtures/site-fixture.ts calls the very same function with
 * data read from messages/*.json and lib/catalog, so tests exercise exactly
 * what production builds (company facts, the overview entry, machine "Tags:"
 * lines, placeholder skipping).
 */
import type { BusinessDetails } from '@/lib/content/business';
import { formatOpeningHours, oneLineAddress } from '@/lib/content/business';

export type KnowledgeLocale = 'en' | 'ms' | 'zh';
export const KNOWLEDGE_LOCALES: KnowledgeLocale[] = ['en', 'ms', 'zh'];

export type KnowledgeDoc = {
  id: string;
  type: 'machine' | 'guide' | 'news' | 'page' | 'company';
  locale: KnowledgeLocale;
  title: string;
  /** Absolute URL of the page this document describes. */
  url: string;
  /** Site-relative path, e.g. /en/products/top-labelling-machine. */
  path: string;
  text: string;
  /** Cover picture (site-relative), when the page has one — shown on result cards. */
  image?: string;
};

/** A messages/<locale>.json tree. Typed loosely on purpose: the files are large and pages pick what they need. */
export type KnowledgeMessages = Record<string, any>;

/** A machine, already in the document's language. */
export type KnowledgeMachine = {
  slug: string;
  name: string;
  /** Canonical English name; tag words are read from it so they work in every language. */
  nameEn?: string;
  category: 'labelling' | 'packaging' | 'automation';
  /** Localised category ("Labelling" / "Pelabel" / "贴标"). */
  categoryLabel: string;
  summary: string;
  /** English summary, read only to find tag words (containers, positions). */
  summaryEn?: string;
  specs?: { label: string; value: string; unit?: string }[];
  speed?: number | null;
  image?: string | null;
  /** "Video: title — description" lines, built by the caller. */
  videoLines?: string[];
};

export type KnowledgeGuide = { slug: string; title: string; summary: string; body: string; image?: string };

export type KnowledgeNews = { slug: string; title: string; categoryLabel: string; date: string; summary: string; body: string; image?: string };

/** The contact facts as text. Anything missing is left out of the company document. */
export type KnowledgeContacts = {
  address?: string;
  /** Office line, plus hotline if any, e.g. "+60-3-8940-7709; sales hotline 1700-82-6502". */
  phone?: string;
  email?: string;
  /** Full https://wa.me/<digits> link. */
  whatsapp?: string;
  /** The salespeople's own lines, e.g. "Mr. Kan 012-667 5762; Mr. Khor 016-201 0251". */
  sales?: string;
  hours?: string;
  areas?: string;
  social?: string;
};

export type KnowledgeBuildInput = {
  locale: KnowledgeLocale;
  /** Site origin, e.g. https://www.auraplex.info. Defaults to the production site. */
  site?: string;
  machines: KnowledgeMachine[];
  guides: KnowledgeGuide[];
  news: KnowledgeNews[];
  /** Used for any contact fact `contacts` does not give. */
  business?: BusinessDetails;
  messages: KnowledgeMessages;
  contacts?: KnowledgeContacts;
  /** The page's own title (SEO wording) for a static page key such as "home" or "services". */
  pageTitle?: (key: string) => string;
};

// ── messages → readable lines ───────────────────────────────────────────────

/** Keys that hold addresses, ids or accessibility labels rather than readable copy. */
const SKIP_KEY = /^(href|url|slug|image|icon|id|key|aria\w*)$|Aria$|Href$/;
/** A string with a `{placeholder}` is a template ("{n} machines"), not something a visitor reads. */
const PLACEHOLDER = /\{[^{}]*\}/;

/** Flatten a messages subtree into readable lines; FAQ items become Q/A pairs. */
export function flatten(node: unknown, out: string[] = []): string[] {
  if (typeof node === 'string') {
    const s = node.trim();
    if (s.length >= 3 && !/^[\d\s.,:/–-]+$/.test(s) && !PLACEHOLDER.test(s)) out.push(s);
  } else if (Array.isArray(node)) {
    for (const item of node) flatten(item, out);
  } else if (node && typeof node === 'object') {
    const o = node as Record<string, unknown>;
    if (typeof o.q === 'string' && typeof o.a === 'string') {
      out.push(`Q: ${o.q.trim()}\nA: ${o.a.trim()}`);
    } else {
      for (const [k, v] of Object.entries(o)) if (!SKIP_KEY.test(k)) flatten(v, out);
    }
  }
  return out;
}

const stripMarkup = (s: string) => s.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1');

type GuideBlockLike = { type: 'p'; text: string } | { type: 'h2'; text: string } | { type: 'ol'; items: string[] } | { type: 'ul'; items: string[] };

/** A guide's body blocks as plain lines (markup removed, list items as "- "). */
export function guideBlocksToText(blocks: GuideBlockLike[]): string {
  return blocks
    .map((b) => (b.type === 'p' || b.type === 'h2' ? stripMarkup(b.text) : b.items.map((i) => `- ${stripMarkup(i)}`).join('\n')))
    .join('\n');
}

/** Static pages whose copy lives in the messages files. Ids are pinned by the AI answers: do not rename. */
const PAGES: { key: string; path: string; pick: (m: KnowledgeMessages) => unknown }[] = [
  { key: 'home', path: '', pick: (m) => [m.home?.valueProps, m.home?.valueProp02, m.home?.faq] },
  { key: 'labelling', path: '/products/labelling-machines', pick: (m) => m.labellingLanding },
  { key: 'services', path: '/services', pick: (m) => m.pages?.services },
  { key: 'about', path: '/about', pick: (m) => m.pages?.about },
  { key: 'contact', path: '/contact', pick: (m) => m.pages?.contact },
  { key: 'internship', path: '/internship', pick: (m) => [m.pages?.careers, m.pages?.internship] },
  { key: 'machineFinder', path: '/machine-finder', pick: (m) => m.pages?.machineFinder },
  { key: 'caseStudies', path: '/case-studies', pick: (m) => m.pages?.caseStudies },
];

// ── the overview answer ─────────────────────────────────────────────────────

const OVERVIEW_Q: Record<KnowledgeLocale, string> = {
  en: 'What does Auraplex make and sell?',
  ms: 'Apakah yang dibuat dan dijual oleh Auraplex?',
  zh: 'Auraplex 生产和销售哪些产品？',
};

/** First sentence of a paragraph (to the first full stop, English or Chinese). */
function firstSentence(text: string): string {
  const m = /^[\s\S]*?[.。](?=\s|$|[\p{Script=Han}])/u.exec(text.trim());
  return (m ? m[0] : text).trim();
}

/**
 * "What does Auraplex make and sell?" answered from the site's own wording:
 * the about page says which product families the catalogue covers, the
 * labelling page says which kinds of labelling machine there are. Nothing here
 * is written fresh, so it cannot drift from the pages it summarises.
 */
function overviewDoc(i: KnowledgeBuildInput): { text: string } | null {
  const about = i.messages.pages?.about?.p3;
  const labelling = (i.messages.labellingLanding?.faq?.items as { q?: string; a?: string }[] | undefined)?.[0]?.a;
  const parts = [typeof about === 'string' ? firstSentence(about) : '', typeof labelling === 'string' ? labelling.trim() : ''].filter(Boolean);
  if (parts.length === 0) return null;
  return { text: `Q: ${OVERVIEW_Q[i.locale]}\nA: ${parts.join(' ')}` };
}

// ── machine tags ────────────────────────────────────────────────────────────

type TagWords = Record<KnowledgeLocale, string[]>;

/**
 * Words a visitor uses for a machine's container, label position and kind,
 * read from the machine's English name and summary and written out in each
 * language. They sit on a "Tags:" line under the summary so "which machine
 * labels square jars?" can find a machine whose name says "three side".
 */
const TAG_RULES: { when: RegExp; words: TagWords }[] = [
  { when: /\bbottles?\b/, words: { en: ['bottles'], ms: ['botol'], zh: ['瓶子', '瓶'] } },
  { when: /\bround\b|round[- ]shape/, words: { en: ['round'], ms: ['bulat'], zh: ['圆形', '圆瓶'] } },
  { when: /\boval\b/, words: { en: ['oval'], ms: ['bujur', 'elips'], zh: ['椭圆'] } },
  { when: /\bsquare\b/, words: { en: ['square'], ms: ['segi empat sama'], zh: ['方形'] } },
  { when: /\brectangular\b/, words: { en: ['rectangular'], ms: ['segi empat tepat'], zh: ['长方形'] } },
  { when: /\bjars?\b/, words: { en: ['jars'], ms: ['balang'], zh: ['罐子'] } },
  { when: /\bcans?\b/, words: { en: ['cans', 'tins'], ms: ['tin'], zh: ['罐'] } },
  { when: /\btapered neck|\bneck\b/, words: { en: ['neck label'], ms: ['label leher'], zh: ['瓶颈', '瓶身'] } },
  { when: /\bunit box|\bcartons?\b|corrugated|\bboxes\b|\bbox\b/, words: { en: ['boxes', 'cartons'], ms: ['kotak', 'karton'], zh: ['纸箱', '盒子'] } },
  { when: /\bpouch(?:es)?\b/, words: { en: ['pouches'], ms: ['pouch', 'uncang'], zh: ['袋装', '袋子'] } },
  { when: /\btrays?\b|clamshell|punnet/, words: { en: ['trays'], ms: ['dulang'], zh: ['托盘'] } },
  { when: /\begg\b/, words: { en: ['egg trays'], ms: ['dulang telur'], zh: ['蛋托', '鸡蛋托盘'] } },
  { when: /\blids?\b/, words: { en: ['lids'], ms: ['penutup'], zh: ['盖子'] } },
  { when: /\bflat\b|flat surface|flat-sided/, words: { en: ['flat surfaces'], ms: ['permukaan rata'], zh: ['平面'] } },
  { when: /irregular|uneven|odd[- ]shape|asymmetrical|jig/, words: { en: ['irregular shapes'], ms: ['bentuk tidak sekata'], zh: ['异形', '不规则'] } },
  { when: /plastic (?:container|packaging)/, words: { en: ['plastic containers'], ms: ['bekas plastik'], zh: ['塑料容器'] } },
  { when: /\btop\b/, words: { en: ['top labelling'], ms: ['label atas'], zh: ['顶部贴标'] } },
  { when: /\bbottom\b/, words: { en: ['bottom labelling'], ms: ['label bawah'], zh: ['底部贴标'] } },
  { when: /\bside\b|two[- ]side|three[- ]side|side labels?/, words: { en: ['side labelling'], ms: ['label sisi'], zh: ['侧面贴标'] } },
  { when: /wrap[- ]?around/, words: { en: ['wrap-around'], ms: ['balut keliling'], zh: ['环绕贴标'] } },
  { when: /front[- ]?(?:and|&)?[- ]?back/, words: { en: ['front and back'], ms: ['depan dan belakang'], zh: ['正反面'] } },
  { when: /corner/, words: { en: ['corner label'], ms: ['label sudut'], zh: ['转角贴标'] } },
  { when: /semi[- ]?auto/, words: { en: ['semi-automatic'], ms: ['separa automatik'], zh: ['半自动'] } },
  { when: /print(?:s|ing)?[- &]*(?:and )?apply|thermal transfer|batch numbers?|barcodes?/, words: { en: ['print and apply', 'batch number', 'date code'], ms: ['cetak dan tampal', 'nombor kelompok'], zh: ['打印贴标', '批号', '日期'] } },
  { when: /checking|vision|inspect/, words: { en: ['inspection'], ms: ['pemeriksaan'], zh: ['检测'] } },
  { when: /auto feeder|automatic feeder/, words: { en: ['auto feeder'], ms: ['pemakan automatik'], zh: ['自动送料'] } },
  { when: /\b3d printer|\bar\d{3}\b/, words: { en: ['3D printer', 'prototyping'], ms: ['pencetak 3D'], zh: ['3D打印机', '打印机'] } },
  { when: /\bsealing|band seal|sealer/, words: { en: ['sealing machine', 'sealer'], ms: ['mesin pengedap', 'pengedap'], zh: ['封口机', '封口'] } },
  { when: /\bapplicator\b/, words: { en: ['applicator'], ms: ['aplikator'], zh: ['施贴器'] } },
];

/** The tag words of a machine in `locale`, without repeats. */
export function machineTagWords(m: Pick<KnowledgeMachine, 'name' | 'nameEn' | 'summary' | 'summaryEn'>, locale: KnowledgeLocale): string[] {
  const hay = `${m.nameEn ?? m.name} ${m.summaryEn ?? (locale === 'en' ? m.summary : '')}`.toLowerCase();
  const out: string[] = [];
  for (const r of TAG_RULES) if (r.when.test(hay)) for (const w of r.words[locale]) if (!out.includes(w)) out.push(w);
  return out;
}

// ── the builder ─────────────────────────────────────────────────────────────

const DEFAULT_SITE = 'https://www.auraplex.info';

export function buildKnowledgeDocs(i: KnowledgeBuildInput): KnowledgeDoc[] {
  const { locale } = i;
  const site = i.site ?? DEFAULT_SITE;
  const doc = (d: Omit<KnowledgeDoc, 'locale' | 'url'> & { path: string }): KnowledgeDoc => ({
    ...d,
    path: `/${locale}${d.path}`,
    locale,
    url: `${site}/${locale}${d.path}`,
  });
  const pageTitle = (key: string) => i.pageTitle?.(key) ?? 'Auraplex';
  const docs: KnowledgeDoc[] = [];

  // Company and contact details first: the most common questions. One line per
  // fact, each starting with an English label (lib/passages.ts and the AI
  // answers find a fact by that label). There is deliberately no keyword-only
  // line: lib/passages.ts puts the retrieval words in each fact's heading.
  const c: KnowledgeContacts = { ...i.contacts };
  if (i.business) {
    const b = i.business;
    c.address ??= oneLineAddress(b);
    c.phone ??= `${b.phone}${b.salesHotline ? `; sales hotline ${b.salesHotline}` : ''}`;
    c.email ??= b.email;
    c.hours ??= formatOpeningHours(b, locale).join('; ');
    c.social ??= b.social.map((s) => `${s.platform} ${s.url}`).join('; ');
  }
  const lines = [
    c.address ? `Address: ${c.address}.` : '',
    // The email shares the phone line: "what's your email?" and "what's your phone number?" want the same fact.
    [c.phone ? `Phone: ${c.phone}.` : '', c.email ? `Email: ${c.email}.` : ''].filter(Boolean).join(' '),
    c.whatsapp ? `WhatsApp: ${c.whatsapp}.${c.sales ? ` Sales on WhatsApp: ${c.sales}.` : ''}` : '',
    c.hours ? `Opening hours: ${c.hours}.` : '',
    c.areas ? `Areas served: ${c.areas}.` : '',
    c.social ? `Social: ${c.social}.` : '',
  ].filter(Boolean);
  if (lines.length) {
    docs.push(doc({ id: 'company', type: 'company', title: pageTitle('contact'), path: '/contact', text: lines.join('\n') }));
  }

  for (const m of i.machines) {
    const tags = machineTagWords(m, locale);
    docs.push(
      doc({
        id: `machine:${m.slug}`,
        type: 'machine',
        title: m.name,
        path: `/products/${m.slug}`,
        image: m.image ?? undefined,
        text: [
          `${m.name} (${m.categoryLabel}).`,
          m.summary,
          tags.length ? `Tags: ${tags.join(', ')}` : '',
          ...(m.specs ?? []).map((s) => `${s.label}: ${s.value}${s.unit ? ` ${s.unit}` : ''}`),
          m.speed ? `Speed: ${m.speed} per minute.` : '',
          ...(m.videoLines ?? []),
        ]
          .filter(Boolean)
          .join('\n'),
      }),
    );
  }

  for (const g of i.guides) {
    docs.push(
      doc({
        id: `guide:${g.slug}`,
        type: 'guide',
        title: g.title,
        path: `/guides/${g.slug}`,
        image: g.image,
        text: [g.summary, g.body].filter(Boolean).join('\n'),
      }),
    );
  }

  for (const n of i.news) {
    docs.push(
      doc({
        id: `news:${n.slug}`,
        type: 'news',
        title: n.title,
        path: `/news/${n.slug}`,
        image: n.image,
        text: [`${n.categoryLabel} · ${n.date}`, n.summary, n.body].join('\n'),
      }),
    );
  }

  for (const p of PAGES) {
    const text = flatten(p.pick(i.messages)).join('\n');
    if (text) docs.push(doc({ id: `page:${p.key}`, type: 'page', title: pageTitle(p.key), path: p.path, text }));
  }

  // "What do you make and sell?" has no single page to point at, so it gets a
  // FAQ entry of its own, built from the about and labelling pages' wording.
  const overview = overviewDoc(i);
  if (overview) docs.push(doc({ id: 'page:overview', type: 'page', title: pageTitle('products'), path: '/products', text: overview.text }));

  return docs;
}
