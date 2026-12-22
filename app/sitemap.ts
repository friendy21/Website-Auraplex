import type { MetadataRoute } from 'next';
import { locales } from '@/lib/i18n';
import { MACHINES } from '@/lib/catalog';
import { NEWS } from '@/lib/news';
import { GUIDES } from '@/lib/guides';
import { SITE } from '@/lib/seo';
import { ABOUT_BUILD_VIDEO_URL, VIDEO_META } from '@/lib/video-meta';
import { youtubeId, youtubeThumbnail } from '@/lib/youtube';

// Sitemap is built from the local catalog and known static routes. Case study
// detail pages are intentionally omitted while issue 01 is in production — the
// /case-studies index covers the section.

/**
 * Date the site's content last changed. A real, stable date — `new Date()`
 * stamped every URL with the request time, so lastmod changed on every crawl
 * and Google learned to ignore it. Bump this when pages/products change.
 */
const CONTENT_UPDATED = new Date('2026-12-22');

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
function videoEntries(urls: string[]): MetadataRoute.Sitemap[number]['videos'] {
  const ids = [...new Set(urls.map((u) => youtubeId(u)).filter((id): id is string => !!id))];
  return ids
    .filter((id) => VIDEO_META[id])
    .map((id) => ({
      title: VIDEO_META[id].title,
      description: VIDEO_META[id].description,
      thumbnail_loc: youtubeThumbnail(id),
      player_loc: `https://www.youtube.com/embed/${id}`,
      publication_date: VIDEO_META[id].uploadDate,
    }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes = [
    '',
    '/products',
    '/products/labelling-machines',
    '/services',
    '/machine-finder',
    '/case-studies',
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

  const urls: MetadataRoute.Sitemap = [];

  for (const locale of locales) {
    for (const route of staticRoutes) {
      urls.push({
        url: `${SITE}/${locale}${route}`,
        lastModified: CONTENT_UPDATED,
        changeFrequency: 'monthly',
        priority: PRIORITY[route] ?? 0.6,
        alternates: alternates(route),
        ...(route === '/about' ? { videos: videoEntries([ABOUT_BUILD_VIDEO_URL]) } : {}),
      });
    }
    for (const p of MACHINES) {
      const route = `/products/${p.slug}`;
      const videos = videoEntries(p.videos);
      urls.push({
        url: `${SITE}/${locale}${route}`,
        lastModified: CONTENT_UPDATED,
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
        lastModified: new Date(n.date),
        priority: 0.5,
        alternates: alternates(`/news/${n.slug}`),
        ...(photos.length > 0 ? { images: photos.map((src) => `${SITE}${src}`) } : {}),
      });
    }
    // Evergreen how-tos that support the labelling hub — ranked above news.
    for (const g of GUIDES) {
      urls.push({
        url: `${SITE}/${locale}/guides/${g.slug}`,
        lastModified: new Date(g.date),
        changeFrequency: 'yearly',
        priority: 0.7,
        alternates: alternates(`/guides/${g.slug}`),
        images: [g.image, ...(g.gallery ?? [])].map((src) => `${SITE}${src}`),
      });
    }
  }

  return urls;
}
