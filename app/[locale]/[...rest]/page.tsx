import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import NotFoundPage from '../not-found';

type Props = { params: Promise<{ locale: string; rest: string[] }> };

// Cache Components needs one sample value at build time. The sample throws
// straight away, so its HTML has no content for Pagefind to index.
const BUILD_SAMPLE = '__placeholder__';

export function generateStaticParams() {
  return [{ rest: [BUILD_SAMPLE] }];
}

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'notFound' });
  return {
    title: t('metaTitle'),
    robots: { index: false, follow: true },
    // Drop the layout's canonical and hreflang links: they name the home page,
    // which must not be tied to a noindex address.
    alternates: null,
  };
}

/**
 * Every address under a locale that no other route claims. Without this page
 * an unknown URL never reaches app/[locale]/not-found.tsx: Next answers with
 * its bare built-in 404, outside the locale layout, with no header or language.
 *
 * notFound() is thrown inside the Suspense boundary on purpose. Thrown outside
 * it, Next sends the 404 status with an empty document that only fills in once
 * JavaScript runs. Inside it, the status is still 404 and the fallback, which
 * is the same page, is already in the HTML.
 */
export default async function UnmatchedPage({ params }: Props) {
  const { locale, rest } = await params;
  setRequestLocale(locale);
  if (rest[0] === BUILD_SAMPLE) notFound();

  return (
    <Suspense fallback={<NotFoundPage />}>
      <Missing />
    </Suspense>
  );
}

function Missing(): never {
  notFound();
}
