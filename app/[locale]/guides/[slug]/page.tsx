import Image from 'next/image';
import { notFoundMetadata } from '@/lib/not-found-metadata';
import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PlainLink as Link } from '@/lib/navigation';
import { Reveal } from '@/components/motion/reveal';
import { Button } from '@/components/primitives/button';
import { PageHud } from '@/components/layout/page-hud';
import {
  articleSchema,
  breadcrumbSchema,
  buildMetadata,
  crumbLabels,
  ogLocale,
  SITE,
} from '@/lib/seo';
import type { Machine } from '@/lib/catalog';
import { getMachine } from '@/lib/content/machines';
import { getGuide, getGuides } from '@/lib/content/guides';
import { RichText } from '@/components/content/rich-text';
import { localizeMachine } from '@/lib/catalog-i18n';
import { GUIDE_UI, guideLocale, localizeGuide, type GuideBlock } from '@/lib/guides';

/**
 * /[locale]/guides/[slug] — one evergreen labelling-machine article, ported
 * from the old auraplex.com.my "Labelling Machines" posts (see lib/guides.ts).
 */

export async function generateStaticParams() {
  return (await getGuides()).map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const raw = await getGuide(slug);
  if (!raw) return notFoundMetadata(locale);
  const g = localizeGuide(raw, locale);
  return buildMetadata({
    title: g.metaTitle,
    description: g.metaDescription,
    path: `/${locale}/guides/${slug}`,
    locale: ogLocale(locale),
    image: g.image,
    article: { publishedTime: g.date, modifiedTime: g.updatedAt },
  });
}

/** `**bold**` and `[label](/path)` → React nodes. Paths get the locale prefix. */
function inline(text: string, locale: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g);
  return parts.map((part, i) => {
    const bold = part.match(/^\*\*([^*]+)\*\*$/);
    if (bold) return <strong key={i} className="text-[color:var(--color-paper)] font-medium">{bold[1]}</strong>;
    const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (link) {
      const href = link[2].startsWith('/') ? `/${locale}${link[2]}` : link[2];
      return (
        <Link key={i} href={href}>
          {link[1]}
        </Link>
      );
    }
    return part;
  });
}

function Block({ block, locale }: { block: GuideBlock; locale: string }) {
  switch (block.type) {
    case 'h2':
      return (
        <h2 className="font-display text-2xl md:text-3xl tracking-[-0.02em] leading-[1.15] text-[color:var(--color-paper)] pt-6">
          {block.text}
        </h2>
      );
    case 'ol':
    case 'ul': {
      const List = block.type;
      return (
        <List className={`${block.type === 'ol' ? 'list-decimal' : 'list-disc'} pl-6 space-y-3 marker:text-[color:var(--color-signal)]`}>
          {block.items.map((item, i) => (
            <li key={i}>{inline(item, locale)}</li>
          ))}
        </List>
      );
    }
    default:
      return <p>{inline(block.text, locale)}</p>;
  }
}

export default async function GuidePage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const raw = await getGuide(slug);
  if (!raw) notFound();
  const g = localizeGuide(raw, locale);
  const ui = GUIDE_UI[guideLocale(locale)];
  // A photo's description from the admin's Photos library, in this language
  // (English when the translation is empty).
  const photoAlt = (src: string) => g.photoAlt?.[src]?.[guideLocale(locale)] || g.photoAlt?.[src]?.en;
  const crumbs = crumbLabels(locale);
  const tc = await getTranslations('common');

  const machines = (await Promise.all(g.machines.map((s) => getMachine(s))))
    .filter((m): m is Machine => Boolean(m))
    .map((m) => localizeMachine(m, locale));
  const others = (await getGuides()).filter((o) => o.slug !== slug).map((o) => localizeGuide(o, locale));

  const formattedDate = new Date(g.date).toLocaleDateString(`${locale}-MY`, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <>
      <PageHud sector="GUIDES" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            articleSchema({
              title: g.title,
              description: g.metaDescription,
              datePublished: g.date,
              dateModified: g.updatedAt,
              image: g.image,
              slug,
              locale,
              section: 'guides',
            }),
          ),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbSchema([
              { name: crumbs.home, url: `${SITE}/${locale}` },
              { name: ui.crumb, url: `${SITE}/${locale}/guides` },
              { name: g.title, url: `${SITE}/${locale}/guides/${slug}` },
            ]),
          ),
        }}
      />

      <article className="mx-auto max-w-3xl px-6 lg:px-12 pt-32 md:pt-40 pb-16">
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
              <Link href={`/${locale}/guides`} className="inline-flex min-h-6 items-center pointer-coarse:min-h-11 hover:text-[color:var(--color-signal)] transition-colors">
                {ui.crumb}
              </Link>
              <span aria-hidden="true">/</span>
            </li>
            <li aria-current="page" className="text-[color:var(--color-paper)] line-clamp-1">
              {g.title}
            </li>
          </ol>
        </nav>

        <Reveal variant="up">
          <div className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-6 flex items-center gap-3">
            <span className="h-px w-12 bg-[color:var(--color-signal)]" />
            {ui.eyebrow} · <time dateTime={g.date}>{formattedDate}</time>
          </div>
        </Reveal>

        <Reveal variant="up" delay={100}>
          <h1 className="font-display text-[clamp(2.25rem,5.5vw,4.25rem)] tracking-[-0.03em] leading-[1.02] mb-10">
            {g.title}
          </h1>
        </Reveal>

        <Reveal variant="up" delay={200}>
          <p className="prose-editorial text-xl text-[color:var(--color-paper)] mb-12 leading-relaxed">
            {g.summary}
          </p>
        </Reveal>

        {/* Machine renders are on white — keep them on a white panel so they
            read the same on the dark theme. */}
        <div className="relative aspect-[16/10] overflow-hidden border border-[color:var(--color-neutral-700)] bg-white mb-14">
          <Image
            src={g.image}
            alt={g.imageAlt || photoAlt(g.image) || g.title}
            fill
            priority
            fetchPriority="high"
            sizes="(max-width: 768px) 100vw, 768px"
            className="object-contain p-4"
          />
        </div>

        <div className="space-y-6 prose-editorial text-lg text-[color:var(--color-steel-soft)]">
          {g.rich ? (
            <RichText doc={g.rich} locale={locale} />
          ) : (
            g.body.map((block, i) => <Block key={i} block={block} locale={locale} />)
          )}
        </div>

        {g.gallery && g.gallery.length > 0 && (
          <div className="mt-14 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {g.gallery.map((src, i) => (
              <div
                key={src}
                className="relative aspect-[16/10] overflow-hidden border border-[color:var(--color-neutral-700)] bg-white"
              >
                <Image
                  src={src}
                  alt={photoAlt(src) || `${g.imageAlt} (${i + 2})`}
                  fill
                  sizes="(max-width: 640px) 100vw, 384px"
                  className="object-contain p-3"
                />
              </div>
            ))}
          </div>
        )}

        <div className="mt-14 pt-10 border-t border-[color:var(--color-neutral-700)] flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href={`/${locale}/products/labelling-machines`}>{ui.allMachines} →</Link>
          </Button>
          <Button asChild size="lg" variant="ghost">
            <Link href={`/${locale}/contact`}>{ui.talk} →</Link>
          </Button>
        </div>
      </article>

      {/* Related machines — the catalogue pages this guide is about. */}
      {machines.length > 0 && (
        <section className="mx-auto max-w-[1600px] px-6 lg:px-12 py-16 border-t border-[color:var(--color-neutral-700)]">
          <h2 className="font-display text-3xl md:text-4xl tracking-[-0.02em] leading-[1.05] mb-10">
            {ui.related}
          </h2>
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[color:var(--color-neutral-700)] border border-[color:var(--color-neutral-700)]">
            {machines.map((m) => (
              <li key={m.slug} className="bg-[color:var(--color-ink)]">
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
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                        className="object-contain p-6 transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    ) : null}
                  </div>
                  <div className="flex flex-1 flex-col p-6">
                    <h3 className="font-display text-xl tracking-[-0.01em] leading-tight">{m.name}</h3>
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

      {/* Other guides — keeps the set interlinked. */}
      <section className="mx-auto max-w-[1600px] px-6 lg:px-12 py-16 border-t border-[color:var(--color-neutral-700)]">
        <h2 className="font-display text-3xl md:text-4xl tracking-[-0.02em] leading-[1.05] mb-8">
          {ui.more}
        </h2>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-12 divide-y divide-[color:var(--color-neutral-700)] md:divide-y-0">
          {others.map((o) => (
            <li key={o.slug} className="md:border-b md:border-[color:var(--color-neutral-700)]">
              <Link
                href={`/${locale}/guides/${o.slug}`}
                className="group flex items-baseline justify-between gap-6 py-4 hover:text-[color:var(--color-signal)] transition-colors"
              >
                <span className="text-lg">{o.title}</span>
                <span aria-hidden="true" className="font-mono text-[color:var(--color-signal)] transition-transform group-hover:translate-x-1">
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-10">
          <Link
            href={`/${locale}/guides`}
            className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--color-signal)] hover:text-[color:var(--color-paper)] transition-colors inline-flex min-h-11 items-center gap-2"
          >
            ← {ui.back}
          </Link>
        </div>
      </section>
    </>
  );
}
