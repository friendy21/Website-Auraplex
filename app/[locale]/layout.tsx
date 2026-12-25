import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, setRequestLocale, getTranslations } from 'next-intl/server';
import { clientMessages } from '@/lib/client-messages';
import { notFound } from 'next/navigation';
// Variable fonts are self-hosted from app/fonts/* so `next build` never needs
// fonts.googleapis.com — the Nomad host that builds the image can reach the
// npm registry but not Google. Files are OFL from the fontsource variable
// mirrors (jsdelivr CDN, upstream Google Fonts).
// https://nextjs.org/docs/app/api-reference/components/font#local-fonts
import localFont from 'next/font/local';
import { locales, type Locale } from '@/lib/i18n';
import { buildMetadata, localizedMeta, organizationSchema, websiteSchema } from '@/lib/seo';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { getBusinessDetails } from '@/lib/content/settings';
import { WhatsAppButton } from '@/components/layout/whatsapp-button';
import { AuraplexFaqChat } from '@/components/forms/auraplex-faq-chat';
// CustomCursor is wired as a VISUAL OVERLAY only — native cursor stays
// visible underneath. To switch to full-replacement mode, uncomment the
// `body { cursor: none }` rule in styles/globals.css.
import { CustomCursor } from '@/components/motion/custom-cursor';
import { TransitionWipe } from '@/components/layout/transition-wipe';
import { LeanProvider } from '@/components/providers/lean-provider';
import { SmoothScroll } from '@/components/providers/smooth-scroll';
import { AtmosphereProvider } from '@/components/providers/atmosphere-provider';
import { ScrollProgress } from '@/components/layout/scroll-progress';
import { StickyCta } from '@/components/layout/sticky-cta';
import '@/styles/globals.css';

// Placeholder font stack until licensed PP Editorial New + Berkeley Mono are provided.
// Fraunces (variable serif) approximates the editorial display feel; JetBrains Mono
// approximates Berkeley Mono. Inter is the spec body face. Each .woff2 is the
// wght-axis-only variable cut from fontsource — no italic / optical-size axes,
// which keeps each file in the 36–48KB range.
// FONT DIET (perf): the display face is the LCP-critical resource, so it is the
// only one we preload.
//   · Fraunces previously requested the SOFT/WONK/opsz axes. Those axes were
//     never varied anywhere in the codebase, but each one enlarges the variable
//     font binary. The `wght` axis is kept implicitly — the REGISTER weight
//     bloom (200→700) depends on it — so nothing visual is lost.
//   · Inter + JetBrains Mono are NOT preloaded: they are body/label faces that
//     can swap in one RTT later against their fallback metrics, which is
//     imperceptible at 10–16px. This removes ~125KB from the critical path.
// `adjustFontFallback` on next/font/local takes a named system font (not a
// boolean) — it pins the metric-override @font-face to that system face so
// CLS stays at 0 across the swap. 'Times New Roman' for serif, 'Arial' for
// sans; the mono face is not layout-critical so it uses false.
const fraunces = localFont({
  src: '../fonts/fraunces-latin-wght-normal.woff2',
  variable: '--font-fraunces',
  display: 'swap',
  preload: true,
  weight: '100 900',
  style: 'normal',
  fallback: ['Georgia', 'serif'],
  adjustFontFallback: 'Times New Roman',
});
// Inter MUST stay preloaded: it is the body face for the whole document, so a
// late swap reflows every text block at once. Measured: dropping its preload
// produced a single 0.1505 layout shift on <main> (CLS 0 -> 0.15). The display
// and body faces are the two that gate layout; the mono face is not.
const inter = localFont({
  src: '../fonts/inter-latin-wght-normal.woff2',
  variable: '--font-inter',
  display: 'swap',
  preload: true,
  weight: '100 900',
  style: 'normal',
  fallback: ['Arial', 'sans-serif'],
  adjustFontFallback: 'Arial',
});
const jetbrainsMono = localFont({
  src: '../fonts/jetbrains-mono-latin-wght-normal.woff2',
  variable: '--font-jetbrains-mono',
  display: 'swap',
  preload: false,
  weight: '100 800',
  style: 'normal',
  fallback: ['Courier New', 'monospace'],
  adjustFontFallback: false,
});

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  themeColor: '#181b20',
  width: 'device-width',
  initialScale: 1,
};

function asLocale(locale: string): Locale {
  return (locales as readonly string[]).includes(locale)
    ? (locale as Locale)
    : 'en';
}

export async function generateMetadata({
  params,
}: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale = asLocale(raw);
  const { title, description } = localizedMeta('home', locale);
  return buildMetadata({
    title,
    description,
    locale: locale === 'en' ? 'en_MY' : locale === 'ms' ? 'ms_MY' : 'zh_MY',
    path: `/${locale}`,
  });
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  if (!(locales as readonly string[]).includes(raw)) notFound();
  const locale = raw as Locale;
  setRequestLocale(locale);
  const messages = await getMessages();
  const tc = await getTranslations('common');
  const business = await getBusinessDetails();
  const hotline = business.salesHotline ?? business.phone;

  return (
    <html
      // Simplified Chinese is the script the zh pages use; hreflang stays zh-MY.
      lang={locale === 'zh' ? 'zh-Hans' : locale}
      suppressHydrationWarning
      className={`${fraunces.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema(business)) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema(locale)) }}
        />
      </head>
      <body>
        <NextIntlClientProvider locale={locale} messages={clientMessages(messages)}>
          {/* v2 perf: the PageLoader "overture" was removed. It server-rendered
              an opaque `fixed inset-0 z-[100]` panel OVER the hero H1 that could
              only be dismissed by a useEffect — i.e. after the whole bundle had
              downloaded, parsed and hydrated, plus a 1.9s timer. That single
              interaction was the mechanical cause of the FCP 1.2s → LCP 5.3s gap.
              The brand entrance now lives in the hero's own CSS arrival (which
              paints from server HTML) and in the POWER-ON route transition. */}
                    <ScrollProgress />
          <SmoothScroll />
          <LeanProvider>
            <AtmosphereProvider>
              <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:bg-[color:var(--color-signal)] focus:text-[color:var(--color-ink)] focus:p-3">
                {tc('skipToContent')}
              </a>
              {/* cacheComponents: request-scoped client components (locale hooks,
                  translations) must be wrapped in Suspense so the static shell
                  can stream before they resolve.
                  https://nextjs.org/docs/app/getting-started/cache-components */}
              <Suspense fallback={null}>
                <Header hotline={hotline} />
              </Suspense>
              {/* Site search indexes what is inside <main> only. */}
              <main id="main" tabIndex={-1} className="outline-none" data-pagefind-body>{children}</main>
              <Suspense fallback={null}>
                <Footer locale={locale} />
              </Suspense>
              {/* The floating contact buttons sit in their own landmark, so every
                  piece of page content is inside one (WCAG "region" rule). The
                  aside has no box of its own: its children are position: fixed. */}
              <aside aria-label={tc('quickContact')}>
                <Suspense fallback={null}>
                  <WhatsAppButton />
                </Suspense>
                <Suspense fallback={null}>
                  <StickyCta hotline={hotline} />
                </Suspense>
              </aside>
              <Suspense fallback={null}>
                <AuraplexFaqChat />
              </Suspense>
              <CustomCursor />
              <TransitionWipe />
            </AtmosphereProvider>
          </LeanProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
