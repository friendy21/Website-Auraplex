import Image from 'next/image';
import { Link } from '@/lib/navigation';
import { Reveal } from '@/components/motion/reveal';

// `href` is the machine's own product page (locale-aware, no prefix needed).
type Item = { src: string; alt: string; href: string };
type Props = {
  items: Item[];
  eyebrow: string;
  heading: string;
  sub?: string;
  viewAll?: { href: string; label: string };
};

/**
 * AboutGallery — a spacious editorial grid of machine photography that reveals
 * with a staggered scroll-in (Motion useInView via <Reveal>, which is the
 * codebase's reliable scroll-reveal primitive). Replaces the fan-out card
 * cluster, which overlapped at rest ("cramped") and depended on a finicky
 * scroll-scrub. Proper spacing, no overlap, object-contain so machines are
 * never cropped.
 *
 * Every tile links to that machine's product page, and the machine's name is
 * always visible under the photo (it used to appear only on mouse hover, so
 * phone visitors saw unlabelled, unclickable photos).
 */
export function AboutGallery({ items, eyebrow, heading, sub, viewAll }: Props) {
  if (!items.length) return null;

  return (
    <section className="border-y border-[color:var(--color-neutral-700)] bg-[color:var(--color-ink)] text-[color:var(--color-paper)] py-24 lg:py-32">
      <div className="mx-auto max-w-[1600px] px-6 lg:px-12">
        <Reveal variant="up">
          <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-5">
            — {eyebrow}
          </div>
          <h2 className="font-display text-[clamp(2rem,5vw,4.5rem)] tracking-[-0.02em] leading-[1]">
            {heading}
          </h2>
          {sub && (
            <p className="mt-6 max-w-xl prose-editorial text-[color:var(--color-steel-soft)]">
              {sub}
            </p>
          )}
        </Reveal>

        <div className="mt-14 grid grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
          {items.map((it, i) => (
            <Reveal key={i} variant="up" delay={(i % 3) * 90}>
              <Link
                href={it.href}
                className="group flex h-full flex-col overflow-hidden rounded-xl border border-[color:var(--color-neutral-700)] bg-[color:var(--color-neutral-800)] transition-colors hover:border-[color:var(--color-signal)] focus-visible:border-[color:var(--color-signal)]"
              >
                <div className="relative aspect-[4/3]">
                  <Image
                    src={it.src}
                    alt={it.alt}
                    fill
                    sizes="(max-width: 1024px) 50vw, 33vw"
                    className="object-contain p-5 transition-transform duration-700 ease-out group-hover:scale-[1.06]"
                  />
                </div>
                {/* Name sits BELOW the photo, always visible. Overlaying it hid the
                    machine on phones, where a tile is ~160px wide and the name wraps
                    to four lines. The image alt already names the link. */}
                <span
                  aria-hidden="true"
                  className="flex flex-1 items-start justify-between gap-3 border-t border-[color:var(--color-neutral-700)] px-3 py-3 font-mono text-[11px] uppercase leading-snug tracking-[0.15em] text-[color:var(--color-steel-soft)] transition-colors group-hover:text-[color:var(--color-paper)]"
                >
                  <span>{it.alt}</span>
                  <span className="shrink-0 text-[color:var(--color-signal)]">→</span>
                </span>
              </Link>
            </Reveal>
          ))}
        </div>

        {viewAll && (
          <div className="mt-10">
            <Link
              href={viewAll.href}
              className="inline-flex min-h-11 items-center font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--color-signal)] transition-colors hover:text-[color:var(--color-paper)]"
            >
              {viewAll.label} →
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
