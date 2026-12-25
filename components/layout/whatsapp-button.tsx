'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { MessageCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { whatsappLink } from '@/lib/utils';

/**
 * Name of the machine whose page is on screen, or null on every other page.
 *
 * Read from the page itself: the floating buttons live in the root layout,
 * which knows the address but not the product. A machine page is one with a
 * quote form (#quote), which rules out the product list, the labelling hub and
 * the 404 page. Next keeps recently visited pages in the DOM, hidden, so only
 * elements that are displayed count (offsetParent is null under display: none).
 */
export function useMachineName(): string | null {
  const pathname = usePathname();
  const [found, setFound] = useState<{ pathname: string; name: string } | null>(null);

  useEffect(() => {
    const shown = (selector: string) =>
      [...document.querySelectorAll<HTMLElement>(selector)].find((el) => el.offsetParent);
    const frame = requestAnimationFrame(() => {
      const name = shown('#quote') && shown('main h1')?.textContent?.trim();
      setFound(name ? { pathname, name } : null);
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  return found?.pathname === pathname ? found.name : null;
}

/** WhatsApp link for the page on screen: on a machine page the message names and links that machine. */
export function useWhatsappHref(): string {
  const t = useTranslations('common');
  const pathname = usePathname();
  const machine = useMachineName();
  return whatsappLink(
    machine
      ? t('whatsappProductMsg', { name: machine, url: `${window.location.origin}${pathname}` })
      : t('whatsappDefaultMsg'),
  );
}

/**
 * Floating WhatsApp FAB.
 *
 * Ink text on WhatsApp green — white on #25D366 is only 1.9:1 (hard WCAG
 * fail); ink (#181b20) on the same green is ~8.5:1. Dark-on-green also
 * matches WhatsApp's own brand buttons.
 *
 * Client Component only so the message can name the machine being viewed. The
 * entrance, hover and press states stay in CSS (styles/motion/whatsapp-button.css).
 *
 * The `wa-fab*` classes also DECLARE the pill's box (see the CSS): it is
 * right-anchored and `font-mono`, and the mono face swaps in after first paint,
 * so a contents-sized box was measured shifting layout by 0.015.
 */
export function WhatsAppButton() {
  const t = useTranslations('common');
  const href = useWhatsappHref();
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="wa-fab fixed bottom-6 right-6 z-40 flex items-center gap-3 bg-[#25D366] text-[color:var(--color-ink)] px-5 py-4 rounded-full shadow-2xl font-mono text-sm uppercase tracking-wider font-semibold"
      aria-label={t('whatsappAria')}
    >
      <MessageCircle className="wa-fab__icon h-5 w-5" />
      <span className="wa-fab__label hidden sm:inline">{t('whatsapp')}</span>
    </a>
  );
}
