import Image from 'next/image';
import { getBusinessDetails, napLine } from '@/lib/content/settings';
import { PlainLink as Link } from '@/lib/navigation';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { Button } from '@/components/primitives/button';
import { PageHud } from '@/components/layout/page-hud';
import {
  buildMetadata,
  breadcrumbSchema,
  crumbLabels,
  faqSchema,
  localizedMeta,
  ogLocale,
  SITE,
} from '@/lib/seo';
import type { Machine } from '@/lib/catalog';
import { getMachinesByCategory } from '@/lib/content/machines';
import { getGuides } from '@/lib/content/guides';
import { localizeMachines } from '@/lib/catalog-i18n';
import { GUIDE_UI, guideLocale, localizeGuide } from '@/lib/guides';
import { getLandingPages, landingPath, landingUi } from '@/lib/landing-pages';
import { whatsappLink } from '@/lib/utils';

/**
 * /[locale]/products/labelling-machines — the crawlable labelling category
 * hub. The labelling filter on /products is client-side state, so before this
 * page existed there was no URL that could rank for "labelling machine
 * Malaysia" except the all-machines catalogue. Everything here is server-
 * rendered: H1, intro copy, every labelling machine grouped by type, FAQ and
 * NAP. A static segment, so it takes precedence over products/[slug].
 */

type GroupKey = 'top' | 'wrap' | 'side' | 'printApply' | 'special';

// Explicit slug → group map. Any labelling machine added to the catalog later
// and not listed here falls into 'special', so nothing silently disappears.
const GROUPS: { key: GroupKey; slugs: string[] }[] = [
  {
    key: 'top',
    slugs: [
      'top-labelling-machine',
      'standard-top-labelling-machine',
      'customized-top-labelling-machine',
      'custom-top-labelling-machine-with-checking-system',
      'top-labelling-machine-with-corner-press-device',
      'top-labelling-machine-with-thermal-transfer-printer-auto-feeder',
      'top-labelling-machine-with-thermal-transfer-printer-auto-feeder-v2',
      'flat-labelling-machine',
    ],
  },
  {
    key: 'wrap',
    slugs: [
      'semi-auto-round-bottle-labelling-machine',
      'semi-auto-wrap-around-labelling-machine',
      'vertical-wrap-around-labelling-machine',
      'one-side-wrap-around-side-labelling-machine',
      'two-in-one-wrap-around-side-labelling-machine',
      'body-neck-labelling-machine',
    ],
  },
  {
    key: 'side',
    slugs: [
      'two-side-labelling-machine',
      'two-side-labelling-machine-with-corner-press',
      'three-side-labelling-machine',
      'front-back-labelling-machine',
    ],
  },
  {
    key: 'printApply',
    slugs: ['print-apply-top-labelling-machine', 'print-apply-labeller'],
  },
  {
    key: 'special',
    slugs: [
      'bottom-labelling-machine',
      'customized-bottom-labelling-machine',
      'egg-tray-labelling-machine',
      'flexy-applicator',
    ],
  },
];

const PATH = '/products/labelling-machines';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const meta = localizedMeta('labelling', locale);
  return buildMetadata({
    title: meta.title,
    description: meta.description,
    path: `/${locale}${PATH}`,
    locale: ogLocale(locale),
  });
}

function groupMachines(machines: Machine[]) {
  const bySlug = new Map(machines.map((m) => [m.slug, m]));
  const placed = new Set<string>();
  const groups = GROUPS.map((g) => {
    const items = g.slugs
      .map((s) => bySlug.get(s))
      .filter((m): m is Machine => Boolean(m));
    items.forEach((m) => placed.add(m.slug));
    return { key: g.key, items };
  });
  const leftovers = machines.filter((m) => !placed.has(m.slug));
  if (leftovers.length > 0) {
    groups.find((g) => g.key === 'special')!.items.push(...leftovers);
  }
  return groups.filter((g) => g.items.length > 0);
}

export default async function LabellingMachinesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('labellingLanding');
  const business = await getBusinessDetails();
  const tc = await getTranslations('common');

  const machines = localizeMachines(await getMachinesByCategory('labelling'), locale);
  const groups = groupMachines(machines);
  const faq = t.raw('faq.items') as { q: string; a: string }[];
  const intro = t.raw('intro') as string[];
  const crumbs = crumbLabels(locale);
  const guideUi = GUIDE_UI[guideLocale(locale)];
  const guides = (await getGuides()).map((g) => localizeGuide(g, locale));
  const typeUi = landingUi(locale);

  const itemList = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: crumbs.labelling,
    numberOfItems: machines.length,
    itemListElement: groups
      .flatMap((g) => g.items)
      .map((m, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: m.name,
        url: `${SITE}/${locale}/products/${m.slug}`,
      })),
  };

  return (
    <>
      <PageHud sector="CATALOGUE" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbSchema([
              { name: crumbs.home, url: `${SITE}/${locale}` },
              { name: crumbs.products, url: `${SITE}/${locale}/products` },
              { name: crumbs.labelling, url: `${SITE}/${locale}${PATH}` },
            ]),
          ),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema(faq)) }}
      />

      {/* ────── Header + keyword intro ────── */}
      <section className="mx-auto max-w-[1600px] px-6 lg:px-12 pt-32 md:pt-40 pb-16">
        <nav
          aria-label={tc('breadcrumbAria')}
          className="font-mono text-[11px] uppercase tracking-[0.2em] text-[color:var(--color-steel)] mb-6"
        >
          <ol className="flex flex-wrap items-center gap-2">
            <li className="flex items-center gap-2">
              <Link href={`/${locale}`} className="inline-flex min-h-6 items-center pointer-coarse:min-h-11 hover:text-[color:var(--color-signal)] transition-colors">
                {crumbs.home}
              </Link>
              <span aria-hidden="true">/</span>
            </li>
            <li className="flex items-center gap-2">
              <Link href={`/${locale}/products`} className="inline-flex min-h-6 items-center pointer-coarse:min-h-11 hover:text-[color:var(--color-signal)] transition-colors">
                {crumbs.products}
              </Link>
              <span aria-hidden="true">/</span>
            </li>
            <li aria-current="page" className="text-[color:var(--color-paper)]">
              {crumbs.labelling}
            </li>
          </ol>
        </nav>
        <div className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-6">
          — {t('eyebrow', { count: machines.length })}
        </div>
        <h1 className="font-display text-[clamp(2.75rem,7vw,6.5rem)] tracking-[-0.03em] leading-[0.95] max-w-5xl">
          {t('h1')}
        </h1>
        <div className="mt-10 max-w-3xl space-y-5 prose-editorial text-lg text-[color:var(--color-steel-soft)]">
          {intro.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href={`/${locale}/contact`}>{t('cta.quote')} →</Link>
          </Button>
          <Button asChild size="lg" variant="ghost">
            <a href={whatsappLink(t('cta.whatsappMsg'))} target="_blank" rel="noreferrer">
              {t('cta.whatsapp')} →
            </a>
          </Button>
        </div>
      </section>

      {/* ────── By type: links to the landing page of each type ────── */}
      <section
        id="types"
        className="mx-auto max-w-[1600px] px-6 lg:px-12 py-16 border-t border-[color:var(--color-neutral-700)]"
      >
        <h2 className="font-display text-3xl md:text-4xl tracking-[-0.02em] leading-[1.05]">
          {typeUi.hubHeading}
        </h2>
        <p className="mt-4 max-w-2xl text-[color:var(--color-steel-soft)]">{typeUi.hubBody}</p>
        <ul className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-[color:var(--color-neutral-700)] border border-[color:var(--color-neutral-700)]">
          {getLandingPages(locale).map((p) => (
            <li key={p.slug} className="bg-[color:var(--color-ink)]">
              <Link
                href={`/${locale}${landingPath(p.slug)}`}
                className="group flex h-full items-start justify-between gap-4 p-5 md:p-6 transition-colors hover:bg-[color:var(--color-neutral-800)]"
              >
                <span className="min-w-0">
                  <span className="block font-display text-xl tracking-[-0.01em] leading-tight">{p.name}</span>
                  <span className="mt-2 block text-sm leading-relaxed text-[color:var(--color-steel-soft)]">
                    {p.card}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className="font-mono text-[color:var(--color-signal)] transition-transform group-hover:translate-x-1"
                >
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* ────── Machines, grouped by labelling type ────── */}
      {groups.map((g) => (
        <section
          key={g.key}
          id={g.key}
          className="mx-auto max-w-[1600px] px-6 lg:px-12 py-16 border-t border-[color:var(--color-neutral-700)]"
        >
          <div className="grid grid-cols-12 gap-6 mb-10">
            <div className="col-span-12 md:col-span-7">
              <h2 className="font-display text-3xl md:text-4xl tracking-[-0.02em] leading-[1.05]">
                {t(`groups.${g.key}.title`)}
              </h2>
              <p className="mt-4 max-w-2xl text-[color:var(--color-steel-soft)]">
                {t(`groups.${g.key}.body`)}
              </p>
            </div>
            <div className="col-span-12 md:col-span-5 md:text-right font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-steel)] self-end">
              {t('countLabel', { n: g.items.length })}
            </div>
          </div>
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-px bg-[color:var(--color-neutral-700)] border border-[color:var(--color-neutral-700)]">
            {g.items.map((m) => (
              <li key={m.slug} className="bg-[color:var(--color-ink)]">
                <Link
                  href={`/${locale}/products/${m.slug}`}
                  className="group flex h-full flex-col transition-colors hover:bg-[color:var(--color-neutral-800)]"
                >
                  <div className="relative aspect-[4/3] bg-[color:var(--color-neutral-800)]">
                    {m.image ? (
                      <Image
                        src={m.image}
                        alt={m.name}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
                        className="object-contain p-6 transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    ) : null}
                  </div>
                  <div className="flex flex-1 flex-col p-6">
                    <h3 className="font-display text-xl tracking-[-0.01em] leading-tight">{m.name}</h3>
                    <p className="mt-3 text-sm leading-relaxed text-[color:var(--color-steel-soft)] line-clamp-3">
                      {m.summary}
                    </p>
                    <span className="mt-auto pt-5 font-mono text-[11px] uppercase tracking-[0.2em] text-[color:var(--color-signal)]">
                      {t('viewMachine')} →
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {/* ────── Guides — the how-to articles that explain each machine type ────── */}
      <section
        id="guides"
        className="mx-auto max-w-[1600px] px-6 lg:px-12 py-24 border-t border-[color:var(--color-neutral-700)]"
      >
        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-12 md:col-span-4">
            <h2 className="font-display text-3xl md:text-4xl tracking-[-0.02em] leading-[1.05]">
              <Link href={`/${locale}/guides`} className="inline-flex min-h-6 items-center pointer-coarse:min-h-11 hover:text-[color:var(--color-signal)] transition-colors">
                {guideUi.indexTitle}
              </Link>
            </h2>
            <p className="mt-4 max-w-sm text-[color:var(--color-steel-soft)]">{guideUi.hubBody}</p>
          </div>
          <ul className="col-span-12 md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-x-10 border-t border-[color:var(--color-neutral-700)]">
            {guides.map((g) => (
              <li key={g.slug} className="border-b border-[color:var(--color-neutral-700)]">
                <Link
                  href={`/${locale}/guides/${g.slug}`}
                  className="group flex items-baseline justify-between gap-4 py-4 hover:text-[color:var(--color-signal)] transition-colors"
                >
                  <span>{g.title}</span>
                  <span aria-hidden="true" className="font-mono text-[color:var(--color-signal)] transition-transform group-hover:translate-x-1">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ────── FAQ — answers are in the HTML (native <details>), so the
             content matches the FAQPage JSON-LD above. ────── */}
      <section id="faq" className="mx-auto max-w-[1600px] px-6 lg:px-12 py-24 border-t border-[color:var(--color-neutral-700)] scroll-mt-24">
        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-12 md:col-span-4">
            <div className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-4">
              — {t('faq.eyebrow')}
            </div>
            <h2 className="font-display text-3xl md:text-4xl tracking-[-0.02em] leading-[1.05]">
              {t('faq.heading')}
            </h2>
          </div>
          <div className="col-span-12 md:col-span-8 divide-y divide-[color:var(--color-neutral-700)] border-y border-[color:var(--color-neutral-700)]">
            {faq.map((item) => (
              <details key={item.q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-6 pointer-coarse:min-h-11 text-lg">
                  <h3 className="font-display tracking-[-0.01em]">{item.q}</h3>
                  <span
                    aria-hidden="true"
                    className="mt-1 font-mono text-[color:var(--color-signal)] transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-4 max-w-2xl leading-relaxed text-[color:var(--color-steel-soft)]">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ────── CTA + NAP ────── */}
      <section className="mx-auto max-w-[1600px] px-6 lg:px-12 py-24 border-t border-[color:var(--color-neutral-700)]">
        <h2 className="font-display text-3xl md:text-5xl tracking-[-0.02em] leading-[1.05] max-w-3xl">
          {t('cta.heading')}
        </h2>
        <p className="mt-6 max-w-2xl text-lg text-[color:var(--color-steel-soft)]">{t('cta.body')}</p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href={`/${locale}/contact`}>{t('cta.quote')} →</Link>
          </Button>
          <Button asChild size="lg" variant="ghost">
            <a href={whatsappLink(t('cta.whatsappMsg'))} target="_blank" rel="noreferrer">
              {t('cta.whatsapp')} →
            </a>
          </Button>
        </div>
        <address className="mt-10 not-italic font-mono text-xs uppercase tracking-widest text-[color:var(--color-steel)]">
          {napLine(business)}
        </address>
      </section>
    </>
  );
}
