/**
 * News posts, from the content admin once it is live (see isContentLive), else
 * the built-in list (lib/news.ts). Cached like lib/content/machines.ts, tagged
 * 'cms' + 'settings' + 'news'.
 */
import { cacheLife, cacheTag } from 'next/cache';
import { NEWS as BUILT_IN, type NewsPost } from '@/lib/news';
import {
  cmsList,
  cmsUrl,
  logFallback,
  mediaAlt,
  mediaPath,
  own,
  photoAlts,
  pick,
  type CmsMedia,
  type Localized,
} from './cms';
import { normalizeRichText, richTextToParagraphs } from './rich-text';
import { isContentLive } from './settings';

type CmsNews = {
  slug: string;
  date: string;
  category: NewsPost['category'];
  title: Localized<string>;
  summary: Localized<string>;
  body?: Localized<unknown>;
  cover?: CmsMedia | number | null;
  imageAlt?: Localized<string>;
  gallery?: (CmsMedia | number)[] | null;
  ctaHref?: string | null;
  ctaLabel?: Localized<string>;
  updatedAt?: string;
};

function fromCms(d: CmsNews): NewsPost {
  const rich = normalizeRichText(pick(d.body, 'en'), 'en');
  const translation = (loc: 'ms' | 'zh') => ({
    title: own(d.title, loc),
    summary: own(d.summary, loc),
    imageAlt: own(d.imageAlt, loc) ?? mediaAlt(d.cover, loc),
    ctaLabel: own(d.ctaLabel, loc),
    rich: normalizeRichText(own(d.body, loc), loc),
  });
  return {
    slug: d.slug,
    date: d.date.slice(0, 10),
    category: d.category,
    title: pick(d.title, 'en') ?? d.slug,
    summary: pick(d.summary, 'en') ?? '',
    image: mediaPath(d.cover) ?? undefined,
    imageAlt: own(d.imageAlt, 'en') ?? mediaAlt(d.cover, 'en'),
    gallery: (d.gallery ?? []).map(mediaPath).filter((p): p is string => Boolean(p)),
    ctaHref: d.ctaHref || undefined,
    ctaLabel: pick(d.ctaLabel, 'en'),
    body: richTextToParagraphs(rich),
    rich,
    i18n: { ms: translation('ms'), zh: translation('zh') },
    updatedAt: d.updatedAt,
    photoAlt: photoAlts([d.cover, ...(d.gallery ?? [])]),
  };
}

// Last successful answer from the admin, kept for this server process: an
// outage then serves the latest published content, not the built-in copy.
let lastGood: NewsPost[] | null = null;

async function loadNews(): Promise<NewsPost[]> {
  'use cache';
  cacheTag('cms', 'settings', 'news');
  const byDate = (list: NewsPost[]) => [...list].sort((a, b) => b.date.localeCompare(a.date));
  if (!cmsUrl()) {
    cacheLife('hours');
    return byDate(BUILT_IN);
  }
  try {
    const live = await isContentLive();
    if (live === null) throw new Error('the go-live switch could not be read');
    if (!live) {
      cacheLife('hours');
      return byDate(BUILT_IN);
    }
    const docs = await cmsList<CmsNews>('news', {
      locale: 'all',
      depth: '1',
      limit: '500',
      sort: '-date',
    });
    cacheLife('hours');
    lastGood = byDate(docs.map(fromCms));
    return lastGood;
  } catch (err) {
    logFallback('news', err);
    cacheLife('minutes');
    return lastGood ?? byDate(BUILT_IN);
  }
}

/** All posts, newest first, canonical English (localize with lib/news-i18n). */
export async function getNewsByDate(): Promise<NewsPost[]> {
  return loadNews();
}

export async function getNewsPost(slug: string): Promise<NewsPost | undefined> {
  return (await loadNews()).find((p) => p.slug === slug);
}
