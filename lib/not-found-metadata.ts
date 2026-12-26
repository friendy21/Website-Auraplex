import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

/**
 * Metadata for an address that renders the branded 404. Uses the localized
 * "not found" title, keeps the page out of the index, and drops the layout's
 * canonical and hreflang links: those name the home page, which must not be
 * tied to a noindex address.
 */
export async function notFoundMetadata(locale: string): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'notFound' });
  return {
    title: t('metaTitle'),
    robots: { index: false, follow: true },
    alternates: null,
  };
}
