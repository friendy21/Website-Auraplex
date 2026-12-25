/**
 * A copy of the site's text for tests, in English, Malay and Chinese, built by
 * the same function production uses (lib/knowledge-build.ts) from the same
 * sources: messages/*.json, the machine catalogue, the built-in guides and news,
 * and the built-in business details. No network, no Next runtime.
 *
 * Read-only for everyone but the search owner: scripts/check-ai-search.ts,
 * scripts/check-ai-answer.ts, scripts/check-machine-recommend.ts and
 * `npm run eval:ai -- --fixture` all import it.
 *
 * What the CMS adds in production (edited guides, published machines) is not
 * here; the built-in content is what the site ships with.
 */
import en from '../../messages/en.json';
import ms from '../../messages/ms.json';
import zh from '../../messages/zh.json';
import { MACHINES } from '../../lib/catalog';
import { localizeMachine, localizedCategoryLabel } from '../../lib/catalog-i18n';
import { GUIDES, localizeGuide } from '../../lib/guides';
import { getNewsByDate } from '../../lib/news';
import { localizeNewsPost, localizedNewsCategory } from '../../lib/news-i18n';
import { BUILT_IN_BUSINESS, SALES_CONTACTS, formatOpeningHours, oneLineAddress } from '../../lib/content/business';
import { buildAllowedContacts, type AllowedContacts } from '../../lib/contact-patterns';
import { buildKnowledgeDocs, guideBlocksToText, type KnowledgeDoc, type KnowledgeGuide, type KnowledgeLocale, type KnowledgeMachine, type KnowledgeMessages } from '../../lib/knowledge-build';
import { toPassages, type Passage } from '../../lib/passages';
import { SERVICE_AREAS, SITE, localizedMeta } from '../../lib/seo';
import { VIDEO_META } from '../../lib/video-meta';
import { youtubeId } from '../../lib/youtube';
import { WHATSAPP_NUMBER } from '../../lib/utils';

export type FixtureLocale = KnowledgeLocale;
export const FIXTURE_LOCALES: FixtureLocale[] = ['en', 'ms', 'zh'];

const MESSAGES: Record<FixtureLocale, KnowledgeMessages> = { en, ms, zh };

/** The raw messages/<locale>.json, for tests that compare an answer with the site's own wording. */
export function fixtureMessages(locale: FixtureLocale): KnowledgeMessages {
  return MESSAGES[locale];
}

/** The business details the site ships with (the CMS can override them in production). */
export const FIXTURE_BUSINESS = BUILT_IN_BUSINESS;
export const FIXTURE_WHATSAPP = `https://wa.me/${WHATSAPP_NUMBER}`;

/** The contact details the AI may quote, as the route builds them (plus the WhatsApp link). */
export const FIXTURE_CONTACTS: AllowedContacts = (() => {
  const b = BUILT_IN_BUSINESS;
  const base = buildAllowedContacts({
    email: b.email,
    phone: b.phone,
    phones: [b.salesHotline, ...SALES_CONTACTS.map((p) => p.phone)],
  });
  const withWhatsapp = { ...base, whatsapp: FIXTURE_WHATSAPP };
  return withWhatsapp as AllowedContacts;
})();

/**
 * A guide that exists in English only, added to the Chinese set. A Chinese visitor
 * can be pointed at it but must be told it is English, never handed English text
 * as if it were an answer. `zhQuestion` is a code-switched question that finds it.
 */
export const FIXTURE_ENGLISH_ONLY_GUIDE = {
  id: 'guide:hologram-security-labels',
  slug: 'hologram-security-labels',
  zhQuestion: '什么是 hologram 防伪标签？',
};

const ENGLISH_ONLY_GUIDE: KnowledgeGuide = {
  slug: FIXTURE_ENGLISH_ONLY_GUIDE.slug,
  title: 'What are hologram security labels?',
  summary: 'Hologram security labels carry a tamper-evident hologram that shows when a pack has been opened or copied.',
  body: [
    'Hologram labels are used on food, supplements and cosmetics to show that a pack is genuine.',
    'A hologram label is applied flat on the top of a box or lid, so a top labelling machine with a corner press device suits it best.',
    'Bring a sample pack and our engineers will test the hologram label on the machine.',
  ].join('\n'),
};

export function fixtureMachines(locale: FixtureLocale): KnowledgeMachine[] {
  return MACHINES.map((raw) => {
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
  });
}

const docCache = new Map<FixtureLocale, KnowledgeDoc[]>();
const passageCache = new Map<FixtureLocale, Passage[]>();

/** The documents of the site in one language (the same array every call). */
export function fixtureDocs(locale: FixtureLocale): KnowledgeDoc[] {
  const cached = docCache.get(locale);
  if (cached) return cached;
  const b = BUILT_IN_BUSINESS;
  const docs = buildKnowledgeDocs({
    locale,
    site: SITE,
    messages: MESSAGES[locale],
    business: b,
    pageTitle: (key) => localizedMeta(key, locale).title,
    contacts: {
      address: oneLineAddress(b),
      phone: `${b.phone}${b.salesHotline ? `; sales hotline ${b.salesHotline}` : ''}`,
      email: b.email,
      whatsapp: FIXTURE_WHATSAPP,
      sales: SALES_CONTACTS.map((p) => `${p.name} ${p.phone}`).join('; '),
      hours: formatOpeningHours(b, locale).join('; '),
      areas: SERVICE_AREAS.join(', '),
      social: b.social.map((s) => `${s.platform} ${s.url}`).join('; '),
    },
    machines: fixtureMachines(locale),
    guides: [
      ...GUIDES.map((raw) => {
        const g = localizeGuide(raw, locale);
        return { slug: g.slug, title: g.title, summary: g.summary, image: g.image, body: guideBlocksToText(g.body) };
      }),
      ...(locale === 'zh' ? [ENGLISH_ONLY_GUIDE] : []),
    ],
    news: getNewsByDate().map((raw) => {
      const n = localizeNewsPost(raw, locale);
      return { slug: n.slug, title: n.title, categoryLabel: localizedNewsCategory(n.category, locale), date: n.date, summary: n.summary, image: n.image, body: n.body.join('\n') };
    }),
  });
  docCache.set(locale, docs);
  return docs;
}

/** The passages of the site in one language (the same array every call, so the search index is reused). */
export function fixturePassages(locale: FixtureLocale): Passage[] {
  const cached = passageCache.get(locale);
  if (cached) return cached;
  const passages = toPassages(fixtureDocs(locale));
  passageCache.set(locale, passages);
  return passages;
}

/** All three languages at once. */
export function fixturePassagesByLocale(): Record<FixtureLocale, Passage[]> {
  return { en: fixturePassages('en'), ms: fixturePassages('ms'), zh: fixturePassages('zh') };
}

/** The text the AI may quote, as getSiteText builds it: English plus the visitor's language. */
export function fixtureSiteText(locale: FixtureLocale): string {
  const docs = locale === 'en' ? fixtureDocs('en') : [...fixtureDocs('en'), ...fixtureDocs(locale)];
  return docs.map((d) => d.text).join('\n');
}
