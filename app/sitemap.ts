import type { MetadataRoute } from 'next';
import { locales } from '@/lib/i18n';
import { getMachines } from '@/lib/content/machines';
import { getNewsByDate } from '@/lib/content/news';
import { getGuides } from '@/lib/content/guides';
import { LANDING_PAGES, landingPath } from '@/lib/landing-pages';
import { SITE } from '@/lib/seo';
import { ABOUT_BUILD_VIDEO_URL, VIDEO_META, type VideoMeta } from '@/lib/video-meta';
import { youtubeId, youtubeThumbnail } from '@/lib/youtube';

// Sitemap is built from the content admin (or the built-in content) and known
// static routes; it refreshes with the same cache tags as the pages. /case-studies
// is left out: it is noindex until real field reports exist.

/**
 * Date the site's content last changed. A real, stable date — `new Date()`
 * stamped every URL with the request time, so lastmod changed on every crawl
 * and Google learned to ignore it. Bump this when the static pages change;
 * machines, news and guides edited in the admin use their own updatedAt.
 */
const CONTENT_UPDATED = new Date('2026-12-25');

// hreflang keys must match the region-qualified codes used in page metadata
// (lib/seo.ts) — bare 'en'/'ms'/'zh' vs 'en-MY' mismatches make Google treat
// them as separate alternate sets. x-default points at the English version.
const HREFLANG: Record<string, string> = {
  en: 'en-MY',
  ms: 'ms-MY',
  zh: 'zh-MY',
};

function alternates(route: string) {
  return {
    languages: {
      ...Object.fromEntries(locales.map((l) => [HREFLANG[l] ?? l, `${SITE}/${l}${route}`])),
      'x-default': `${SITE}/en${route}`,
    },
  };
}

/** Video sitemap entries for YouTube URLs that have metadata. */
function videoEntries(
  urls: string[],
  meta: Record<string, VideoMeta> = {},
): MetadataRoute.Sitemap[number]['videos'] {
  const ids = [...new Set(urls.map((u) => youtubeId(u)).filter((id): id is string => !!id))];
  return ids
    .filter((id) => meta[id] ?? VIDEO_META[id])
    .map((id) => {
      const v = meta[id] ?? VIDEO_META[id];
      return {
        title: v.title,
        description: v.description,
        thumbnail_loc: youtubeThumbnail(id),
        player_loc: `https://www.youtube.com/embed/${id}`,
        publication_date: v.uploadDate,
      };
    });
}

/** The later of the static content date and an admin edit time. */
function lastMod(updatedAt?: string): Date {
  const edited = updatedAt ? new Date(updatedAt) : null;
  return edited && edited > CONTENT_UPDATED ? edited : CONTENT_UPDATED;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes = [
    '',
    '/products',
    '/products/labelling-machines',
    '/services',
    '/machine-finder',
    '/news',
    '/guides',
    '/internship',
    '/2026',
    '/about',
    '/contact',
    '/privacy',
    '/terms',
  ];

  // Primary commercial pages get the top priority; legal/utility pages less.
  const PRIORITY: Record<string, number> = {
    '': 1,
    '/products/labelling-machines': 0.95,
    '/products': 0.9,
    '/services': 0.8,
    '/contact': 0.8,
    '/about': 0.7,
    '/privacy': 0.2,
    '/terms': 0.2,
  };

  const [MACHINES, NEWS, GUIDES] = await Promise.all([getMachines(), getNewsByDate(), getGuides()]);
  const urls: MetadataRoute.Sitemap = [];

  for (const locale of locales) {
    for (const route of staticRoutes) {
      // Privacy and terms are English on every locale; the ms/zh copies
      // canonicalise to /en, so only the English page is listed.
      const englishOnly = route === '/privacy' || route === '/terms';
      if (englishOnly && locale !== 'en') continue;
      urls.push({
        url: `${SITE}/${locale}${route}`,
        lastModified: CONTENT_UPDATED,
        changeFrequency: 'monthly',
        priority: PRIORITY[route] ?? 0.6,
        ...(englishOnly ? {} : { alternates: alternates(route) }),
        ...(route === '/about' ? { videos: videoEntries([ABOUT_BUILD_VIDEO_URL]) } : {}),
      });
    }
    // One page per type of labelling machine, below the hub.
    for (const { slug } of LANDING_PAGES) {
      urls.push({
        url: `${SITE}/${locale}${landingPath(slug)}`,
        lastModified: CONTENT_UPDATED,
        changeFrequency: 'monthly',
        priority: 0.9,
        alternates: alternates(landingPath(slug)),
      });
    }
    for (const p of MACHINES) {
      const route = `/products/${p.slug}`;
      const videos = videoEntries(p.videos, p.videoMeta);
      urls.push({
        url: `${SITE}/${locale}${route}`,
        lastModified: lastMod(p.updatedAt),
        changeFrequency: 'monthly',
        priority: 0.8,
        alternates: alternates(route),
        images: p.gallery.map((src) => `${SITE}${src}`),
        ...(videos && videos.length > 0 ? { videos } : {}),
      });
    }
    for (const n of NEWS) {
      const photos = [n.image, ...(n.gallery ?? [])].filter((src): src is string => !!src);
      urls.push({
        url: `${SITE}/${locale}/news/${n.slug}`,
        lastModified: n.updatedAt ? new Date(n.updatedAt) : new Date(n.date),
        priority: 0.5,
        alternates: alternates(`/news/${n.slug}`),
        ...(photos.length > 0 ? { images: photos.map((src) => `${SITE}${src}`) } : {}),
      });
    }
    // Evergreen how-tos that support the labelling hub — ranked above news.
    for (const g of GUIDES) {
      urls.push({
        url: `${SITE}/${locale}/guides/${g.slug}`,
        lastModified: g.updatedAt ? new Date(g.updatedAt) : new Date(g.date),
        changeFrequency: 'yearly',
        priority: 0.7,
        alternates: alternates(`/guides/${g.slug}`),
        images: [g.image, ...(g.gallery ?? [])].map((src) => `${SITE}${src}`),
      });
    }
  }

  return urls;
}
