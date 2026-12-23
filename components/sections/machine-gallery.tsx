'use client';

import { Link } from '@/lib/navigation';
import Image from 'next/image';
import { useTranslations } from 'next-intl';

type Machine = { image: string; slug: string; name: string };

/**
 * The static, clickable machine gallery. It is what phones, low-power devices
 * and reduced-motion visitors see in place of the 3D flythrough: the same
 * machines, named, spaced and linked, in the rest of the homepage's style.
 *
 * It lives in its own file so the lazy wrapper can render it from the server
 * HTML on phones. Before, a phone saw an empty full-screen dark block below the
 * hero until the (never even needed) 3D chunk had loaded.
 */
export function MachineGallery({ machines }: { machines: Machine[] }) {
  const t = useTranslations('home.hyperscroll');

  if (!machines.length) return null;

  return (
    <section className="border-y border-[color:var(--color-neutral-700)] bg-[color:var(--color-ink)] text-[color:var(--color-paper)] py-24 lg:py-28">
      <div className="mx-auto max-w-[1600px] px-6 lg:px-12">
        <div className="mb-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-4 flex items-center gap-3">
              <span className="h-px w-12 bg-[color:var(--color-signal)]" />
              {t('eyebrow')}
            </div>
            <h2 className="font-display text-[clamp(2rem,5vw,4rem)] tracking-[-0.02em] leading-[1]">
              {t('heading')}
            </h2>
          </div>
          <Link
            href="/products"
            className="inline-flex min-h-11 items-center font-mono text-[11px] uppercase tracking-[0.2em] text-[color:var(--color-steel)] hover:text-[color:var(--color-signal)] transition self-start md:self-auto"
          >
            {t('browseAll')} →
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {machines.slice(0, 8).map((m, i) => (
            <Link
              key={m.slug}
              href={`/products/${m.slug}`}
              data-cursor="caliper"
              className="group relative flex flex-col overflow-hidden rounded-2xl border border-[color:var(--color-neutral-700)] bg-[color:var(--color-neutral-800)] transition-colors duration-300 hover:border-[color:var(--color-signal)]"
            >
              <div
                className="relative aspect-square"
                style={{
                  background:
                    'radial-gradient(120% 80% at 50% 0%, color-mix(in oklab, var(--color-signal) 12%, transparent), transparent 60%)',
                }}
              >
                <Image
                  src={m.image}
                  alt={m.name}
                  fill
                  sizes="(max-width: 768px) 50vw, 25vw"
                  className="object-contain p-6 transition-transform duration-500 group-hover:scale-[1.05]"
                />
                <span className="absolute top-3 left-3 font-mono text-[11px] text-[color:var(--color-steel)]">
                  {String(i + 1).padStart(2, '0')}
                </span>
              </div>
              <div className="border-t border-[color:var(--color-neutral-700)] p-4">
                <h3 className="font-display text-base leading-tight">{m.name}</h3>
                <span className="mt-2 inline-block font-mono text-[11px] uppercase tracking-[0.2em] text-[color:var(--color-steel)] group-hover:text-[color:var(--color-signal)] transition">
                  {t('view')} →
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
