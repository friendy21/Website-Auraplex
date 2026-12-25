'use client';

import { useEffect, useState } from 'react';
import { Link, PlainLink } from '@/lib/navigation';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Phone } from 'lucide-react';
import { useMachineName } from './whatsapp-button';
import { BUILT_IN_BUSINESS, telHref } from '@/lib/content/business';
import { cn } from '@/lib/utils';

/** True while any element matching `selector` is on screen. Looked up again on each page. */
function useOnScreen(selector: string, pathname: string): boolean {
  const [onScreen, setOnScreen] = useState(false);
  useEffect(() => {
    const showing = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) showing.add(entry.target);
        else showing.delete(entry.target);
      }
      setOnScreen(showing.size > 0);
    });
    document.querySelectorAll(selector).forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [selector, pathname]);
  return onScreen;
}

/**
 * Floating "Get a quote" — appears once the user scrolls past the hero
 * and stacks ABOVE the WhatsAppButton so the two don't fight for the
 * bottom-right corner.
 *
 * Hides on /contact, /machine-finder, /2026, and /case-studies/* where the
 * floating affordance would be noise, and on every page while the quote form
 * or the footer is on screen.
 *
 * Phones get no pill (it covered the text). Machine pages get a bottom bar
 * instead: Get a quote and Call, on the same row as the round AI and WhatsApp
 * buttons, which carry on to its right.
 *
 * MOTION: the show/hide used to be framer (`useScroll` → React state →
 * <AnimatePresence>), which put framer-motion in the root layout and wrote
 * state on scroll. It is now a CSS scroll-driven animation — see
 * styles/motion/sticky-cta.css. The 700px threshold lives there as an
 * `animation-range`, and the keyframes toggle `visibility` so the link is
 * genuinely inert (untabbable, out of the a11y tree) before it appears,
 * which is what unmounting used to buy us.
 */
export function StickyCta({
  hotline = BUILT_IN_BUSINESS.salesHotline ?? BUILT_IN_BUSINESS.phone,
}: {
  /** Number the Call button dials, as displayed. */
  hotline?: string;
}) {
  const t = useTranslations('common');
  const pathname = usePathname();
  const machine = useMachineName();
  const covered = useOnScreen('#quote, footer', pathname);

  if (
    pathname.endsWith('/contact') ||
    pathname.endsWith('/machine-finder') ||
    pathname.match(/\/(2026|case-studies)(\/.*)?$/)
  ) {
    return null;
  }

  return (
    <>
      {machine && (
        <div
          /* Right edge = left edge of the AI button (auraplex-faq-chat.tsx:
             right-24, sm:right-[11.5rem], 56px wide) plus an 8px gap. */
          className={cn(
            'fixed bottom-6 left-4 right-40 z-40 flex h-13 gap-2 font-mono text-[11px] uppercase shadow-2xl transition-[opacity,visibility] duration-200 sm:right-[15.5rem] md:hidden',
            covered && 'invisible opacity-0',
          )}
        >
          <PlainLink
            href="#quote"
            className="flex min-w-0 flex-1 items-center justify-center bg-[color:var(--color-signal)] px-2 text-center font-semibold leading-tight tracking-wider text-[color:var(--color-ink)]"
          >
            {t('stickyCta')}
          </PlainLink>
          <a
            href={telHref(hotline)}
            aria-label={t('callAria', { phone: hotline })}
            className="flex w-13 shrink-0 items-center justify-center border border-[color:var(--color-steel)] bg-[color:var(--color-ink)] text-[color:var(--color-paper)]"
          >
            <Phone className="h-5 w-5" aria-hidden="true" />
          </a>
        </div>
      )}
      <div
        /* Stack above WhatsAppButton — WhatsApp sits at bottom-6/right-6,
           this pill sits at bottom-24/right-6 (≈72px gap above it).
           On large screens we move further off the edge for breathing room.
           Hidden on narrow viewports (<md), where it landed on top of the hero
           description text, and on short ones: a phone held sideways is wider
           than md but only ~390px tall. */
        className="sticky-cta hidden md:[@media(min-height:600px)]:block fixed bottom-24 right-6 z-40 lg:bottom-28 lg:right-10 pointer-events-none"
      >
        <Link
          href="/contact#form"
          className={cn(
            'pointer-events-auto group inline-flex items-center gap-3 bg-[color:var(--color-signal)] text-[color:var(--color-ink)] px-6 py-4 font-mono text-[11px] uppercase tracking-[0.2em] shadow-2xl shadow-[color:var(--color-signal)]/30 hover:bg-[color:var(--color-signal-bright)] transition-[background-color,opacity,visibility]',
            covered && 'invisible opacity-0',
          )}
        >
          <span className="h-1.5 w-1.5 bg-[color:var(--color-ink)] animate-pulse" />
          {t('stickyCta')}
          <span className="text-base group-hover:translate-x-1 transition-transform">
            →
          </span>
        </Link>
      </div>
    </>
  );
}
