import { setRequestLocale, getTranslations } from 'next-intl/server';
import { ContactRouting } from '@/components/forms/contact-routing';
import { Reveal } from '@/components/motion/reveal';
import { KineticReveal } from '@/components/motion/kinetic-reveal';
import { PageHud } from '@/components/layout/page-hud';
import { buildMetadata, localizedMeta, ogLocale } from '@/lib/seo';
import { whatsappLink } from '@/lib/utils';
import {
  formatOpeningHours,
  getBusinessDetails,
  oneLineAddress,
  telHref,
} from '@/lib/content/settings';

// Phones, email, address and opening hours come from the content admin's
// Business details (lib/content/settings.ts).
//   WhatsApp persons (listed on the live site footer):
//     Mr. Kan  012-667 5762 · Mr. Khor 016-201 0251 · Mr. Chan 010-392 5767

const PEOPLE = [
  { name: 'Mr. Kan', phone: '012-667 5762', wa: '60126675762' },
  { name: 'Mr. Khor', phone: '016-201 0251', wa: '60162010251' },
  { name: 'Mr. Chan', phone: '010-392 5767', wa: '60103925767' },
] as const;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const meta = localizedMeta('contact', locale);
  return buildMetadata({
    title: meta.title,
    description: meta.description,
    path: `/${locale}/contact`,
    locale: ogLocale(locale),
  });
}

export default async function ContactPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('pages.contact');
  const business = await getBusinessDetails();

  // The LocalBusiness entity (address, hours, map) is emitted site-wide by
  // organizationSchema() in the locale layout — no per-page copy here.
  return (
    <>
      <PageHud sector="CONTACT" />

      <section className="mx-auto max-w-[1600px] px-6 lg:px-12 pt-40 pb-32 grid grid-cols-12 gap-x-0 gap-y-12 md:gap-x-12">
        <div className="col-span-12 md:col-span-5 min-w-0">
          <Reveal variant="up" immediate>
            <div className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-6">
              — {t('eyebrow')}
            </div>
            <KineticReveal
              as="h1"
              immediate
              className="font-display text-[clamp(2.5rem,6vw,5rem)] tracking-[-0.02em] leading-[0.95]"
            >
              {t('h1')}
            </KineticReveal>
            <p className="mt-8 prose-editorial text-[color:var(--color-steel-soft)]">
              {t('subtitle')}
            </p>
          </Reveal>

          <div className="mt-12 space-y-8 font-mono text-sm">
            {business.salesHotline && (
              <Contact
                label={t('labels.sales')}
                value={business.salesHotline}
                href={telHref(business.salesHotline)}
              />
            )}
            <Contact
              label={t('labels.office')}
              value={business.phone}
              href={telHref(business.phone)}
            />
            <Contact
              label={t('labels.email')}
              value={business.email}
              href={`mailto:${business.email}`}
            />
            <Contact
              label={t('labels.whatsappLabel')}
              value={t('labels.whatsappValue')}
              href={whatsappLink('Hi Auraplex.')}
            />
          </div>

          <div className="mt-12 font-mono text-xs uppercase tracking-widest text-[color:var(--color-steel)] space-y-1">
            {formatOpeningHours(business, locale).map((line) => (
              <div key={line}>{line}</div>
            ))}
          </div>

          <div className="mt-8 font-mono text-xs text-[color:var(--color-steel-soft)] leading-relaxed max-w-sm">
            Auraplex SDN BHD
            <br />
            {oneLineAddress(business)}
          </div>

          <div className="mt-12 pt-8 border-t border-[color:var(--color-neutral-700)] font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-steel)] leading-relaxed">
            <span className="text-[color:var(--color-signal)]">
              {t('response.lead')}
            </span>{' '}
            {t('response.body')}
          </div>
        </div>

        <div className="col-span-12 md:col-span-6 md:col-start-7 min-w-0">
          {/* ?dept= is read client-side inside ContactRouting — see there for
              why this page must not await searchParams. */}
          <ContactRouting locale={locale} />
        </div>
      </section>

      {/* ────── TALK TO A PERSON ──────
              The three named WhatsApp contacts listed on the live
              autolabellermalaysia.com footer — Mr. Kan, Mr. Khor,
              Mr. Chan — as liquid-glass cards with direct wa.me links. */}
      <section className="mx-auto max-w-[1600px] px-6 lg:px-12 pb-32">
        <Reveal variant="up">
          <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-4 flex items-center gap-3">
            <span className="h-px w-12 bg-[color:var(--color-signal)]" />
            {t('people.eyebrow')}
          </div>
          <h2 className="font-display text-[clamp(1.75rem,4vw,3.5rem)] tracking-[-0.02em] leading-[1.05] max-w-3xl">
            {t('people.h2')}
          </h2>
          <p className="mt-6 prose-editorial text-[color:var(--color-steel-soft)] max-w-2xl">
            {t('people.body')}
          </p>
        </Reveal>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          {PEOPLE.map((p, i) => (
            <Reveal key={p.name} variant="up" delay={i * 80}>
              <a
                href={`https://wa.me/${p.wa}`}
                target="_blank"
                rel="noreferrer"
                className="glass block p-8 group"
              >
                <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-6">
                  {t('people.direct')}
                </div>
                <div className="font-display text-3xl tracking-[-0.01em] mb-2 group-hover:text-[color:var(--color-signal)] transition-colors">
                  {p.name}
                </div>
                <div className="font-mono text-sm text-[color:var(--color-steel-soft)]">
                  {p.phone}
                </div>
                <div className="mt-6 font-mono text-xs uppercase tracking-[0.2em] text-[color:var(--color-steel)] group-hover:text-[color:var(--color-paper)] transition-colors inline-flex items-center gap-2">
                  WhatsApp
                  <span className="transition-transform group-hover:translate-x-1">
                    →
                  </span>
                </div>
              </a>
            </Reveal>
          ))}
        </div>
      </section>
    </>
  );
}

function Contact({
  label,
  value,
  href,
}: {
  label: string;
  value: string;
  href: string;
}) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-widest text-[color:var(--color-steel)] mb-1">
        {label}
      </div>
      <a
        href={href}
        className="inline-block py-3 -my-3 text-[color:var(--color-paper)] hover:text-[color:var(--color-signal)] transition"
      >
        {value}
      </a>
    </div>
  );
}
