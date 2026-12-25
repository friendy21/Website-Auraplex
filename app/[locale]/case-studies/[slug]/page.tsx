import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import NotFoundPage from '../../not-found';

type Props = { params: Promise<{ locale: string; slug: string }> };

// Cache Components needs one sample value at build time. The sample throws
// straight away, like every other slug.
const BUILD_SAMPLE = '__placeholder__';

export function generateStaticParams() {
  return [{ slug: BUILD_SAMPLE }];
}

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'notFound' });
  return {
    title: t('metaTitle'),
    robots: { index: false, follow: true },
    // No canonical or hreflang links: a 404 must not point at another page.
    alternates: null,
  };
}

/**
 * No field report is published yet, so every /case-studies/<slug> address is
 * a 404. It used to render a "coming soon" placeholder with a 200 for any
 * made-up slug (a soft 404, noindex with a canonical to /case-studies). When
 * the first real report exists, give this route a list of slugs and render
 * the report; until then it answers like app/[locale]/[...rest]/page.tsx.
 *
 * notFound() is thrown inside the Suspense boundary so the 404 status comes
 * with the branded not-found page already in the HTML.
 */
export default async function CaseStudyPage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  if (slug === BUILD_SAMPLE) notFound();

  return (
    <Suspense fallback={<NotFoundPage />}>
      <Missing />
    </Suspense>
  );
}

function Missing(): never {
  notFound();
}
