/**
 * Labelling guides, from the content admin once it is live (see isContentLive),
 * else the built-in set (lib/guides.ts). Cached like lib/content/machines.ts,
 * tagged 'cms' + 'settings' + 'guides'.
 */
import { cacheLife, cacheTag } from 'next/cache';
import { GUIDES as BUILT_IN, type Guide, type GuideLocale, type GuideText } from '@/lib/guides';
import {
  LOCALES,
  cmsList,
  cmsUrl,
  logFallback,
  mediaAlt,
  mediaOwnAlt,
  mediaPath,
  own,
  photoAlts,
  pick,
  type CmsMedia,
  type Localized,
} from './cms';
import { normalizeRichText } from './rich-text';
import { isContentLive } from './settings';

type CmsGuide = {
  slug: string;
  legacyNid?: number | null;
  sortOrder?: number | null;
  date: string;
  title: Localized<string>;
  metaTitle: Localized<string>;
  metaDescription: Localized<string>;
  summary: Localized<string>;
  imageAlt?: Localized<string>;
  body?: Localized<unknown>;
  cover?: CmsMedia | number | null;
  gallery?: (CmsMedia | number)[] | null;
  machines?: ({ slug?: string } | number)[] | null;
  updatedAt?: string;
};

function fromCms(d: CmsGuide): Guide {
  const text = {} as Record<GuideLocale, GuideText>;
  for (const loc of LOCALES) {
    // Empty Malay/Chinese fields show English, like the admin's own fallback.
    const title = pick(d.title, loc) ?? d.slug;
    text[loc] = {
      title,
      metaTitle: pick(d.metaTitle, loc) ?? title,
      metaDescription: pick(d.metaDescription, loc) ?? '',
      summary: pick(d.summary, loc) ?? '',
      // The guide's own override in this language, then the photo's own alt
      // in this language, before either falls back to English.
      imageAlt:
        own(d.imageAlt, loc) ?? mediaOwnAlt(d.cover, loc) ?? pick(d.imageAlt, loc) ?? mediaAlt(d.cover, loc) ?? title,
      body: [],
      rich: normalizeRichText(d.body?.[loc], loc) ?? normalizeRichText(d.body?.en, loc),
    };
  }
  return {
    slug: d.slug,
    legacyNid: d.legacyNid ?? 0,
    date: d.date.slice(0, 10),
    image: mediaPath(d.cover) ?? '/brand/auraplex-logo.png',
    gallery: (d.gallery ?? []).map(mediaPath).filter((p): p is string => Boolean(p)),
    machines: (d.machines ?? [])
      .map((m) => (typeof m === 'object' ? m.slug : undefined))
      .filter((s): s is string => Boolean(s)),
    text,
    updatedAt: d.updatedAt,
    photoAlt: photoAlts([d.cover, ...(d.gallery ?? [])]),
  };
}

// Last successful answer from the admin, kept for this server process: an
// outage then serves the latest published content, not the built-in copy.
let lastGood: Guide[] | null = null;

async function loadGuides(): Promise<Guide[]> {
  'use cache';
  cacheTag('cms', 'settings', 'guides');
  if (!cmsUrl()) {
    cacheLife('hours');
    return BUILT_IN;
  }
  try {
    const live = await isContentLive();
    if (live === null) throw new Error('the go-live switch could not be read');
    if (!live) {
      cacheLife('hours');
      return BUILT_IN;
    }
    const docs = await cmsList<CmsGuide>('guides', {
      locale: 'all',
      depth: '1',
      limit: '500',
      sort: 'sortOrder',
    });
    cacheLife('hours');
    // Editors set the order with sortOrder; ties fall back to the date.
    const ordered = [...docs].sort(
      (a, b) => (a.sortOrder ?? 100) - (b.sortOrder ?? 100) || a.date.localeCompare(b.date),
    );
    lastGood = ordered.map(fromCms);
    return lastGood;
  } catch (err) {
    logFallback('guides', err);
    cacheLife('minutes');
    return lastGood ?? BUILT_IN;
  }
}

export async function getGuides(): Promise<Guide[]> {
  return loadGuides();
}

export async function getGuide(slug: string): Promise<Guide | undefined> {
  return (await loadGuides()).find((g) => g.slug === slug);
}
