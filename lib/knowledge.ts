/**
 * The whole site as a list of plain-text documents: every machine (with its
 * specs and video descriptions), guide, news post, service, FAQ, and the
 * company and contact details, in one language each. It is built from the same
 * content the pages render (including whatever was last published in the
 * content admin), so it is never out of date.
 *
 * Two things read it:
 *  - /api/site-search (this site): the AI chat widget shows the pages that best
 *    match a visitor's question, so every answer comes with real site links;
 *  - /knowledge.json and /llms-full.txt: the full text, for the AI service
 *    (chat-api) to ingest as its reference material, and for AI assistants.
 */
import { cacheLife, cacheTag } from 'next/cache';
import { localizeMachine, localizedCategoryLabel } from '@/lib/catalog-i18n';
import { localizeNewsPost, localizedNewsCategory } from '@/lib/news-i18n';
import { localizeGuide, type GuideBlock } from '@/lib/guides';
import { getMachines } from '@/lib/content/machines';
import { getGuides } from '@/lib/content/guides';
import { getNewsByDate } from '@/lib/content/news';
import { SALES_CONTACTS, formatOpeningHours, getBusinessDetails, oneLineAddress } from '@/lib/content/settings';
import { buildAllowedContacts, type AllowedContacts } from '@/lib/contact-patterns';
import { toPassages, type Passage } from '@/lib/passages';
import { richTextToPlain } from '@/lib/content/rich-text';
import { SERVICE_AREAS, SITE, localizedMeta } from '@/lib/seo';
import { VIDEO_META } from '@/lib/video-meta';
import { youtubeId } from '@/lib/youtube';
import { WHATSAPP_NUMBER } from '@/lib/utils';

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

const MESSAGES = {
  en: () => import('@/messages/en.json').then((m) => m.default),
  ms: () => import('@/messages/ms.json').then((m) => m.default),
  zh: () => import('@/messages/zh.json').then((m) => m.default),
} as const;

/** Keys that hold addresses, ids or accessibility labels rather than readable copy. */
const SKIP_KEY = /^(href|url|slug|image|icon|id|key|aria\w*)$|Aria$|Href$/;

/** Flatten a messages subtree into readable lines; FAQ items become Q/A pairs. */
function flatten(node: unknown, out: string[] = []): string[] {
  if (typeof node === 'string') {
    const s = node.trim();
    if (s.length >= 3 && !/^[\d\s.,:/–-]+$/.test(s)) out.push(s);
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

function guideBlocksToText(blocks: GuideBlock[]): string {
  return blocks
    .map((b) => (b.type === 'p' || b.type === 'h2' ? stripMarkup(b.text) : b.items.map((i) => `- ${stripMarkup(i)}`).join('\n')))
    .join('\n');
}

/**
 * The words people use when they want to reach the company, so a question like
 * "what's your phone number?" finds the contact details document.
 */
const CONTACT_WORDS: Record<KnowledgeLocale, string> = {
  en: 'Auraplex Sdn Bhd contact details: phone number, telephone, call, email address, WhatsApp, location, address, where to find us, visit the factory, opening hours, quote.',
  ms: 'Butiran hubungan Auraplex Sdn Bhd: nombor telefon, telefon, e-mel, WhatsApp, lokasi, alamat, di mana, lawatan kilang, waktu operasi, sebut harga.',
  zh: 'Auraplex Sdn Bhd 联系方式：电话号码、电话、邮箱、WhatsApp、位置、地址、在哪里、参观工厂、营业时间、报价。',
};

/** Static pages whose copy lives in the messages files. */
const PAGES: { key: string; path: string; pick: (m: Messages) => unknown }[] = [
  { key: 'home', path: '', pick: (m) => [m.home?.valueProps, m.home?.valueProp02, m.home?.faq] },
  { key: 'labelling', path: '/products/labelling-machines', pick: (m) => m.labellingLanding },
  { key: 'services', path: '/services', pick: (m) => m.pages?.services },
  { key: 'about', path: '/about', pick: (m) => m.pages?.about },
  { key: 'contact', path: '/contact', pick: (m) => m.pages?.contact },
  { key: 'internship', path: '/internship', pick: (m) => [m.pages?.careers, m.pages?.internship] },
  { key: 'machineFinder', path: '/machine-finder', pick: (m) => m.pages?.machineFinder },
  { key: 'caseStudies', path: '/case-studies', pick: (m) => m.pages?.caseStudies },
];
type Messages = Awaited<ReturnType<(typeof MESSAGES)['en']>> & Record<string, any>;

export async function getKnowledge(locale: KnowledgeLocale): Promise<KnowledgeDoc[]> {
  'use cache';
  cacheTag('cms', 'machines', 'guides', 'news', 'settings');
  cacheLife('hours');

  const url = (path: string) => `${SITE}/${locale}${path}`;
  const doc = (d: Omit<KnowledgeDoc, 'locale' | 'url'> & { path: string }): KnowledgeDoc => ({
    ...d,
    path: `/${locale}${d.path}`,
    locale,
    url: url(d.path),
  });

  const [machines, guides, news, business, messages] = await Promise.all([
    getMachines(),
    getGuides(),
    getNewsByDate(),
    getBusinessDetails(),
    MESSAGES[locale]() as Promise<Messages>,
  ]);
  const docs: KnowledgeDoc[] = [];

  // Company and contact details first: the most common questions.
  const hours = formatOpeningHours(business, locale).join('; ');
  docs.push(
    doc({
      id: 'company',
      type: 'company',
      title: localizedMeta('contact', locale).title,
      path: '/contact',
      text: [
        CONTACT_WORDS[locale],
        `Address: ${oneLineAddress(business)}.`,
        `Phone: ${business.phone}${business.salesHotline ? `; sales hotline ${business.salesHotline}` : ''}. Email: ${business.email}.`,
        `WhatsApp: https://wa.me/${WHATSAPP_NUMBER}. Sales on WhatsApp: ${SALES_CONTACTS.map((p) => `${p.name} ${p.phone}`).join('; ')}.`,
        hours ? `Opening hours: ${hours}.` : '',
        `Areas served: ${SERVICE_AREAS.join(', ')}.`,
        `Social: ${business.social.map((s) => `${s.platform} ${s.url}`).join('; ')}.`,
      ]
        .filter(Boolean)
        .join('\n'),
    }),
  );

  for (const raw of machines) {
    const m = localizeMachine(raw, locale);
    const videos = m.videos
      .map((v) => {
        const id = youtubeId(v);
        const meta = (id && (m.videoMeta?.[id] ?? VIDEO_META[id])) || null;
        return meta ? `Video: ${meta.title}${meta.description ? ` — ${meta.description}` : ''}` : '';
      })
      .filter(Boolean);
    docs.push(
      doc({
        id: `machine:${m.slug}`,
        type: 'machine',
        title: m.name,
        path: `/products/${m.slug}`,
        image: m.image ?? undefined,
        text: [
          `${m.name} (${localizedCategoryLabel(m.category, locale)}).`,
          m.summary,
          ...(m.specs ?? []).map((s) => `${s.label}: ${s.value}${s.unit ? ` ${s.unit}` : ''}`),
          m.speed ? `Speed: ${m.speed} per minute.` : '',
          ...videos,
        ]
          .filter(Boolean)
          .join('\n'),
      }),
    );
  }

  for (const raw of guides) {
    const g = localizeGuide(raw, locale);
    docs.push(
      doc({
        id: `guide:${g.slug}`,
        type: 'guide',
        title: g.title,
        path: `/guides/${g.slug}`,
        image: g.image,
        text: [g.summary, g.rich ? richTextToPlain(g.rich) : guideBlocksToText(g.body)].filter(Boolean).join('\n'),
      }),
    );
  }

  for (const raw of news) {
    const n = localizeNewsPost(raw, locale);
    docs.push(
      doc({
        id: `news:${n.slug}`,
        type: 'news',
        title: n.title,
        path: `/news/${n.slug}`,
        image: n.image,
        text: [
          `${localizedNewsCategory(n.category, locale)} · ${n.date}`,
          n.summary,
          n.rich ? richTextToPlain(n.rich) : n.body.join('\n'),
        ].join('\n'),
      }),
    );
  }

  for (const p of PAGES) {
    const text = flatten(p.pick(messages)).join('\n');
    if (text) {
      docs.push(
        doc({ id: `page:${p.key}`, type: 'page', title: localizedMeta(p.key, locale).title, path: p.path, text }),
      );
    }
  }

  return docs;
}

/**
 * The same text cut into small passages (one per FAQ entry, ~500 characters of a
 * long page, one per contact fact): what a question is matched against, and what
 * the AI service is handed to answer from. See lib/passages.ts.
 */
export async function getPassages(locale: KnowledgeLocale): Promise<Passage[]> {
  return toPassages(await getKnowledge(locale));
}

/**
 * The only phone numbers and email the AI assistants may give out — the ones in
 * the content admin's Business details plus the sales WhatsApp lines. Anything
 * else in an answer is corrected or removed (lib/ai-guardrails.ts).
 */
export async function getAiContacts(): Promise<AllowedContacts> {
  const b = await getBusinessDetails();
  return buildAllowedContacts({
    email: b.email,
    phone: b.phone,
    phones: [b.salesHotline, ...SALES_CONTACTS.map((p) => p.phone)],
  });
}

/**
 * All the site text the AI is allowed to quote — English plus the visitor's
 * language. The guardrails (lib/ai-guardrails.ts) check every figure in an AI
 * answer against this.
 */
export async function getSiteText(locale: KnowledgeLocale): Promise<string> {
  const docs = locale === 'en' ? await getKnowledge('en') : [...(await getKnowledge('en')), ...(await getKnowledge(locale))];
  return docs.map((d) => d.text).join('\n');
}
