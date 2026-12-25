import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  return {
    // The API has nothing to index, apart from the share images it draws.
    rules: [{ userAgent: '*', allow: ['/', '/api/og'], disallow: '/api/' }],
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  };
}
