import { setRequestLocale, getTranslations } from 'next-intl/server';
import { buildMetadata, localizedMeta, ogLocale } from '@/lib/seo';
import type { Category } from '@/lib/catalog';
import { getCategoryCounts, getMachines, getMachinesWithCover } from '@/lib/content/machines';
import { localizeMachines, localizedCategoryLabel } from '@/lib/catalog-i18n';
import { HeroCinematic } from '@/components/sections/hero-cinematic';
import { LiveDataTicker } from '@/components/sections/live-data-ticker';
import { WhatWeMake, type Family } from '@/components/sections/what-we-make';
import { FaqSection } from '@/components/sections/faq-section';
import { CloserSection } from '@/components/sections/closer-section';
import { ScrollDrawLine } from '@/components/motion/scroll-draw-line';
import { MachineHyperscrollLazy } from '@/components/sections/machine-hyperscroll-lazy';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const { title, description } = localizedMeta('home', locale);
  return buildMetadata({
    title,
    description,
    locale: ogLocale(locale),
    path: `/${locale}`,
  });
}

export default async function Home({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('home');
  const tc = await getTranslations('common');

  const counts = await getCategoryCounts();
  const allMachines = await getMachines();
  const repImage = (cat: Category) =>
    allMachines.find((m) => m.category === cat && m.image)?.image ?? null;

  // Real machines (with cover art) for the Hyperscroll flythrough.
  const flythrough = localizeMachines(await getMachinesWithCover(), locale).map((m) => ({
    image: m.image as string,
    slug: m.slug,
    name: m.name,
  }));

  const families: Family[] = (['labelling', 'packaging', 'automation'] as Category[]).map(
    (key) => ({
      key,
      label: localizedCategoryLabel(key, locale),
      countLabel: counts[key] > 0 ? tc('machinesCount', { n: counts[key] }) : null,
      viewLabel: t('whatWeMake.viewLabel', { n: counts[key] }),
      summary: t(`familySummaries.${key}`),
      image: repImage(key),
    }),
  );

  /* ──────────────────────────────────────────────────────────────────
   * HOME ARC — "Edit to one signature". Five deliberate beats built around
   * the MachineHyperscroll flythrough as THE moment:
   *
   *   1. Overture — the PageLoader (staged brand entrance, global)
   *   2. Hero     — bespoke tunnel that flows straight INTO the flythrough
   *   3. SIGNATURE — MachineHyperscroll (3D machine dive) — the centrepiece
   *   4. Proof    — LiveDataTicker → WhatWeMake (numbers, then the families)
   *   5. Closer   — FAQ → the invitation
   *
   * Demoted OFF the homepage to keep the arc undiluted (re-homed, not
   * deleted): MachineAccordion → /products, ValuePropGrid → /about,
   * TestimonialMarquee → /about, OutlineMarquee removed so hero → Hyperscroll
   * is one continuous dive.
   * ────────────────────────────────────────────────────────────────── */
  return (
    <>
      {/* Beat 2 — hero flows into the flythrough with no interruption. */}
      <HeroCinematic />

      {/* Beat 3 — THE signature: scroll-driven 3D flythrough of real machines. */}
      <MachineHyperscrollLazy machines={flythrough} />

      {/* Beats 4–5 — proof then invitation. The cerulean rope threads this
          block; Closer stays outside so the line never reaches the finale. */}
      <ScrollDrawLine>
        {/* Never "0 machines": without a catalogue the strip has no count. */}
        {counts.all > 0 && (
          <LiveDataTicker
            machines={counts.all}
            families={3}
            since={2021}
            recognition="MIMF '24"
          />
        )}
        <WhatWeMake
          families={families}
          eyebrow={t('whatWeMake.eyebrow')}
          headingLine1={t('whatWeMake.headingLine1')}
          headingLine2={t('whatWeMake.headingLine2')}
        />
        <FaqSection />
      </ScrollDrawLine>
      <CloserSection />
    </>
  );
}
