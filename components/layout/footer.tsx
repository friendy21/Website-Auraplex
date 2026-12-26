import Image from 'next/image';
import { Link } from '@/lib/navigation';
import { getTranslations } from 'next-intl/server';
import { getMachines } from '@/lib/content/machines';
import { companyAddressLine, getBusinessDetails, telHref } from '@/lib/content/settings';
import { localizeMachine } from '@/lib/catalog-i18n';
import { cacheLife } from 'next/cache';
import type { CSSProperties, ReactNode } from 'react';

// Keyword-named internal links to the highest-demand machines — gives every
// page a crawlable path (and descriptive anchor text) to the money pages.
const POPULAR_SLUGS = [
  'standard-top-labelling-machine',
  'semi-auto-round-bottle-labelling-machine',
  'vertical-wrap-around-labelling-machine',
  'two-side-labelling-machine',
  'front-back-labelling-machine',
  'print-apply-top-labelling-machine',
  'bottom-labelling-machine',
  'continuous-band-sealing-machine',
] as const;

/** Year for the © line, in Malaysian time. Cached because a prerendered page can't read the clock directly. */
async function copyrightYear(): Promise<string> {
  'use cache';
  cacheLife('hours');
  return new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date());
}

/**
 * Global footer — animated reveals + cerulean underline on every link.
 *
 * Columns reveal on a scroll-driven cascade (see styles/motion/footer.css);
 * the footer is below the fold on every page, so the scroll clock — not a
 * wall clock — is the correct transport. Every link has a left-anchored
 * underline that scaleX-draws on hover. Bottom band has a pulsing signal dot
 * next to the "Made in Malaysia" mark.
 *
 * Server Component: this renders on every route, and nothing here needs
 * state, effects or handlers. Phones, email and social links come from the
 * content admin's Business details (lib/content/settings.ts).
 */
export async function Footer({ locale }: { locale: string }) {
  const t = await getTranslations({ locale });
  const [machines, business, year] = await Promise.all([getMachines(), getBusinessDetails(), copyrightYear()]);
  const popular = POPULAR_SLUGS.flatMap((slug) => {
    const m = machines.find((x) => x.slug === slug);
    return m ? [localizeMachine(m, locale)] : [];
  });
  const phones = [business.salesHotline, business.phone].filter((p) => p !== undefined);
  const contactLink =
    'inline-flex min-h-6 items-center pointer-coarse:min-h-11 text-[color:var(--color-steel-soft)] hover:text-[color:var(--color-paper)] transition-colors duration-300';

  return (
    // pb-24 keeps the last line clear of the floating buttons: above WhatsApp (and,
    // on phones, the AI button beside it). The quote pill hides over the footer.
    <footer className="relative mt-32 pb-24 overflow-hidden">
      {/* Signal gradient hairline at top */}
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[color:var(--color-signal)]/50 to-transparent" />

      {/* The Motion stagger orchestrator that used to wrap this grid is gone:
          each column now carries its own scroll-driven reveal, offset by
          --footer-col-i. */}
      <div className="mx-auto max-w-[1600px] px-6 py-16 lg:px-12 grid grid-cols-2 md:grid-cols-4 gap-12">
        {/* Brand block */}
        <FooterCol index={0} className="col-span-2">
          <Link
            href="/"
            className="footer-brand group inline-flex min-h-11 items-center gap-3"
            aria-label={t('common.homeAria')}
          >
            <div className="footer-logo-mark relative h-10 w-9 shrink-0">
              <Image
                src="/brand/auraplex-logo.png"
                alt=""
                fill
                sizes="40px"
                className="object-contain object-left"
              />
            </div>
            <span className="font-mono uppercase tracking-[0.2em] relative">
              Auraplex
              <span className="absolute -bottom-0.5 left-0 right-0 h-px bg-[color:var(--color-signal)] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-500 ease-[cubic-bezier(0.65,0,0.35,1)]" />
            </span>
          </Link>
          <p className="mt-6 max-w-md text-[color:var(--color-steel-soft)] prose-editorial">
            {t('meta.tagline')}
          </p>
          <div className="mt-8 font-mono text-xs uppercase tracking-wider text-[color:var(--color-steel)] space-y-1">
            <div>{companyAddressLine(business)}</div>
            <div>
              <a href={`mailto:${business.email}`} className={contactLink}>
                {business.email}
              </a>
            </div>
            <div className="flex flex-wrap gap-x-6">
              {phones.map((phone) => (
                <a key={phone} href={telHref(phone)} className={contactLink}>
                  {phone}
                </a>
              ))}
            </div>
          </div>

          {/* Social row — mono text links matching the design system */}
          <div className="mt-8">
            <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-3">
              {t('footer.follow')}
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-2 pointer-coarse:gap-y-0">
              {business.social.map((s) => (
                <a
                  key={s.platform}
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="group inline-flex min-h-6 items-center pointer-coarse:min-h-11 font-mono text-xs uppercase tracking-[0.15em] text-[color:var(--color-steel-soft)] hover:text-[color:var(--color-paper)] transition-colors duration-300"
                >
                  <span className="relative">
                    {s.platform}
                    <span className="absolute -bottom-0.5 left-0 right-0 h-px bg-[color:var(--color-signal)] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-500 ease-[cubic-bezier(0.65,0,0.35,1)]" />
                  </span>
                </a>
              ))}
            </div>
          </div>
        </FooterCol>

        <FooterCol index={1}>
          <h2 className="font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-5">
            {t('nav.products')}
          </h2>
          <ul className="space-y-3 pointer-coarse:space-y-0 text-sm">
            <li>
              <FooterLink href="/products/labelling-machines">
                {t('home.categories.labelling')}
              </FooterLink>
            </li>
            <li>
              <FooterLink href="/products?category=packaging">
                {t('home.categories.packaging')}
              </FooterLink>
            </li>
            <li>
              <FooterLink href="/products?category=automation">
                {t('home.categories.automation')}
              </FooterLink>
            </li>
            <li>
              <FooterLink href="/products">{t('footer.allMachines')} →</FooterLink>
            </li>
          </ul>
        </FooterCol>

        <FooterCol index={2}>
          <h2 className="font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-5">
            {t('nav.company')}
          </h2>
          <ul className="space-y-3 pointer-coarse:space-y-0 text-sm">
            <li>
              <FooterLink href="/about">{t('nav.about')}</FooterLink>
            </li>
            <li>
              <FooterLink href="/services">{t('nav.services')}</FooterLink>
            </li>
            <li>
              <FooterLink href="/case-studies">{t('nav.caseStudies')}</FooterLink>
            </li>
            <li>
              <FooterLink href="/guides">{t('nav.guides')}</FooterLink>
            </li>
            <li>
              <FooterLink href="/news">{t('nav.news')}</FooterLink>
            </li>
            <li>
              <FooterLink href="/internship">{t('nav.internship')}</FooterLink>
            </li>
            <li>
              <FooterLink href="/2026">{t('nav.yearReview')}</FooterLink>
            </li>
            <li>
              <FooterLink href="/contact">{t('nav.contact')}</FooterLink>
            </li>
          </ul>
        </FooterCol>
      </div>

      {/* Plain-language summary of what we make and where we serve — the
          visible copy search engines weigh for "labelling machine <place>". */}
      <section className="mx-auto max-w-[1600px] px-6 lg:px-12 pb-10 text-xs text-[color:var(--color-steel)] space-y-3">
        <h2 className="font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-signal)]">
          {t('footer.seoTitle')}
        </h2>
        <p className="max-w-4xl leading-relaxed">{t('footer.seoBody')}</p>
        <p className="max-w-4xl leading-relaxed">{t('footer.seoAreas')}</p>
        {/* 24px rows with a mouse (WCAG 2.5.8), 44px on touch, like every other footer link. */}
        <nav aria-label={t('footer.popular')} className="flex flex-wrap items-center gap-x-4">
          <span className="text-[color:var(--color-steel-soft)]">{t('footer.popular')}:</span>
          {popular.map((m) => (
            <Link
              key={m.slug}
              href={`/products/${m.slug}`}
              className="inline-flex min-h-6 items-center pointer-coarse:min-h-11 hover:text-[color:var(--color-paper)] transition-colors"
            >
              {m.name}
            </Link>
          ))}
        </nav>
      </section>

      {/* Bottom rights band */}
      <div className="footer-band-in mx-auto max-w-[1600px] px-6 lg:px-12 flex justify-between flex-wrap gap-4 font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-steel)] pt-6 border-t border-[color:var(--color-neutral-800)]">
        <span className="flex items-center gap-6 flex-wrap">
          <span>{t('footer.copyright', { year })}</span>
          <span className="flex items-center gap-4">
            <Link
              href="/privacy"
              className="inline-flex min-h-6 items-center pointer-coarse:min-h-11 hover:text-[color:var(--color-paper)] transition"
            >
              {t('footer.privacy')}
            </Link>
            <Link
              href="/terms"
              className="inline-flex min-h-6 items-center pointer-coarse:min-h-11 hover:text-[color:var(--color-paper)] transition"
            >
              {t('footer.terms')}
            </Link>
          </span>
        </span>
        <span className="flex items-center gap-2.5">
          <span className="relative inline-flex h-1.5 w-1.5">
            <span className="absolute inset-0 rounded-full bg-[color:var(--color-signal)] ping-signal" />
            <span className="relative inline-block h-1.5 w-1.5 rounded-full bg-[color:var(--color-signal)]" />
          </span>
          {t('footer.made')}
        </span>
      </div>
    </footer>
  );
}

/**
 * One footer column. `index` is the cascade position: it feeds
 * --footer-col-i, which offsets the column's `animation-range` start inside
 * the entry phase. That offset IS the stagger — `animation-delay` is a time
 * value and is ignored on a scroll progress timeline.
 */
function FooterCol({
  children,
  className,
  index,
}: {
  children: ReactNode;
  className?: string;
  index: number;
}) {
  return (
    <div
      className={`footer-col-rule footer-col-in ${className ?? ''}`.trim()}
      style={{ '--footer-col-i': index } as CSSProperties}
    >
      {children}
    </div>
  );
}

function FooterLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group inline-flex min-h-6 items-center gap-2 pointer-coarse:min-h-11 text-[color:var(--color-steel-soft)] hover:text-[color:var(--color-paper)] transition-colors duration-300"
    >
      <span className="relative">
        {children}
        <span className="absolute -bottom-0.5 left-0 right-0 h-px bg-[color:var(--color-signal)] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-500 ease-[cubic-bezier(0.65,0,0.35,1)]" />
      </span>
    </Link>
  );
}
