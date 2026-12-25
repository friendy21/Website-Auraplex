import { NextResponse, type NextRequest } from 'next/server';
import { hasLocale } from 'next-intl';
import createMiddleware from 'next-intl/middleware';
import { routing } from './lib/navigation-base';

const intl = createMiddleware(routing);

// A first segment that is a language code: fr, zh-CN, zh-Hans, pt-BR.
const LANGUAGE_CODE = /^\/([a-z]{2})(?:-[a-z]{4})?(?:-(?:[a-z]{2}|\d{3}))?(?=\/|$)/i;

export default function proxy(request: NextRequest) {
  // next-intl only knows en, ms and zh, so it treated the code as a page name
  // and sent /zh-CN/about to /en/zh-CN/about, a 404. Swap the code for the
  // closest language the site has instead: zh-CN becomes zh, fr becomes en.
  const { pathname } = request.nextUrl;
  const code = LANGUAGE_CODE.exec(pathname);
  if (code && !hasLocale(routing.locales, code[0].slice(1).toLowerCase())) {
    const language = code[1].toLowerCase();
    const locale = hasLocale(routing.locales, language) ? language : routing.defaultLocale;
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}${pathname.slice(code[0].length)}`;
    return NextResponse.redirect(url); // 307, like next-intl's own redirects
  }
  return intl(request);
}

export const config = {
  // Exclude `media` (photos from the content admin, app/media/[...path],
  // outside the [locale] tree) so next-intl doesn't redirect it to /en/media.
  matcher: ['/((?!api|_next|_vercel|media/|.*\\..*).*)'],
};
