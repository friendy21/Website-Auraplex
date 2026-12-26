import Image from 'next/image';
import { companyAddressLine, getBusinessDetails } from '@/lib/content/settings';
import { Link } from '@/lib/navigation';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { Reveal } from '@/components/motion/reveal';
import { KineticReveal } from '@/components/motion/kinetic-reveal';
import { AboutGallery } from '@/components/sections/about-gallery';
import { ClientLogoWall } from '@/components/sections/client-logo-wall';
import { ValuePropGrid } from '@/components/sections/value-prop-grid';
import { TestimonialMarquee } from '@/components/sections/testimonial-marquee';
import { PageHud } from '@/components/layout/page-hud';
import { Button } from '@/components/primitives/button';
import { buildMetadata, localizedMeta, ogLocale } from '@/lib/seo';
import { getFeaturedMachines, getMachines } from '@/lib/content/machines';
import { localizeMachine } from '@/lib/catalog-i18n';
import { whatsappLink } from '@/lib/utils';
import { youtubeId } from '@/lib/youtube';
import { YouTubeFacade } from '@/components/sections/youtube-facade';
import { ABOUT_BUILD_VIDEO_URL as BUILD_VIDEO_URL } from '@/lib/video-meta';
import { videoObjectSchemas } from '@/lib/seo';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const meta = localizedMeta('about', locale);
  return buildMetadata({
    title: meta.title,
    description: meta.description,
    path: `/${locale}/about`,
    locale: ogLocale(locale),
  });
}

export default async function AboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('pages.about');
  const tCommon = await getTranslations('common');
  const business = await getBusinessDetails();
  const DISCIPLINES = tCommon.raw('disciplines') as {
    role: string;
    focus: string;
  }[];

  const MACHINES = await getMachines();
  const featured = await getFeaturedMachines();
  // Count from the catalogue itself. The old "photographed" stat counted every
  // machine with a cover image, and the covers are renders, not photographs.
  const labelling = MACHINES.filter((m) => m.category === 'labelling').length;
  const buildVideoId = youtubeId(BUILD_VIDEO_URL);
  // Flagship (featured) machines first, then the rest of the catalogue, each
  // appearing once. Every tile links to its own product page.
  const galleryMachines = [...featured, ...MACHINES]
    .filter((m, i, all) => m.image && all.findIndex((x) => x.id === m.id) === i)
    .slice(0, 6);

  return (
    <>
      <PageHud sector="COMPANY" />
      <section className="relative min-h-[80dvh] w-full overflow-hidden bg-[color:var(--color-ink)] flex items-end">
        <div
          className="absolute inset-0 grid grid-cols-4 grid-rows-3 opacity-45"
          aria-hidden="true"
        >
          {featured
            .concat(featured)
            .concat(featured)
            .slice(0, 12)
            .map((m, i) =>
              m.image ? (
                <div key={`${m.id}-${i}`} className="relative overflow-hidden">
                  <Image
                    src={m.image}
                    alt=""
                    fill
                    sizes="25vw"
                    className="object-cover"
                  />
                </div>
              ) : (
                <div
                  key={`empty-${i}`}
                  className="bg-[color:var(--color-neutral-800)]"
                />
              ),
            )}
        </div>

        <div className="absolute inset-0 bg-gradient-to-t from-[color:var(--color-ink)] via-[color:var(--color-ink)]/80 to-[color:var(--color-ink)]/35" />

        <div className="relative z-10 mx-auto max-w-[1600px] w-full px-6 lg:px-12 pb-20 pt-40">
          <Reveal variant="up" immediate>
            <div className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-6">
              — {t('eyebrow')}
            </div>
            <KineticReveal
              as="h1"
              immediate
              className="font-display text-[clamp(3rem,9vw,8rem)] tracking-[-0.03em] leading-[0.92] max-w-5xl"
            >
              {t('h1Line1')}{locale === 'zh' ? '' : ' '}{t('h1Line2')}
            </KineticReveal>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-6 lg:px-12 py-20 md:py-32 prose-editorial text-[color:var(--color-steel-soft)] text-lg space-y-6">
        <Reveal variant="up">
          <p>{t('p1')}</p>
        </Reveal>
        <Reveal variant="up" delay={80}>
          <p>{t('p2')}</p>
        </Reveal>
        <Reveal variant="up" delay={160}>
          <p>{t('p3')}</p>
        </Reveal>
      </section>

      {/* ────── MACHINE GALLERY (scroll-reveal, dark band) ────── */}
      <AboutGallery
        eyebrow={t('gallery.eyebrow')}
        heading={t('gallery.heading')}
        sub={t('gallery.sub')}
        items={galleryMachines.map((m) => ({
          src: m.image as string,
          alt: localizeMachine(m, locale).name,
          href: `/products/${m.slug}`,
        }))}
        viewAll={{ href: '/products', label: t('gallery.viewAll') }}
      />

      {/* ────── BUILD VIDEO (static gallery → moving footage → stats) ──────
          Rendered only when BUILD_VIDEO_URL parses to a YouTube id, so a
          typo or empty value just hides the section instead of breaking the
          page. A click-to-play facade: the player (and its cookies) loads only
          when a visitor presses play. */}
      {buildVideoId && (
        <section className="mx-auto max-w-[1600px] px-6 lg:px-12 py-24 border-t border-[color:var(--color-neutral-700)]">
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(videoObjectSchemas([BUILD_VIDEO_URL])),
            }}
          />
          <Reveal variant="up">
            <div className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-6">
              — {t('build.eyebrow')}
            </div>
            <h2 className="font-display text-3xl md:text-4xl tracking-[-0.02em] mb-8">
              {t('build.heading')}
            </h2>
          </Reveal>
          <Reveal variant="up" delay={120}>
            <YouTubeFacade
              videoId={buildVideoId}
              iframeTitle={t('build.iframeTitle')}
              playLabel={t('build.play')}
            />
          </Reveal>
        </section>
      )}

      <section className="mx-auto max-w-[1600px] px-6 lg:px-12 py-24 border-y border-[color:var(--color-neutral-700)]">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          <Stat n={String(MACHINES.length)} l={t('stat.catalog')} />
          <Stat n={String(labelling)} l={t('stat.labelling')} />
          <Stat n="3" l={t('stat.families')} />
          <Stat n="6" l={t('stat.disciplines')} />
        </div>
      </section>

      {/* ────── TRUSTED BY (shared component, also on the proof hub) ────── */}
      <ClientLogoWall
        eyebrow={t('trustedBy.eyebrow')}
        footnote={t('trustedBy.footnote')}
      />

      <section className="mx-auto max-w-[1600px] px-6 lg:px-12 py-20 md:py-32">
        <div className="grid grid-cols-12 gap-6 mb-16">
          <Reveal variant="up" className="col-span-12 md:col-span-3">
            <div className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-4">
              — {t('disciplines.eyebrow')}
            </div>
          </Reveal>
          <Reveal variant="up" delay={100} className="col-span-12 md:col-span-9">
            <h2 className="font-display text-[clamp(2rem,5vw,4.5rem)] tracking-[-0.02em] leading-[1]">
              {t('disciplines.h2Line1')}
              <br />
              {t('disciplines.h2Line2')}
            </h2>
          </Reveal>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-[color:var(--color-neutral-700)] border border-[color:var(--color-neutral-700)]">
          {DISCIPLINES.map((d, i) => (
            <Reveal
              key={i}
              variant="up"
              delay={i * 80}
              className="bg-[color:var(--color-ink)] p-10 md:p-12"
            >
              <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-neutral-400)] mb-4">
                0{i + 1}
              </div>
              <h3 className="font-display text-3xl tracking-[-0.01em] mb-3">
                {d.role}
              </h3>
              <p className="text-sm text-[color:var(--color-steel-soft)] leading-relaxed">
                {d.focus}
              </p>
            </Reveal>
          ))}
        </div>
      </section>

      <section
        id="tour"
        className="mx-auto max-w-[1600px] px-6 lg:px-12 py-20 md:py-32 border-t border-[color:var(--color-neutral-700)]"
      >
        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-12 md:col-span-5">
            <Reveal variant="up">
              <div className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-4">
                — {t('tour.eyebrow')}
              </div>
              <h2 className="font-display text-4xl md:text-5xl tracking-[-0.02em] leading-[1.05]">
                {t('tour.h2')}
              </h2>
            </Reveal>
          </div>
          <Reveal
            variant="up"
            delay={120}
            className="col-span-12 md:col-span-6 md:col-start-7 prose-editorial text-[color:var(--color-steel-soft)]"
          >
            <p>{t('tour.body')}</p>
            <p className="mt-6 font-mono text-sm uppercase tracking-widest text-[color:var(--color-paper)]">
              {companyAddressLine(business)}
            </p>

            <div className="mt-10 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/contact">{t('tour.book')} →</Link>
              </Button>
              <Button asChild size="lg" variant="ghost">
                <a
                  href={whatsappLink(t('tour.whatsappMsg'))}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t('tour.whatsapp')} →
                </a>
              </Button>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── Why Auraplex (re-homed from the homepage during the "one
             signature" edit) ── */}
      <ValuePropGrid />

      {/* ── Recognition from the floor ── */}
      <TestimonialMarquee />
    </>
  );
}

function Stat({ n, l }: { n: string; l: string }) {
  return (
    <Reveal variant="up">
      <div className="font-display text-4xl md:text-6xl text-[color:var(--color-signal)] tracking-[-0.02em]">
        {n}
      </div>
      <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-[color:var(--color-steel)] mt-3">
        {l}
      </div>
    </Reveal>
  );
}
