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
 *
 * This file only gathers the data (CMS, catalogue, messages). Turning it into
 * documents is lib/knowledge-build.ts, which has no framework dependencies so
 * scripts and tests can run the very same code.
 */
import { cacheTag } from 'next/cache';
import { localizeMachine, localizedCategoryLabel } from '@/lib/catalog-i18n';
import { localizeNewsPost, localizedNewsCategory } from '@/lib/news-i18n';
import { localizeGuide } from '@/lib/guides';
import { getMachines } from '@/lib/content/machines';
import { getGuides } from '@/lib/content/guides';
import { getNewsByDate } from '@/lib/content/news';
import { SALES_CONTACTS, formatOpeningHours, getBusinessDetails, oneLineAddress } from '@/lib/content/settings';
import { buildAllowedContacts, type AllowedContacts } from '@/lib/contact-patterns';
import {
  buildKnowledgeDocs,
  guideBlocksToText,
  type KnowledgeDoc,
  type KnowledgeLocale,
  type KnowledgeMessages,
} from '@/lib/knowledge-build';
import { richTextToPlain } from '@/lib/content/rich-text';
import { SERVICE_AREAS, SITE, localizedMeta } from '@/lib/seo';
import { VIDEO_META } from '@/lib/video-meta';
import { youtubeId } from '@/lib/youtube';
import { WHATSAPP_NUMBER } from '@/lib/utils';

export type { KnowledgeDoc, KnowledgeLocale };
export { KNOWLEDGE_LOCALES } from '@/lib/knowledge-build';
// Kept here so existing imports keep working; the memoised version lives in lib/passages.ts.
export { getPassages } from '@/lib/passages';

const MESSAGES = {
  en: () => import('@/messages/en.json').then((m) => m.default),
  ms: () => import('@/messages/ms.json').then((m) => m.default),
  zh: () => import('@/messages/zh.json').then((m) => m.default),
} as const;

export async function getKnowledge(locale: KnowledgeLocale): Promise<KnowledgeDoc[]> {
  'use cache';
  cacheTag('cms', 'machines', 'guides', 'news', 'settings');
  // No explicit cacheLife on purpose: an explicit outer lifetime overrides the
  // inner ones, so when a loader falls back to built-in content (CMS down) and
  // asks for 'minutes', chat and search would keep that fallback for an hour.
  // Without it this uses the default profile (15 min), shortened by any
  // shorter inner lifetime. CMS edits still revalidate it through the tags.

  const [machines, guides, news, business, messages] = await Promise.all([
    getMachines(),
    getGuides(),
    getNewsByDate(),
    getBusinessDetails(),
    MESSAGES[locale]() as Promise<KnowledgeMessages>,
  ]);

  return buildKnowledgeDocs({
    locale,
    site: SITE,
    messages,
    business,
    pageTitle: (key) => localizedMeta(key, locale).title,
    contacts: {
      address: oneLineAddress(business),
      phone: `${business.phone}${business.salesHotline ? `; sales hotline ${business.salesHotline}` : ''}`,
      email: business.email,
      whatsapp: `https://wa.me/${WHATSAPP_NUMBER}`,
      sales: SALES_CONTACTS.map((p) => `${p.name} ${p.phone}`).join('; '),
      hours: formatOpeningHours(business, locale).join('; '),
      areas: SERVICE_AREAS.join(', '),
      social: business.social.map((s) => `${s.platform} ${s.url}`).join('; '),
    },
    machines: machines.map((raw) => {
      const m = localizeMachine(raw, locale);
      const videoLines = m.videos
        .map((v) => {
          const id = youtubeId(v);
          const meta = (id && (m.videoMeta?.[id] ?? VIDEO_META[id])) || null;
          return meta ? `Video: ${meta.title}${meta.description ? ` — ${meta.description}` : ''}` : '';
        })
        .filter(Boolean);
      return {
        slug: m.slug,
        name: m.name,
        nameEn: m.nameEn ?? raw.name,
        category: m.category,
        categoryLabel: localizedCategoryLabel(m.category, locale),
        summary: m.summary,
        summaryEn: raw.summary,
        specs: m.specs,
        speed: m.speed,
        image: m.image,
        videoLines,
      };
    }),
    guides: guides.map((raw) => {
      const g = localizeGuide(raw, locale);
      return { slug: g.slug, title: g.title, summary: g.summary, image: g.image, body: g.rich ? richTextToPlain(g.rich) : guideBlocksToText(g.body) };
    }),
    news: news.map((raw) => {
      const n = localizeNewsPost(raw, locale);
      return {
        slug: n.slug,
        title: n.title,
        categoryLabel: localizedNewsCategory(n.category, locale),
        date: n.date,
        summary: n.summary,
        image: n.image,
        body: n.rich ? richTextToPlain(n.rich) : n.body.join('\n'),
      };
    }),
  });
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
