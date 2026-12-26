import Image from 'next/image';
import { notFoundMetadata } from '@/lib/not-found-metadata';
import { Fragment, type ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { PlainLink as Link } from '@/lib/navigation';
import { Button } from '@/components/primitives/button';
import { PageHud } from '@/components/layout/page-hud';
import { breadcrumbSchema, buildMetadata, crumbLabels, faqSchema, ogLocale, SITE } from '@/lib/seo';
import type { Machine } from '@/lib/catalog';
import { getMachines } from '@/lib/content/machines';
import { getGuides } from '@/lib/content/guides';
import { localizeMachine } from '@/lib/catalog-i18n';
import { localizeGuide } from '@/lib/guides';
import {
  addedLandingMachines,
  getLandingPage,
  getLandingPages,
  LANDING_CARD_IMAGE,
  LANDING_PAGES,
  landingPath,
  landingUi,
  type LandingBlock,
} from '@/lib/landing-pages';
import { whatsappLink } from '@/lib/utils';

/**
 * /[locale]/products/labelling-machines/[type]: one page per type of labelling
 * machine (round bottle, top, double side…). The text and the list of types are
 * in lib/landing-pages.ts; the look follows the hub page above it. The
 * languages come from the layout's generateStaticParams, so every type is
 * prerendered in all three. Cache Components has no `dynamicParams`, so an
 * unknown type is turned away with notFound() below.
 */

const HUB = '/products/labelling-machines';

const SECTION = 'mx-auto max-w-[1600px] px-6 lg:px-12 py-16 border-t border-[color:var(--color-neutral-700)]';
const H2 = 'font-display text-3xl md:text-4xl tracking-[-0.02em] leading-[1.05] wrap-break-word';
const CRUMB_LINK =
  'inline-flex min-h-6 items-center pointer-coarse:min-h-11 hover:text-[color:var(--color-signal)] transition-colors';

type Params = Promise<{ locale: string; type: string }>;

export function generateStaticParams() {
  return LANDING_PAGES.map((p) => ({ type: p.slug }));
}

export async function generateMetadata({ params }: { params: Params }) {
  const { locale, type } = await params;
  const page = getLandingPage(type, locale);
  if (!page) return notFoundMetadata(locale);
  return buildMetadata({
    title: page.metaTitle,
    description: page.metaDescription,
    path: `/${locale}${landingPath(page.slug)}`,
    locale: ogLocale(locale),
  });
}

/** `**bold**` and `[label](/path)` to React nodes. Paths get the language prefix. */
function inline(text: string, locale: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g).map((part, i) => {
    const bold = part.match(/^\*\*([^*]+)\*\*$/);
    if (bold) {
      return (
        <strong key={i} className="font-medium text-[color:var(--color-paper)]">
          {bold[1]}
        </strong>
      );
    }
    const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (link) {
      return (
        <Link key={i} href={`/${locale}${link[2]}`}>
          {link[1]}
        </Link>
      );
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}

const basename = (path: string) => path.slice(path.lastIndexOf('/') + 1);

/** The card photo: the catalogue cover, unless that shows the same picture as another machine. */
function cardImage(m: Machine): string | null {
  const photo = LANDING_CARD_IMAGE[m.slug];
  if (!photo) return m.image;
  // Compared by file name: photos from the content admin are served from
  // /media/… under the name they were uploaded with. A name equal to the
  // cover's means the override would show the same picture anyway.
  const file = basename(photo);
  const hit = m.gallery.find((g) => basename(g) === file);
  return hit && (!m.image || basename(m.image) !== file) ? hit : m.image;
}

function Block({
  block,
  locale,
  machines,
}: {
  block: LandingBlock;
  locale: string;
  machines: Map<string, Machine>;
}) {
  switch (block.type) {
    case 'p':
      return <p>{inline(block.text, locale)}</p>;
    case 'machines':
      return (
        <ul className="divide-y divide-[color:var(--color-neutral-700)] border-y border-[color:var(--color-neutral-700)]">
          {block.items.map(({ slug, text }) => {
            // Unpublished in the content admin: no page to link to.
            const machine = machines.get(slug);
            if (!machine) return null;
            return (
              <li key={slug} className="py-5">
                <h3>
                  <Link
                    href={`/${locale}/products/${slug}`}
                    className="inline-flex min-h-6 items-center pointer-coarse:min-h-11 font-display text-xl tracking-[-0.01em] leading-tight text-[color:var(--color-paper)] underline decoration-[color:var(--color-signal)] decoration-1 underline-offset-4 hover:text-[color:var(--color-signal)] transition-colors"
                  >
                    {machine.name}
                  </Link>
                </h3>
                <p className="mt-2">{text}</p>
              </li>
            );
          })}
        </ul>
      );
    default: {
      const List = block.type;
      return (
        <List
          className={`${List === 'ol' ? 'list-decimal' : 'list-disc'} pl-6 space-y-3 marker:text-[color:var(--color-signal)]`}
        >
          {block.items.map((item, i) => (
            <li key={i}>{inline(item, locale)}</li>
          ))}
        </List>
      );
    }
  }
}

export default async function LabellingTypePage({ params }: { params: Params }) {
  const { locale, type } = await params;
  setRequestLocale(locale);
  const page = getLandingPage(type, locale);
  if (!page) notFound();

  const ui = landingUi(locale);
  const crumbs = crumbLabels(locale);
  const url = `${SITE}/${locale}${landingPath(page.slug)}`;

  const catalogue = new Map((await getMachines()).map((m) => [m.slug, localizeMachine(m, locale)]));
  // Labelling machines added in the content admin with this page's type follow
  // the ones the page was written for; their summary is the text in the
  // "which machine" list.
  const added = addedLandingMachines(page, [...catalogue.values()]);
  const machines = [
    ...page.machines.map((slug) => catalogue.get(slug)).filter((m): m is Machine => Boolean(m)),
    ...added,
  ];
  const sections = added.length
    ? page.sections.map((section) => ({
        ...section,
        body: section.body.map((block) =>
          block.type === 'machines'
            ? { ...block, items: [...block.items, ...added.map((m) => ({ slug: m.slug, text: m.summary }))] }
            : block,
        ),
      }))
    : page.sections;
  const cards = machines.map((m) => ({ ...m, image: cardImage(m) }));
  const allGuides = await getGuides();
  const guides = page.guides
    .map((slug) => allGuides.find((g) => g.slug === slug))
    .filter((g) => g !== undefined)
    .map((g) => localizeGuide(g, locale));
  const otherTypes = getLandingPages(locale).filter((p) => p.slug !== page.slug);

  const itemList = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: page.machinesHeading,
    numberOfItems: machines.length,
    itemListElement: machines.map((m, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: m.name,
      url: `${SITE}/${locale}/products/${m.slug}`,
    })),
  };

  const buttons = (
    <div className="mt-10 flex flex-wrap gap-3">
      <Button asChild size="lg">
        <Link href={`/${locale}/contact`}>{ui.quote} →</Link>
      </Button>
      <Button asChild size="lg" variant="ghost">
        <a href={whatsappLink(page.whatsappMsg)} target="_blank" rel="noreferrer">
          {ui.whatsapp} →
        </a>
      </Button>
    </div>
  );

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
              { name: crumbs.labelling, url: `${SITE}/${locale}${HUB}` },
              { name: page.name, url },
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
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema(page.faq)) }}
      />

      {/* ────── Header + intro ────── */}
      <section className="mx-auto max-w-[1600px] px-6 lg:px-12 pt-32 md:pt-40 pb-16">
        <nav
          aria-label={ui.breadcrumbLabel}
          className="font-mono text-[11px] uppercase tracking-[0.2em] text-[color:var(--color-steel)] mb-6"
        >
          <ol className="flex flex-wrap items-center gap-x-2">
            {[
              { label: crumbs.home, href: `/${locale}` },
              { label: crumbs.products, href: `/${locale}/products` },
              { label: crumbs.labelling, href: `/${locale}${HUB}` },
            ].map((c) => (
              <li key={c.href} className="flex items-center gap-2">
                <Link href={c.href} className={CRUMB_LINK}>
                  {c.label}
                </Link>
                <span aria-hidden="true">/</span>
              </li>
            ))}
            <li aria-current="page" className="text-[color:var(--color-paper)]">
              {page.name}
            </li>
          </ol>
        </nav>
        <div className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-6">
          — {ui.eyebrow}
        </div>
        <h1 className="font-display text-[clamp(2.25rem,6vw,5.5rem)] tracking-[-0.03em] leading-[1] max-w-5xl wrap-break-word">
          {page.h1}
        </h1>
        <div className="mt-10 max-w-3xl space-y-5 prose-editorial text-lg text-[color:var(--color-steel-soft)]">
          {page.intro.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        {buttons}
      </section>

      {/* ────── The machines, with photos ────── */}
      {machines.length > 0 && (
        <section id="machines" className={SECTION}>
          <h2 className={`${H2} max-w-3xl mb-10`}>{page.machinesHeading}</h2>
          <ul
            className={`grid grid-cols-1 sm:grid-cols-2 gap-px p-px ${machines.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}
          >
            {cards.map((m) => (
              // The border is on the card, so an unfilled last row stays empty.
              <li key={m.slug} className="shadow-[0_0_0_1px_var(--color-neutral-700)]">
                <Link
                  href={`/${locale}/products/${m.slug}`}
                  className="group flex h-full flex-col transition-colors hover:bg-[color:var(--color-neutral-800)]"
                >
                  <div className="relative aspect-[4/3] bg-[color:var(--color-neutral-800)]">
                    {m.image ? (
                      <Image
                        src={m.image}
                        // Decorative: the card's heading below already names the machine.
                        alt=""
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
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
                      {ui.viewMachine} →
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ────── What it labels, how it works, how to choose, what to send ────── */}
      {sections.map((section) => (
        <section key={section.h2} className={SECTION}>
          <div className="grid grid-cols-12 gap-6">
            <h2 className={`${H2} col-span-12 md:col-span-4`}>{section.h2}</h2>
            <div className="col-span-12 md:col-span-8 space-y-6 prose-editorial text-lg text-[color:var(--color-steel-soft)]">
              {section.body.map((block, i) => (
                <Block key={i} block={block} locale={locale} machines={catalogue} />
              ))}
            </div>
          </div>
        </section>
      ))}

      {/* ────── FAQ: native <details>, so the answers are in the HTML and match
             the FAQPage JSON-LD above. ────── */}
      <section id="faq" className={`${SECTION} scroll-mt-24`}>
        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-12 md:col-span-4">
            <div className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-4">
              — {ui.faqEyebrow}
            </div>
            <h2 className={H2}>{ui.faqHeading}</h2>
          </div>
          <div className="col-span-12 md:col-span-8 divide-y divide-[color:var(--color-neutral-700)] border-y border-[color:var(--color-neutral-700)]">
            {page.faq.map((item) => (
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
                <p className="mt-4 max-w-2xl leading-relaxed text-[color:var(--color-steel-soft)]">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ────── Guides and the other types ────── */}
      <section className={SECTION}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-14">
          {[
            {
              heading: ui.guidesHeading,
              links: guides.map((g) => ({ href: `/${locale}/guides/${g.slug}`, label: g.title })),
            },
            {
              heading: ui.otherTypesHeading,
              links: [
                ...otherTypes.map((p) => ({ href: `/${locale}${landingPath(p.slug)}`, label: p.name })),
                { href: `/${locale}${HUB}`, label: ui.allMachines },
              ],
            },
          ]
            .filter((list) => list.links.length > 0)
            .map((list) => (
              <div key={list.heading}>
                <h2 className="font-display text-2xl md:text-3xl tracking-[-0.02em] leading-[1.1] wrap-break-word">
                  {list.heading}
                </h2>
                <ul className="mt-6 border-t border-[color:var(--color-neutral-700)]">
                  {list.links.map((l) => (
                    <li key={l.href} className="border-b border-[color:var(--color-neutral-700)]">
                      <Link
                        href={l.href}
                        className="group flex items-baseline justify-between gap-4 py-4 hover:text-[color:var(--color-signal)] transition-colors"
                      >
                        <span className="min-w-0">{l.label}</span>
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
              </div>
            ))}
        </div>
      </section>

      {/* ────── CTA ────── */}
      <section className={`${SECTION} md:py-24`}>
        <h2 className="font-display text-3xl md:text-5xl tracking-[-0.02em] leading-[1.05] max-w-3xl wrap-break-word">
          {ui.ctaHeading}
        </h2>
        <p className="mt-6 max-w-2xl text-lg text-[color:var(--color-steel-soft)]">{ui.ctaBody}</p>
        {buttons}
      </section>
    </>
  );
}
