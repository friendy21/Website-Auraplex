import { getTranslations } from 'next-intl/server';
import { getBusinessDetails } from '@/lib/content/settings';

/**
 * The privacy policy and terms of use are published in English only: they are
 * legal texts, and a translation needs the company's legal sign-off before it
 * can stand beside them. On the Malay and Chinese versions of the pages this
 * says so in the visitor's own language, so the English text below isn't a
 * surprise, and points to a person who can help.
 */
export async function LegalLanguageNotice({ locale }: { locale: string }) {
  if (locale === 'en') return null;
  const t = await getTranslations({ locale, namespace: 'legal' });
  const { email } = await getBusinessDetails();
  return (
    <aside
      lang={locale}
      className="border border-[color:var(--color-neutral-700)] bg-[color:var(--color-neutral-800)]/60 p-6 mb-12"
    >
      <p className="prose-editorial text-[color:var(--color-paper)]">
        {t('englishOnly')}{' '}
        <a href={`mailto:${email}`} className="underline underline-offset-4 hover:text-[color:var(--color-signal)]">
          {email}
        </a>
      </p>
    </aside>
  );
}
