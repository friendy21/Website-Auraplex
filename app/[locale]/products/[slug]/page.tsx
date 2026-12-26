import { PlainLink as Link } from '@/lib/navigation';
import { notFoundMetadata } from '@/lib/not-found-metadata';
import { notFound } from 'next/navigation';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { Button } from '@/components/primitives/button';
import { QuoteForm } from '@/components/forms/quote-form';
import { SpecSheetGate } from '@/components/forms/spec-sheet-gate';
import { ProductGallery } from '@/components/sections/product-gallery';
import { SpecTable } from '@/components/sections/spec-table';
import { ProofRail } from '@/components/sections/proof-rail';
import { MachineQuickSpec } from '@/components/sections/machine-quick-spec';
import { RelatedMachines } from '@/components/sections/related-machines';
import {
  buildMetadata,
  ogLocale,
  productSchema,
  productTitle,
  productDescription,
  breadcrumbSchema,
  crumbLabels,
  videoObjectSchemas,
  SITE,
} from '@/lib/seo';
import { formatRM, whatsappLink } from '@/lib/utils';
import { machineTags } from '@/lib/catalog';
import { getMachine, getMachines, getMachinesByCategory } from '@/lib/content/machines';
import { getGuides } from '@/lib/content/guides';
import { localizeGuide, type Guide } from '@/lib/guides';
import { localizeMachine, localizedCategoryLabel, localizedMachineTag } from '@/lib/catalog-i18n';
import { getLandingPages, landingPath } from '@/lib/landing-pages';
import { hasMachineModel } from '@/lib/models';

// Machines added in the content admin after a build render on first visit.
export async function generateStaticParams() {
  return (await getMachines()).map((m) => ({ slug: m.slug }));
}

// Buying guides that suit any labelling machine, most useful first.
const GENERAL_GUIDES = [
  'how-to-choose-a-labelling-machine',
  'automatic-vs-semi-automatic-labelling-machine',
  'what-is-a-labelling-machine',
];

/**
 * Whether a guide explains this type of machine: its slug names the type
 * ("what-is-a-top-labelling-machine" → every "…-top-labelling-machine…"), or
 * the guide lists the machine.
 */
function coversMachine(guide: Guide, slug: string): boolean {
  const type = guide.slug.match(/^what-is-an?-(.+)-labelling-machine$/)?.[1];
  return (type != null && `-${slug}-`.includes(`-${type}-`)) || guide.machines.includes(slug);
}

type SeoLocale = 'en' | 'ms' | 'zh';
const seoLocale = (l: string): SeoLocale => (l === 'ms' || l === 'zh' ? l : 'en');

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const raw = await getMachine(slug);
  if (!raw) return notFoundMetadata(locale);
  const p = localizeMachine(raw, locale);
  // Optional overrides typed in the admin's "Google (SEO)" tab.
  const seoTitle = raw.seo?.title?.[seoLocale(locale)];
  const seoDescription = raw.seo?.description?.[seoLocale(locale)];
  return buildMetadata({
    title: seoTitle || productTitle(p.name, locale),
    description: seoDescription || productDescription(p.name, p.summary, locale),
    path: `/${locale}/products/${slug}`,
    image: p.image ?? undefined,
    locale: ogLocale(locale),
  });
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const td = await getTranslations('products.detail');
  const tc = await getTranslations('common');
  const tp = await getTranslations('products');

  const raw = await getMachine(slug);
  if (!raw) notFound();
  const p = localizeMachine(raw, locale);
  // Photo descriptions from the admin's Photos library, in this language
  // (English when the translation is empty).
  const photoAlts = Object.fromEntries(
    p.gallery.flatMap((src) => {
      const text = p.photoAlt?.[src]?.[seoLocale(locale)] || p.photoAlt?.[src]?.en;
      return text ? [[src, text]] : [];
    }),
  );

  // Siblings in the same family — photographed first — for the compare rail.
  const siblings = (await getMachinesByCategory(p.category))
    .filter((m) => m.slug !== p.slug)
    .sort((a, b) => Number(Boolean(b.image)) - Number(Boolean(a.image)));
  const related = siblings
    .slice(0, 4)
    .map((m) => localizeMachine(m, locale))
    .map((m) => ({ slug: m.slug, name: m.name, image: m.image }));

  // Honest, name-derived application facets (Top / Wrap-Around / Print & Apply
  // / Corner Press / Semi-Auto …). Answers "what is this for?" above the fold
  // even for the ~12 machines without bespoke MACHINE_DETAILS copy.
  const tags = machineTags(p);

  // Labelling machines sit under the /products/labelling-machines hub in the
  // breadcrumb trail, so every labeller page links up to the page that targets
  // "labelling machine Malaysia".
  const crumbs = crumbLabels(locale);
  const isLabelling = p.category === 'labelling';

  // "Read before you buy": the guides on this machine type, then the general
  // ones. Every guide is about labelling, so other families get none.
  const allGuides = isLabelling ? await getGuides() : [];
  const typeGuides = allGuides.filter(
    (g) => !GENERAL_GUIDES.includes(g.slug) && coversMachine(g, slug),
  );
  const guides = [
    ...typeGuides,
    ...GENERAL_GUIDES.flatMap((s) => allGuides.find((g) => g.slug === s) ?? []),
  ]
    .slice(0, 3)
    .map((g) => localizeGuide(g, locale));
  // The landing pages for this machine's type come first in the same list.
  const landingPages = getLandingPages(locale)
    .filter((l) => l.machines.includes(slug))
    .slice(0, 2);
  const reading = [
    ...landingPages.map((l) => ({ href: `/${locale}${landingPath(l.slug)}`, title: l.h1 })),
    ...guides.map((g) => ({ href: `/${locale}/guides/${g.slug}`, title: g.title })),
  ];
  // Compare with the first other machine the type guide names, so always one of
  // the same type. A machine without a type guide gets no such link; the rail
  // below still lists its siblings.
  const compareRaw = typeGuides[0]?.machines
    .map((s) => siblings.find((m) => m.slug === s))
    .find((m) => m != null);
  const compare = compareRaw ? localizeMachine(compareRaw, locale) : null;

  const trail = [
    { name: crumbs.home, url: `${SITE}/${locale}` },
    { name: crumbs.products, url: `${SITE}/${locale}/products` },
    ...(isLabelling
      ? [{ name: crumbs.labelling, url: `${SITE}/${locale}/products/labelling-machines` }]
      : []),
    { name: p.name, url: `${SITE}/${locale}/products/${slug}` },
  ];
  const videoLd = videoObjectSchemas(p.videos, p.videoMeta);
  const productLd = productSchema({
    name: p.name,
    description: p.summary,
    image: p.image,
    monthlyPrice: p.monthlyPrice,
    slug,
    locale,
    category: localizedCategoryLabel(p.category, locale),
  });

  return (
    <>
      {productLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(productLd) }}
        />
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema(trail)) }}
      />
      {videoLd.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(videoLd) }}
        />
      )}

      <section className="mx-auto max-w-[1600px] px-6 lg:px-12 pt-20 md:pt-32 lg:pt-40 pb-16 md:pb-24 grid grid-cols-1 gap-y-6 md:gap-y-8 lg:grid-cols-12 lg:gap-x-8 items-start">
        {/* Image column is sticky on desktop so it stays anchored while the
            info column scrolls past it. lg:top accounts for the header. */}
        <div className="lg:col-span-7 lg:sticky lg:top-24 self-start">
          {p.image ? (
            <ProductGallery
              images={p.gallery}
              alt={p.name}
              photoAlts={photoAlts}
              productId={p.id}
              videos={p.videos}
            />
          ) : (
            <div
              className="relative aspect-[4/3] overflow-hidden border border-[color:var(--color-neutral-700)] flex flex-col items-center justify-center gap-5 text-center px-8"
              style={{
                background:
                  'radial-gradient(120% 90% at 50% 0%, color-mix(in oklab, var(--color-signal) 12%, transparent), transparent 60%), var(--color-neutral-800)',
              }}
              data-cursor="caliper"
            >
              <span className="font-display text-[clamp(3rem,9vw,7rem)] leading-none text-[color:var(--color-signal)]/25 select-none">
                ◍
              </span>
              <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-steel)]">
                {td('noPhotoEyebrow')}
              </div>
              <p className="max-w-sm text-sm text-[color:var(--color-steel-soft)] leading-relaxed">
                {td('noPhotoBody', { family: localizedCategoryLabel(p.category, locale).toLowerCase() })}
              </p>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 lg:pl-4 flex flex-col">
          <nav
            aria-label={tc('breadcrumbAria')}
            className="font-mono text-[11px] uppercase tracking-[0.15em] sm:tracking-[0.2em] text-[color:var(--color-steel)] mb-2 lg:mb-4"
          >
            <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {trail.slice(0, -1).map((c, i) => (
                <li key={c.url} className="flex items-center gap-2">
                  {i > 0 && <span aria-hidden="true">/</span>}
                  <Link
                    href={c.url.slice(SITE.length)}
                    className="inline-flex min-h-6 items-center pointer-coarse:min-h-11 pointer-coarse:min-w-11 hover:text-[color:var(--color-signal)] transition-colors"
                  >
                    {c.name}
                  </Link>
                </li>
              ))}
            </ol>
          </nav>
          <div className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-3 lg:mb-4">
            — {localizedCategoryLabel(p.category, locale)}
            {p.speed != null && <> · {p.speed} {td('categoryEyebrowSpeedSuffix')}</>}
          </div>

          <h1 className="font-display text-[clamp(2.5rem,6vw,5rem)] tracking-[-0.02em] leading-[0.95]">
            {p.name}
          </h1>

          {/* Straight after the name on phones, so the ways to get in touch are
              on the first screen; at the end of the column on desktop, where
              the whole column is in view next to the photo. */}
          <div data-pagefind-ignore className="mt-6 lg:mt-8 lg:order-last flex flex-wrap gap-3">
            <Button asChild className="px-4 sm:px-6">
              <Link href="#quote">{td('getQuote')} →</Link>
            </Button>
            {hasMachineModel(slug) && (
              <Button asChild variant="ghost">
                <Link href={`/${locale}/products/${slug}/configurator`}>{td('openConfigurator')} →</Link>
              </Button>
            )}
            <Button asChild variant="ghost" className="px-4 sm:px-6">
              <a
                href={whatsappLink(td('whatsappMsg', { name: p.name }))}
                target="_blank"
                rel="noreferrer"
              >
                {td('whatsapp')} →
              </a>
            </Button>
            <SpecSheetGate productSlug={slug} locale={locale} />
          </div>

          <p className="mt-6 prose-editorial text-[color:var(--color-steel-soft)]">
            {p.summary}
          </p>

          {tags.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-2">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="font-mono text-[11px] uppercase tracking-[0.15em] border border-[color:var(--color-neutral-700)] px-2.5 py-1 text-[color:var(--color-steel-soft)]"
                >
                  {localizedMachineTag(tag, locale)}
                </span>
              ))}
            </div>
          )}

          {p.specs.length > 0 ? (
            <div className="mt-10 border-y border-[color:var(--color-neutral-700)] py-2">
              <SpecTable specs={p.specs.slice(0, 6)} />
            </div>
          ) : (
            <MachineQuickSpec
              family={localizedCategoryLabel(p.category, locale)}
              hasModel={hasMachineModel(slug)}
            />
          )}

          <div className="mt-8">
            {p.monthlyPrice != null ? (
              <>
                <div className="font-mono text-xs uppercase tracking-widest text-[color:var(--color-steel)]">
                  {td('fromLabel')}
                </div>
                <div className="font-display text-5xl text-[color:var(--color-signal)] split-flap">
                  {formatRM(p.monthlyPrice)}
                  <span className="text-base text-[color:var(--color-steel)]">{tp('perMonth')}</span>
                </div>
              </>
            ) : (
              <>
                <div className="font-mono text-xs uppercase tracking-widest text-[color:var(--color-steel)]">
                  {td('pricingLabel')}
                </div>
                <div className="font-display text-3xl text-[color:var(--color-paper)] mt-1">
                  {td('pricingValue')}
                </div>
                <div className="font-mono text-xs text-[color:var(--color-steel)] mt-2">
                  {td('pricingNote')}
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      <ProofRail />

      {p.specs.length > 0 ? (
        <section className="mx-auto max-w-[1600px] px-6 lg:px-12 py-24 border-t border-[color:var(--color-neutral-700)]">
          <h2 className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-6">
            — {td('summaryHeading')}
          </h2>
          <SpecTable specs={p.specs} />
        </section>
      ) : (
        <section className="mx-auto max-w-[1600px] px-6 lg:px-12 py-24 border-t border-[color:var(--color-neutral-700)]">
          <h2 className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-6">
            — {td('summaryHeading')}
          </h2>
          <p className="prose-editorial text-[color:var(--color-steel-soft)] max-w-2xl">
            {td('specsFallback')}
          </p>
        </section>
      )}

      {reading.length > 0 && (
        <section className="mx-auto max-w-[1600px] px-6 lg:px-12 py-24 border-t border-[color:var(--color-neutral-700)]">
          <div className="grid grid-cols-1 gap-y-6 md:grid-cols-12 md:gap-x-6">
            <h2 className="md:col-span-4 font-display text-3xl md:text-4xl tracking-[-0.02em] leading-[1.05]">
              {td('guides.heading')}
            </h2>
            <div className="md:col-span-8">
              <ul className="border-t border-[color:var(--color-neutral-700)]">
                {reading.map((r) => (
                  <li key={r.href} className="border-b border-[color:var(--color-neutral-700)]">
                    <Link
                      href={r.href}
                      className="group flex items-baseline justify-between gap-4 py-4 hover:text-[color:var(--color-signal)] transition-colors"
                    >
                      <span>{r.title}</span>
                      <span aria-hidden="true" className="font-mono text-[color:var(--color-signal)] transition-transform group-hover:translate-x-1">
                        →
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              {compare && (
                <Link
                  href={`/${locale}/products/${compare.slug}`}
                  className="mt-4 inline-flex min-h-11 items-center font-mono text-xs uppercase tracking-[0.15em] text-[color:var(--color-steel-soft)] hover:text-[color:var(--color-signal)] transition-colors"
                >
                  {td('guides.compareWith', { name: compare.name })} →
                </Link>
              )}
            </div>
          </div>
        </section>
      )}

      <RelatedMachines
        family={localizedCategoryLabel(p.category, locale)}
        familyKey={p.category}
        items={related}
      />

      <section
        id="quote"
        className="mx-auto max-w-3xl px-6 lg:px-12 py-20 md:py-32"
      >
        <div className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-4">
          — {td('talkToEngineerEyebrow')}
        </div>
        <h2 className="font-display text-4xl md:text-5xl mb-12">
          {td('getDetailedQuote')}
        </h2>
        <QuoteForm productSlug={slug} locale={locale} />
      </section>
    </>
  );
}
