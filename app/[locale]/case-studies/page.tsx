import Image from 'next/image';
import { PlainLink as Link } from '@/lib/navigation';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { Reveal } from '@/components/motion/reveal';
import { Button } from '@/components/primitives/button';
import { ProofRail } from '@/components/sections/proof-rail';
import { ClientLogoWall } from '@/components/sections/client-logo-wall';
import { buildMetadata, localizedMeta, ogLocale } from '@/lib/seo';
import { getNewsByDate } from '@/lib/content/news';
import { localizeNewsPosts } from '@/lib/news-i18n';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const meta = localizedMeta('caseStudies', locale);
  return buildMetadata({
    title: meta.title,
    description: meta.description,
    path: `/${locale}/case-studies`,
    locale: ogLocale(locale),
    // Still a placeholder: no field report is published (decision D6). Keep it
    // out of the index until the first real report goes live. The canonical
    // stays on this page itself.
    noindex: true,
  });
}

export default async function CaseStudiesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('pages.caseStudies');
  const tAbout = await getTranslations('pages.about');
  const tNews = await getTranslations('pages.news');
  // Milestones are the news posts themselves (the award has its own section
  // above), so titles, dates and photos match /news in every language.
  const milestones = localizeNewsPosts(await getNewsByDate(), locale).filter(
    (p) => p.category !== 'Award' && p.image,
  );

  return (
    <>
      <section className="mx-auto max-w-[1600px] px-6 lg:px-12 pt-40 pb-24">
        <Reveal variant="up">
          <div className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-6 flex items-center gap-3">
            <span className="h-px w-12 bg-[color:var(--color-signal)]" />
            {t('eyebrow')}
          </div>
          {/* 12.5vw: below 384px, 3rem is wider than the screen for "photographed." */}
          <h1 className="font-display text-[clamp(min(3rem,12.5vw),9vw,8rem)] tracking-[-0.03em] leading-[0.92] max-w-5xl">
            {t('h1Line1')}
            <br />
            <span className="text-[color:var(--color-signal)]">
              {t('h1Line2')}
            </span>
          </h1>
        </Reveal>

        <Reveal variant="up" delay={120}>
          <p className="mt-12 max-w-2xl prose-editorial text-[color:var(--color-steel-soft)] text-xl">
            {t('subtitle')}
          </p>
        </Reveal>
      </section>

      <ProofRail />

      {/* ── REAL RECOGNITION (leads the page — the actual win) ── */}
      <section className="mx-auto max-w-[1600px] px-6 lg:px-12 py-20 md:py-32">
        {/* No column gap below lg: eleven 2rem gaps alone are 352px, wider than a phone. */}
        <div className="grid grid-cols-12 gap-x-0 gap-y-8 lg:gap-x-8 items-center">
          <Reveal variant="up" className="col-span-12 lg:col-span-6">
            <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-6">
              — {t('recognition.eyebrow')}
            </div>
            <h2 className="font-display text-[clamp(2.5rem,6vw,5.5rem)] tracking-[-0.03em] leading-[0.92]">
              {t('recognition.h2Line1')}
              <br />
              <span className="text-[color:var(--color-signal)]">{t('recognition.h2Line2')}</span>
            </h2>
            <p className="mt-8 prose-editorial text-[color:var(--color-steel-soft)] max-w-xl">
              {t('recognition.body')}
            </p>
            <div className="mt-6 font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-steel)]">
              {t('recognition.date')}
            </div>
          </Reveal>
          <Reveal variant="up" delay={120} className="col-span-12 lg:col-span-6">
            <div className="relative aspect-[4/3] overflow-hidden border border-[color:var(--color-neutral-700)] bg-[color:var(--color-neutral-800)]">
              <Image
                src="/exhibitions/mimf-2024.jpg"
                alt={t('recognition.alt')}
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
            </div>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-[1600px] px-6 lg:px-12 py-16 border-y border-[color:var(--color-neutral-700)]">
        {/* Same rule as above: no column gap on phones (eleven gaps of 1.5rem
            nearly fill a 320px screen on their own). */}
        <div className="grid grid-cols-12 gap-x-0 gap-y-6 md:gap-x-6 items-end">
          <Reveal variant="up" className="col-span-12 md:col-span-4">
            <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-steel)] mb-3">
              {t('divider.issueLabel')}
            </div>
            <div className="font-display text-3xl tracking-[-0.01em]">
              {t('divider.issueValue')}
            </div>
          </Reveal>
          <Reveal variant="up" delay={80} className="col-span-12 md:col-span-4">
            <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-steel)] mb-3">
              {t('divider.subjectLabel')}
            </div>
            <div className="font-display text-3xl tracking-[-0.01em]">
              {t('divider.subjectValue')}
            </div>
          </Reveal>
          <Reveal
            variant="up"
            delay={160}
            className="col-span-12 md:col-span-4"
          >
            <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-steel)] mb-3">
              {t('divider.filedLabel')}
            </div>
            <div className="font-display text-3xl tracking-[-0.01em]">
              {t('divider.filedValue')}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── REAL MILESTONES TIMELINE ── */}
      <section className="border-t border-[color:var(--color-neutral-700)] mx-auto max-w-[1600px] px-6 lg:px-12 py-20 md:py-32">
        <Reveal variant="up">
          <div className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-4">
            — {t('milestonesEyebrow')}
          </div>
          <h2 className="font-display text-[clamp(2rem,5vw,4.5rem)] tracking-[-0.02em] leading-[1] mb-16">
            {t('milestonesHeading')}
          </h2>
        </Reveal>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {milestones.map((m, i) => (
            <Reveal key={m.slug} variant="up" delay={(i % 3) * 80}>
              <Link
                href={`/${locale}/news/${m.slug}`}
                className="group flex h-full flex-col border border-[color:var(--color-neutral-700)] bg-[color:var(--color-neutral-800)] overflow-hidden transition-colors hover:border-[color:var(--color-signal)] focus-visible:border-[color:var(--color-signal)]"
              >
                <div className="relative aspect-[16/10] overflow-hidden">
                  <Image
                    src={m.image as string}
                    alt={m.imageAlt ?? m.title}
                    fill
                    sizes="(max-width: 1024px) 100vw, 33vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <time
                    dateTime={m.date}
                    className="absolute bottom-3 left-3 font-mono text-[11px] uppercase tracking-[0.25em] text-[color:var(--color-paper)] bg-[color:var(--color-ink)]/70 backdrop-blur-sm px-2 py-1"
                  >
                    {new Date(m.date).toLocaleDateString(`${locale}-MY`, {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </time>
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <h3 className="font-display text-xl tracking-[-0.01em] leading-snug mb-2 group-hover:text-[color:var(--color-signal)] transition-colors">
                    {m.title}
                  </h3>
                  <p className="text-sm text-[color:var(--color-steel-soft)] leading-relaxed">
                    {m.summary}
                  </p>
                  <span className="mt-auto pt-4 font-mono text-xs uppercase tracking-[0.2em] text-[color:var(--color-signal)]">
                    {tNews('readMore')} →
                  </span>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Client wall — proof consolidated onto the hub (also on About). */}
      <ClientLogoWall
        eyebrow={tAbout('trustedBy.eyebrow')}
        footnote={tAbout('trustedBy.footnote')}
      />

      <section className="mx-auto max-w-3xl px-6 lg:px-12 py-20 md:py-32 text-center">
        <Reveal variant="up">
          <h2 className="font-display text-[clamp(2rem,5vw,4rem)] tracking-[-0.02em] leading-[1.05]">
            {t('cta.h2')}
          </h2>
          <p className="mt-6 prose-editorial text-[color:var(--color-steel-soft)] max-w-xl mx-auto">
            {t('cta.body')}
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-4">
            <Button asChild size="lg">
              <Link href={`/${locale}/contact`}>{t('cta.primary')} →</Link>
            </Button>
            <Button asChild size="lg" variant="ghost">
              <Link href={`/${locale}/2026`}>{t('cta.secondary')} →</Link>
            </Button>
          </div>
        </Reveal>
      </section>
    </>
  );
}
