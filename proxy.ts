import createMiddleware from 'next-intl/middleware';
import { routing } from './lib/navigation-base';

export default createMiddleware(routing);

export const config = {
  // Exclude `media` (photos from the content admin, app/media/[...path],
  // outside the [locale] tree) so next-intl doesn't redirect it to /en/media.
  matcher: ['/((?!api|_next|_vercel|media/|.*\\..*).*)'],
};
