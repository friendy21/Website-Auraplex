import { setRequestLocale, getTranslations } from 'next-intl/server';
import { PlainLink as Link } from '@/lib/navigation';
import { ProductsGrid, type GridItem } from '@/components/sections/products-grid';
import { ParallaxProductImage } from '@/components/sections/parallax-product-image';
import { ProductsHero } from '@/components/sections/products-hero';
import { ParallaxMarqueeBand } from '@/components/sections/parallax-marquee-band';
import { FeaturedHighlights } from '@/components/sections/featured-highlights';
import { ApplicationBrowse } from '@/components/sections/application-browse';
import { MachineAccordion } from '@/components/sections/machine-accordion';
import { PageHud } from '@/components/layout/page-hud';
import { buildMetadata, breadcrumbSchema, crumbLabels, SITE, localizedMeta, ogLocale } from '@/lib/seo';
import { machineTags, type Category, type Machine } from '@/lib/catalog';
import { getCategoryCounts, getFeaturedMachines, getMachines } from '@/lib/content/machines';
import { localizeMachine, localizeMachines, localizedCategoryLabel, localizedMachineTag } from '@/lib/catalog-i18n';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const meta = localizedMeta('products', locale);
  return buildMetadata({
    title: meta.title,
    description: meta.description,
    path: `/${locale}/products`,
    locale: ogLocale(locale),
  });
}

type SortKey = 'featured' | 'az';

export default async function ProductsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('products');

  const counts = await getCategoryCounts();
  const featured = await getFeaturedMachines();

  // Localize the display fields (name/summary/specs) for the active locale;
  // slugs/URLs are untouched. All render surfaces below use these.
  const localizedAll = localizeMachines(await getMachines(), locale);

  // Hero machine for the floating visual — first featured machine with a cover.
  const heroRaw = featured[0] ?? null;
  const heroMachine = heroRaw ? localizeMachine(heroRaw, locale) : null;

  // Featured machines for the cinematic expanding-panel accordion (re-homed
  // here from the homepage during the "one signature" edit).
  const showcase = localizeMachines(featured, locale).map((m) => ({
    slug: m.slug,
    name: m.name,
    image: m.image as string,
    category: m.category,
    label: localizedCategoryLabel(m.category, locale),
    summary: m.summary,
    photos: m.gallery.length,
  }));

  // Catalogue structured data — an ItemList of every machine, so search
  // engines can surface the full range from this single page.
  const itemListSchema = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: locale === 'ms' ? 'Katalog mesin Auraplex' : locale === 'zh' ? 'Auraplex 机器目录' : 'Auraplex machine catalogue',
    numberOfItems: localizedAll.length,
    itemListElement: localizedAll.map((m, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: m.name,
      url: `${SITE}/${locale}/products/${m.slug}`,
    })),
  };

  const categories = [
    { key: undefined as Category | undefined, label: t('categories.all'), count: counts.all },
    { key: 'labelling' as Category, label: t('categories.labelling'), count: counts.labelling },
    { key: 'packaging' as Category, label: t('categories.packaging'), count: counts.packaging },
    { key: 'automation' as Category, label: t('categories.automation'), count: counts.automation },
  ];

  const sortItems: { key: SortKey; label: string }[] = [
    { key: 'featured', label: t('sort.featured') },
    { key: 'az', label: t('sort.az') },
  ];

  const parts = cardParts(t);
  const gridItems: GridItem[] = localizedAll.map((m) => ({
    id: m.id,
    name: m.name,
    category: m.category,
    featured: m.featured,
    hasImage: Boolean(m.image),
    card: <ProductCard p={m} locale={locale} t={t} parts={parts} />,
  }));

  // Build a flat translation dictionary for the client component.
  // Strings carrying ICU placeholders ({n}/{total}) use
  // t.raw() — the client interpolates them via String.replace at runtime, so
  // formatting them here (without the vars) would throw a FORMATTING_ERROR.
  const tDict: Record<string, string> = {
    sortLabel: t('sortLabel'),
    showing: t.raw('showing'),
    ofTotal: t.raw('ofTotal'),
    noMatch: t('noMatch'),
    seeAll: t('seeAll'),
    cat_labelling: t('categories.labelling'),
    cat_packaging: t('categories.packaging'),
    cat_automation: t('categories.automation'),
  };

  return (
    <>
      <PageHud sector="CATALOGUE" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbSchema([
              { name: crumbLabels(locale).home, url: `${SITE}/${locale}` },
              {
                name: crumbLabels(locale).products,
                url: `${SITE}/${locale}/products`,
              },
            ]),
          ),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListSchema) }}
      />

      {/* ────── FLOATING-MACHINE HERO ────── */}
      {heroMachine?.image ? (
        <ProductsHero
          eyebrow={t('catalogueLine', { count: counts.all })}
          title={t('title')}
          subtitle={t('subtitle')}
          imageSrc={heroMachine.image}
          imageAlt={heroMachine.name}
        />
      ) : (
        <section className="mx-auto max-w-[1600px] px-6 lg:px-12 pt-32 pb-12">
          <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-4">
            — {t('catalogueLine', { count: counts.all })}
          </div>
          <h1 className="font-display text-[clamp(2.5rem,6vw,5.5rem)] tracking-[-0.03em] leading-[0.95]">
            {t('title')}
          </h1>
        </section>
      )}

      {/* ────── INFINITE KEYWORD TICKER ────── */}
      <FeaturedHighlights tickerWords={t.raw('tickerWords') as string[]} />

      {/* ────── APPLICATION-FIRST BROWSE ────── */}
      <ApplicationBrowse
        title={t('applications.title')}
        subtitle={t('applications.subtitle')}
        items={t.raw('applications.items') as { title: string; body: string; category: string }[]}
        cta={t('applications.cta')}
      />

      {/* ────── ANIMATED GRID ────── */}
      <ProductsGrid
        machines={gridItems}
        categories={categories}
        sortItems={sortItems}
        locale={locale}
        t={tDict}
      />

      {/* ────── FEATURED SHOWCASE (expanding-panel accordion) ────── */}
      {showcase.length > 0 && (
        <div className="products-later">
          <MachineAccordion items={showcase} />
        </div>
      )}

      {/* ────── PARALLAX MARQUEE CLOSER BAND ────── */}
      <div className="products-later products-later--band">
        <ParallaxMarqueeBand
          image="/exhibitions/metaltech-2022.jpg"
          text={t('marqueeText')}
        />
      </div>
    </>
  );
}

type Translate = Awaited<ReturnType<typeof getTranslations<'products'>>>;

/**
 * The pieces that are identical on every card. They are created once per page
 * and shared: React writes a repeated element into the page's data once and
 * then only refers to it, which keeps about 30 KB out of the HTML.
 */
function cardParts(t: Translate) {
  return {
    scrim: (
      <div className="absolute inset-0 z-[5] bg-gradient-to-t from-[color:var(--color-ink)]/70 via-[color:var(--color-ink)]/15 to-transparent pointer-events-none transition-transform duration-700 ease-[cubic-bezier(0.65,0,0.35,1)] group-hover:-translate-y-full" />
    ),
    featuredBadge: (
      <div className="font-mono text-[11px] uppercase tracking-[0.25em] text-[color:var(--color-ink)] bg-[color:var(--color-signal)] px-2 py-1 animate-pulse">
        {t('featuredBadge')}
      </div>
    ),
    hoverOverlay: (
      <div className="absolute inset-x-0 bottom-0 translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-[cubic-bezier(0.65,0,0.35,1)] bg-gradient-to-t from-[color:var(--color-ink)] via-[color:var(--color-ink)]/90 to-transparent pt-16 pb-5 px-5 z-10">
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono text-[11px] uppercase tracking-[0.25em] text-[color:var(--color-signal)]">
            {t('viewMachineLong')}
          </span>
          <span className="font-mono text-sm text-[color:var(--color-signal)] -translate-x-1 opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all duration-500 delay-150">
            ⟶
          </span>
        </div>
      </div>
    ),
    priceOnRequest: (
      <span className="text-[color:var(--color-paper)] text-sm tracking-normal normal-case">
        {t('priceOnRequest')}
      </span>
    ),
    viewMachine: (
      <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-[color:var(--color-steel)] group-hover:text-[color:var(--color-signal)] group-hover:translate-x-1 transition-all duration-300">
        {t('viewMachine')} →
      </div>
    ),
  };
}

/** One catalogue card. The grid wrapper around it carries the `group` class. */
function ProductCard({
  p,
  locale,
  t,
  parts,
}: {
  p: Machine;
  locale: string;
  t: Translate;
  parts: ReturnType<typeof cardParts>;
}) {
  const tags = machineTags(p);
  return (
    <div className="mcard-parent">
      <Link
        href={`/${locale}/products/${p.slug}`}
        data-cursor="caliper"
        className="mcard"
      >
        {/* Floating glass rim (decorative) */}
        <span className="mcard__glass" aria-hidden="true" />

        {/* Image layer */}
        <div className="mcard__media aspect-[4/3] rounded-t-[18px] overflow-hidden">
          {parts.scrim}

          {p.image ? (
            <ParallaxProductImage
              src={p.image}
              alt={p.name}
              productId={p.id}
              /* Lazy, even for the first row: ProductsHero now owns the
                 route's LCP image and the grid starts well below the fold,
                 so preloading these competed with it. */
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-neutral-400)] text-center leading-relaxed">
                {t('photographyPending')}
              </div>
            </div>
          )}

          {/* Top meta row */}
          <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2 z-10">
            <div className="font-mono text-[11px] uppercase tracking-[0.25em] bg-[color:var(--color-ink)]/70 backdrop-blur-sm px-2 py-1 text-[color:var(--color-signal)] group-hover:text-[color:var(--color-ink)] group-hover:bg-[color:var(--color-signal)] transition-colors duration-500">
              {t(`categories.${p.category}`)}
            </div>
            {p.featured && parts.featuredBadge}
          </div>

          {/* Gallery indicator */}
          {p.image && p.gallery.length > 1 && (
            <div className="absolute bottom-3 right-3 font-mono text-[11px] uppercase tracking-[0.25em] text-[color:var(--color-steel-soft)] bg-[color:var(--color-ink)]/70 backdrop-blur-sm px-2 py-1 z-10 transition-opacity duration-300 group-hover:opacity-0">
              ◇ {t('shotsLabel', { n: p.gallery.length })}
            </div>
          )}

          {parts.hoverOverlay}
        </div>

        {/* Content layer */}
        <div className="mcard__content p-5 border-t border-[color:var(--color-neutral-700)]">
          <h3 className="font-display text-xl tracking-[-0.01em] leading-[1.15] mb-3 min-h-[3.5rem]">
            {p.name}
          </h3>

          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-4">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="font-mono text-[11px] uppercase tracking-[0.15em] text-[color:var(--color-steel-soft)] border border-[color:var(--color-neutral-700)] px-2 py-1"
                >
                  {localizedMachineTag(tag, locale)}
                </span>
              ))}
            </div>
          )}

          <div className="flex items-end justify-between gap-2 pt-3 border-t border-[color:var(--color-neutral-700)]">
            <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-[color:var(--color-neutral-400)] leading-relaxed">
              {p.monthlyPrice != null ? (
                <>
                  {t('from')}
                  <br />
                  <span className="text-[color:var(--color-signal)] text-sm tracking-normal normal-case">
                    RM {p.monthlyPrice.toLocaleString()}
                    {t('perMonth')}
                  </span>
                </>
              ) : (
                parts.priceOnRequest
              )}
            </div>
            {parts.viewMachine}
          </div>
        </div>
      </Link>
    </div>
  );
}
