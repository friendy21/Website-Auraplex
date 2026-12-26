import Image from 'next/image';
import { href as localHref } from '@/components/content/rich-text';
import { notFoundMetadata } from '@/lib/not-found-metadata';
import { PlainLink as Link } from '@/lib/navigation';
import { notFound } from 'next/navigation';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { Reveal } from '@/components/motion/reveal';
import { Button } from '@/components/primitives/button';
import { articleSchema, articleTitle, breadcrumbSchema, buildMetadata, crumbLabels, ogLocale, SITE } from '@/lib/seo';
import { getNewsByDate, getNewsPost } from '@/lib/content/news';
import { RichText } from '@/components/content/rich-text';
import { localizeNewsPost, localizedNewsCategory } from '@/lib/news-i18n';

export async function generateStaticParams() {
  return (await getNewsByDate()).map((n) => ({ slug: n.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const raw = await getNewsPost(slug);
  if (!raw) return notFoundMetadata(locale);
  const post = localizeNewsPost(raw, locale);
  return buildMetadata({
    title: articleTitle(post.title),
    description: post.summary,
    path: `/${locale}/news/${slug}`,
    locale: ogLocale(locale),
    image: post.image,
    article: { publishedTime: post.date, modifiedTime: post.updatedAt },
  });
}

export default async function NewsArticlePage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('pages.news.article');
  const raw = await getNewsPost(slug);
  if (!raw) notFound();
  const post = localizeNewsPost(raw, locale);
  // A photo's description from the admin's Photos library, in this language
  // (English when the translation is empty).
  const altLocale = locale === 'ms' || locale === 'zh' ? locale : 'en';
  const photoAlt = (src: string) => post.photoAlt?.[src]?.[altLocale] || post.photoAlt?.[src]?.en;

  const formattedDate = new Date(post.date).toLocaleDateString(`${locale}-MY`, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const crumbs = crumbLabels(locale);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbSchema([
              { name: crumbs.home, url: `${SITE}/${locale}` },
              { name: crumbs.news, url: `${SITE}/${locale}/news` },
              { name: post.title, url: `${SITE}/${locale}/news/${slug}` },
            ]),
          ),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            articleSchema({
              title: post.title,
              description: post.summary,
              datePublished: post.date,
              dateModified: post.updatedAt,
              image: post.image ?? null,
              slug,
              locale,
            }),
          ),
        }}
      />
      {/* Hero image — full-bleed cover photo for the article */}
      {post.image && (
        <section className="pt-32">
          <Reveal variant="up">
            <div className="mx-auto max-w-[1600px] px-6 lg:px-12">
              <div className="relative aspect-[21/9] overflow-hidden border border-[color:var(--color-neutral-700)] bg-[color:var(--color-neutral-800)]">
                <Image
                  src={post.image}
                  // The post's own "Main photo description" wins over the photo's.
                  alt={post.imageAlt || photoAlt(post.image) || post.title}
                  fill
                  priority
                  fetchPriority="high"
                  sizes="100vw"
                  className="object-cover"
                />
              </div>
            </div>
          </Reveal>
        </section>
      )}

      <article
        className={`mx-auto max-w-3xl px-6 lg:px-12 pb-24 ${
          post.image ? 'pt-16' : 'pt-40'
        }`}
      >
        <Reveal variant="up">
          <div className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-6 flex items-center gap-3">
            <span className="h-px w-12 bg-[color:var(--color-signal)]" />
            {localizedNewsCategory(post.category, locale)} · {formattedDate}
          </div>
        </Reveal>

        <Reveal variant="up" delay={100}>
          <h1
            lang={post.englishFallback?.title ? 'en' : undefined}
            className="font-display text-[clamp(2.25rem,6vw,5rem)] tracking-[-0.03em] leading-[1] mb-12"
          >
            {post.title}
          </h1>
        </Reveal>

        <Reveal variant="up" delay={200}>
          <p
            lang={post.englishFallback?.summary ? 'en' : undefined}
            className="prose-editorial text-xl text-[color:var(--color-paper)] mb-16 leading-relaxed"
          >
            {post.summary}
          </p>
        </Reveal>

        <Reveal variant="up" delay={300}>
          <div
            lang={post.englishFallback?.body ? 'en' : undefined}
            className="space-y-8 prose-editorial text-[color:var(--color-steel-soft)]"
          >
            {post.rich ? (
              <RichText doc={post.rich} locale={locale} />
            ) : (
              post.body.map((para, i) => <p key={i}>{para}</p>)
            )}
          </div>
        </Reveal>

        {post.gallery && post.gallery.length > 0 && (
          <div className="mt-16 grid grid-cols-2 sm:grid-cols-3 gap-3">
            {post.gallery.map((src, i) => (
              <div
                key={src}
                className="relative aspect-square overflow-hidden border border-[color:var(--color-neutral-700)] bg-[color:var(--color-neutral-800)]"
              >
                <Image
                  src={src}
                  alt={photoAlt(src) || `${post.imageAlt ?? post.title} (${i + 2})`}
                  fill
                  sizes="(max-width: 640px) 50vw, 256px"
                  className="object-cover"
                />
              </div>
            ))}
          </div>
        )}

        {post.ctaHref && post.ctaLabel && (
          <Reveal variant="up" delay={400}>
            <div className="mt-16 pt-12 border-t border-[color:var(--color-neutral-700)]">
              <Button asChild size="lg">
                <Link href={localHref(post.ctaHref, locale)}>
                  {post.ctaLabel} →
                </Link>
              </Button>
            </div>
          </Reveal>
        )}
      </article>

      <section className="mx-auto max-w-3xl px-6 lg:px-12 pb-20 md:pb-32 border-t border-[color:var(--color-neutral-700)] pt-12">
        <Reveal variant="up">
          <Link
            href={`/${locale}/news`}
            className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--color-signal)] hover:text-[color:var(--color-paper)] transition-colors inline-flex min-h-11 items-center gap-2"
          >
            ← {t('back')}
          </Link>
        </Reveal>
      </section>
    </>
  );
}
