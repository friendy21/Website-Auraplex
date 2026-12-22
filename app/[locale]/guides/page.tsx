import Image from 'next/image';
import { setRequestLocale } from 'next-intl/server';
import { PlainLink as Link } from '@/lib/navigation';
import { Reveal } from '@/components/motion/reveal';
import { Button } from '@/components/primitives/button';
import { PageHud } from '@/components/layout/page-hud';
import {
  breadcrumbSchema,
  buildMetadata,
  crumbLabels,
  localizedMeta,
  ogLocale,
  SITE,
} from '@/lib/seo';
import { GUIDE_UI, guideLocale, localizeGuide } from '@/lib/guides';
import { getGuides } from '@/lib/content/guides';

/** /[locale]/guides — index of the labelling-machine how-to articles. */

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const meta = localizedMeta('guides', locale);
  return buildMetadata({
    title: meta.title,
    description: meta.description,
    path: `/${locale}/guides`,
    locale: ogLocale(locale),
  });
}

export default async function GuidesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const ui = GUIDE_UI[guideLocale(locale)];
  const crumbs = crumbLabels(locale);
  const guides = (await getGuides()).map((g) => localizeGuide(g, locale));

  const itemList = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: ui.indexTitle,
    numberOfItems: guides.length,
    itemListElement: guides.map((g, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: g.title,
      url: `${SITE}/${locale}/guides/${g.slug}`,
    })),
  };

  return (
    <>
      <PageHud sector="GUIDES" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbSchema([
              { name: crumbs.home, url: `${SITE}/${locale}` },
              { name: ui.crumb, url: `${SITE}/${locale}/guides` },
            ]),
          ),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList) }}
      />

      <section className="mx-auto max-w-[1600px] px-6 lg:px-12 pt-32 md:pt-40 pb-16">
        <Reveal variant="up">
          <div className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-6 flex items-center gap-3">
            <span className="h-px w-12 bg-[color:var(--color-signal)]" />
            {ui.eyebrow}
          </div>
        </Reveal>
        <Reveal variant="up" delay={100}>
          <h1 className="font-display text-[clamp(2.75rem,7vw,6.5rem)] tracking-[-0.03em] leading-[0.95] max-w-5xl">
            {ui.indexTitle}
          </h1>
        </Reveal>
        <Reveal variant="up" delay={200}>
          <p className="mt-10 max-w-2xl prose-editorial text-xl text-[color:var(--color-steel-soft)]">
            {ui.indexSubtitle}
          </p>
        </Reveal>
      </section>

      <section className="mx-auto max-w-[1600px] px-6 lg:px-12 pb-24">
        <ul className="divide-y divide-[color:var(--color-neutral-700)] border-y border-[color:var(--color-neutral-700)]">
          {guides.map((g, i) => (
            <li key={g.slug}>
              <Link
                href={`/${locale}/guides/${g.slug}`}
                className="group grid grid-cols-12 gap-6 py-10 hover:bg-[color:var(--color-neutral-800)]/30 transition-colors"
              >
                <div className="col-span-12 md:col-span-4 lg:col-span-3 relative aspect-[16/10] overflow-hidden border border-[color:var(--color-neutral-700)] bg-white">
                  <Image
                    src={g.image}
                    alt={g.imageAlt}
                    fill
                    sizes="(max-width: 768px) 100vw, 25vw"
                    // The first card sits at the top of the viewport on phones, so
                    // its photo is the page's LCP element: fetch it eagerly.
                    {...(i === 0 ? { loading: 'eager' as const, fetchPriority: 'high' as const } : {})}
                    className="object-contain p-3 transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                </div>
                <div className="col-span-12 md:col-span-8 lg:col-span-9">
                  <h2 className="font-display text-2xl md:text-3xl lg:text-4xl tracking-[-0.02em] leading-[1.1] mb-3 group-hover:text-[color:var(--color-signal)] transition-colors">
                    {g.title}
                  </h2>
                  <p className="prose-editorial text-[color:var(--color-steel-soft)] max-w-2xl mb-4">
                    {g.summary}
                  </p>
                  <span className="font-mono text-xs uppercase tracking-[0.2em] text-[color:var(--color-signal)] inline-flex items-center gap-2">
                    {ui.readGuide}
                    <span className="transition-transform group-hover:translate-x-1">→</span>
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-16 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href={`/${locale}/products/labelling-machines`}>{ui.allMachines} →</Link>
          </Button>
          <Button asChild size="lg" variant="ghost">
            <Link href={`/${locale}/contact`}>{ui.talk} →</Link>
          </Button>
        </div>
      </section>
    </>
  );
}
