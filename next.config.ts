import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./lib/i18n.ts');

const config: NextConfig = {
  reactStrictMode: true,
  // Emits .next/standalone with a self-contained server.js + a minimal
  // node_modules subset, so the site runs as a plain Node container under
  // Nomad instead of on Vercel's build output.
  output: 'standalone',
  // Next 16.2.7: cacheComponents promoted out of experimental.
  // https://nextjs.org/docs/app/api-reference/config/next-config-js/cacheComponents
  cacheComponents: true,
  images: {
    formats: ['image/avif', 'image/webp'],
    // Resized photos were re-made every 4 hours (the default). Keep them a
    // week, the same as the source photos in headers() below.
    minimumCacheTTL: 604800,
    // Photos uploaded in the content admin are served from this site at
    // /media/<file> (app/media/[...path]/route.ts), so they need no entry here.
    remotePatterns: [
      // YouTube video thumbnails for the product-gallery video slide. We only
      // use hqdefault.jpg (always-present 4:3), fetched via i.ytimg.com (the
      // canonical CDN host — youtube.com/vi/... issues a 301 to this).
      { protocol: 'https', hostname: 'i.ytimg.com', pathname: '/vi/**' },
    ],
  },
  // One canonical host: the bare domain served a full duplicate of the site.
  // A 308 consolidates ranking signals on www (the canonical in lib/seo.ts).
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'auraplex.info' }],
        destination: 'https://www.auraplex.info/:path*',
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          // http://www.auraplex.info/... was served as a 200 duplicate. The
          // HTTP→HTTPS redirect itself belongs at Cloudflare ("Always Use
          // HTTPS") — doing it here would loop if the edge talks to the origin
          // over http. HSTS makes browsers that have seen the https site go
          // straight to https afterwards. No includeSubDomains/preload, so no
          // other auraplex.info subdomain is affected.
          { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
        ],
      },
      // Photography and logos: a week fresh, then served stale while
      // revalidating — lets Cloudflare and browsers keep them instead of
      // re-fetching from the origin every 4 hours.
      {
        source: '/:dir(brand|clients|exhibitions|products|guides)/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' },
        ],
      },
      // Video poster images, named by YouTube id: a given file never changes.
      {
        source: '/yt/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/fonts/(.*)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ];
  },
};

export default withNextIntl(config);
