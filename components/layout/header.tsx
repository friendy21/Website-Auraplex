'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/lib/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Menu, MessageCircle, Phone, Search, X } from 'lucide-react';
import { Button } from '@/components/primitives/button';
import { BUILT_IN_BUSINESS, telHref } from '@/lib/content/business';
import { useMediaQuery } from '@/lib/hooks';
import { LanguageSwitcher } from './language-switcher';
import { useWhatsappHref } from './whatsapp-button';

// Neither is needed for first paint: search downloads when it is asked for, the
// sound toggle only on screens wide enough to show it.
const loadSearch = () => import('@/components/search/search-dialog').then((m) => m.SearchDialog);
const SearchDialog = dynamic(loadSearch, { ssr: false });
const SoundToggle = dynamic(() => import('./sound-toggle').then((m) => m.SoundToggle), { ssr: false });

type NavKey =
  | 'products'
  | 'services'
  | 'machineFinder'
  | 'caseStudies'
  | 'yearReview'
  | 'internship'
  | 'about';

// Internship sits as a top-level nav item — matches the real
// autolabellermalaysia.com convention and signals "we hire" to every
// visitor on every page rather than burying it inside /careers.
//
// `wide` links only show from 1560px up. The header content is capped at
// 1504px, and with all seven links the English bar needs ~1460px and the Malay
// bar ~1590px (it can never fit), so on a 1280–1536px laptop the logo, menu and
// buttons ran into each other and, in Malay, pushed "Get a quote" off-screen.
// Both links are still in the footer and the phone menu.
const NAV: { key: NavKey; href: string; wide?: boolean }[] = [
  { key: 'products', href: '/products' },
  { key: 'services', href: '/services' },
  { key: 'machineFinder', href: '/machine-finder' },
  { key: 'caseStudies', href: '/case-studies' },
  { key: 'yearReview', href: '/2026', wide: true },
  { key: 'internship', href: '/internship', wide: true },
  { key: 'about', href: '/about' },
];

const MOBILE_NAV = [
  ['products', '/products'],
  ['services', '/services'],
  ['machineFinder', '/machine-finder'],
  ['caseStudies', '/case-studies'],
  ['guides', '/guides'],
  ['news', '/news'],
  ['about', '/about'],
  ['contact', '/contact'],
  ['internship', '/internship'],
  ['yearReview', '/2026'],
] as const;

/**
 * Header behavior:
 *  - Top of page: signal dot + AURAPLEX wordmark visible (we don't hide the
 *    wordmark entirely because the morph-collapse experiment hurt brand
 *    recognition on first paint).
 *  - At >40px scroll: header collapses (less padding), backdrop-blur engages,
 *    border draws under it. Subtle, not theatrical.
 *  - Nav links: cerulean underline scale-x on hover + colour shift to signal.
 *  - Mobile menu: full-bleed ink panel slides from right (translateX 100%→0)
 *    with large type sized to the screen height and staggered link reveal.
 *    Languages on top and quote / WhatsApp / call at the bottom stay in view
 *    while the links scroll between them.
 *
 * MOTION: all of the above is native CSS — see styles/motion/header.css.
 * This component ships on every route via app/[locale]/layout.tsx, so it
 * carries no animation library. The only motion-related JS left is a passive,
 * rAF-throttled scroll listener that writes a `data-scrolled` attribute
 * straight to the header node (no React re-render, no state), plus the
 * `data-open` attribute that drives the menu's CSS transitions.
 */
export function Header({
  hotline = BUILT_IN_BUSINESS.salesHotline ?? BUILT_IN_BUSINESS.phone,
}: {
  /** Number the menu's call button dials, as displayed. */
  hotline?: string;
}) {
  const t = useTranslations('nav');
  const tCommon = useTranslations('common');
  const [open, setOpen] = useState(false);
  // undefined until search is first asked for, so its code isn't downloaded before.
  const [searchOpen, setSearchOpen] = useState<boolean>();
  const pathname = usePathname();
  const whatsappHref = useWhatsappHref();
  const showSound = useMediaQuery('(min-width: 1560px)');

  const headerRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLButtonElement>(null);
  // Set when the menu is closed while focus is still inside the panel, so the
  // close effect knows to hand focus back to the toggle instead of letting the
  // browser drop it on <body> when `inert` is applied.
  const restoreFocus = useRef(false);

  // Light-surface routes (e.g. the /2026 page opens on a paper background).
  // The nav text/logo are paper-coloured, so over a transparent header at the
  // top of a paper page they were invisible until the user scrolled 40px.
  // Force the solid (ink) header backdrop on these routes so the nav is
  // legible from first paint.
  const lightSurface = /\/2026(\/|$)/.test(pathname ?? '');

  // Scroll reactivity. Deliberately a listener rather than
  // `animation-timeline: scroll(root block)`: a scroll-driven animation needs
  // `fill: both` to degrade, and in a browser without scroll timelines that
  // snaps the header to its END (solid) state permanently — which would put an
  // opaque ink bar over every hero at the top of the page. The listener is
  // passive, rAF-coalesced, writes one attribute, and only when the threshold
  // actually flips.
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    let frame = 0;
    let last: boolean | null = null;
    const sync = () => {
      frame = 0;
      const next = window.scrollY > 40;
      if (next === last) return;
      last = next;
      el.dataset.scrolled = next ? 'true' : 'false';
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(sync);
    };
    // Sync once on mount so a reload part-way down the page (scroll
    // restoration) doesn't paint a transparent header over content.
    sync();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  const closeMenu = useCallback(() => {
    const panel = panelRef.current;
    if (panel && panel.contains(document.activeElement)) {
      restoreFocus.current = true;
    }
    setOpen(false);
  }, []);

  // Lock body scroll while the mobile menu is open so touch events don't
  // bleed through to the page underneath. Also closes the menu on Escape
  // AND on resize-to-desktop. Without the resize handler, a user who
  // opens the menu on mobile and rotates / resizes past the lg breakpoint
  // (where the panel + toggle both become display:none) would be left
  // with overflow:hidden permanently stuck on body — the page becomes
  // un-scrollable with no visible UI to fix it.
  //
  // The menu is a modal dialog: everything beside it on the page is `inert`
  // while it is open, and Tab wraps between the toggle and its last button.
  useEffect(() => {
    const menu = menuRef.current;
    if (!open || !menu) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const behind = [...(menu.parentElement?.children ?? [])].filter(
      (el): el is HTMLElement => el instanceof HTMLElement && el !== menu && !el.inert,
    );
    behind.forEach((el) => {
      el.inert = true;
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMenu();
      if (e.key !== 'Tab') return;
      const stops = menu.querySelectorAll<HTMLElement>('a[href], button');
      const [from, to] = e.shiftKey ? [0, stops.length - 1] : [stops.length - 1, 0];
      if (document.activeElement === stops[from]) {
        e.preventDefault();
        stops[to].focus();
      }
    };
    const lgMq = window.matchMedia('(min-width: 1280px)');
    const onMq = (e: MediaQueryListEvent) => {
      if (e.matches) closeMenu();
    };
    window.addEventListener('keydown', onKey);
    lgMq.addEventListener('change', onMq);
    return () => {
      document.body.style.overflow = prev;
      behind.forEach((el) => {
        el.inert = false;
      });
      window.removeEventListener('keydown', onKey);
      lgMq.removeEventListener('change', onMq);
    };
  }, [open, closeMenu]);

  // Ctrl/Cmd+K opens search from anywhere, with or without the menu open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setOpen(false);
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // The browser's Back button changes the page under an open menu or search box.
  // Without this both stayed on top of the page the visitor had gone back to.
  useEffect(() => {
    const onBack = () => {
      setOpen(false);
      setSearchOpen((wasOpen) => wasOpen && false);
    };
    window.addEventListener('popstate', onBack);
    return () => window.removeEventListener('popstate', onBack);
  }, []);

  // The panel is never unmounted now (it slides off-canvas), so it is marked
  // `inert` while closed — nothing inside is focusable, clickable or exposed to
  // assistive tech. Applying `inert` blurs whatever was focused inside it, so
  // focus is explicitly returned to the toggle.
  useEffect(() => {
    if (open || !restoreFocus.current) return;
    restoreFocus.current = false;
    toggleRef.current?.focus();
  }, [open]);

  // 'page' on the link to this page, 'true' on the section it belongs to.
  const current = (href: string) =>
    pathname === href ? 'page' : pathname.startsWith(`${href}/`) ? 'true' : undefined;

  return (
    <>
      <header
        ref={headerRef}
        data-scrolled="false"
        data-light-surface={lightSurface ? 'true' : 'false'}
        className="ap-hdr fixed inset-x-0 top-0 z-50"
      >
        <div className="ap-hdr-bar mx-auto flex max-w-[1600px] items-center justify-between px-6 lg:px-12">
          {/* Logo */}
          <Link
            href="/"
            className="ap-hdr-logo flex min-h-11 -my-1.5 items-center gap-3 shrink-0"
            aria-label={tCommon('homeAria')}
          >
            <div className="ap-hdr-logo-mark relative h-8 w-7 shrink-0">
              <Image
                src="/brand/auraplex-logo.png"
                alt=""
                fill
                sizes="32px"
                className="object-contain object-left"
              />
            </div>
            <span className="font-mono uppercase tracking-[0.2em] text-sm relative">
              Auraplex
              <span className="ap-hdr-sweep -bottom-0.5" aria-hidden />
            </span>
          </Link>

          {/* Desktop nav */}
          <nav
            aria-label={t('main')}
            className="ap-hdr-nav hidden xl:flex items-center gap-4 font-mono text-xs uppercase"
          >
            {NAV.map(({ key, href, wide }) => (
              <NavLink key={key} href={href} label={t(key)} wide={wide} current={current(href)} />
            ))}
          </nav>

          {/* Below xl only search shows here; the margin leaves room for the
              menu toggle, which is rendered OUTSIDE the <header> (see below)
              and floats over the top-right corner. */}
          <div className="-my-1.5 mr-12 flex items-center gap-4 shrink-0 xl:-my-0.5 xl:mr-0">
            {showSound && <SoundToggle />}
            <button
              ref={searchRef}
              type="button"
              onClick={() => setSearchOpen(true)}
              onPointerEnter={() => void loadSearch()}
              onFocus={() => void loadSearch()}
              aria-label={tCommon('search')}
              aria-haspopup="dialog"
              className="flex h-11 w-11 items-center justify-center gap-2 text-[color:var(--color-paper)] xl:h-10 xl:w-10 xl:text-[color:var(--color-steel)] hover:text-[color:var(--color-paper)] transition 2xl:w-auto 2xl:px-2"
            >
              <Search className="h-5 w-5 xl:h-4 xl:w-4" aria-hidden="true" />
              <span className="hidden 2xl:inline font-mono text-xs uppercase tracking-wider">{tCommon('search')}</span>
              <kbd className="hidden 2xl:inline-block font-mono text-[10px] border border-[color:var(--color-steel)]/30 px-1.5 py-0.5">⌘K</kbd>
            </button>
            <div className="hidden xl:flex items-center gap-4">
              <LanguageSwitcher />
              <Button asChild size="sm">
                <Link href="/contact#form" className="whitespace-nowrap">{t('quote')}</Link>
              </Button>
            </div>
          </div>
        </div>
      </header>
      {searchOpen !== undefined && (
        <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} returnFocusRef={searchRef} />
      )}
      {/* ─────────────────────────────────────────────────────────────────
          Both the toggle button AND the mobile menu panel are siblings of
          <header> rather than children. Reason: the header carries a
          transform (its y-axis entrance animation) which creates a
          containing block for any descendant position:fixed elements.
          That meant the toggle's `top-5 right-5` was being resolved
          relative to the header's bounding box rather than the viewport,
          causing the button to drift during entrance / pin animations.
          Lifting them out makes fixed positioning resolve cleanly against
          the viewport on every device.

          The wrapper has no box of its own. It holds both so that the open
          menu, as a dialog, includes the button that closes it.
          ───────────────────────────────────────────────────────────────── */}
      <div
        ref={menuRef}
        className="ap-hdr-menu xl:hidden"
        {...(open && { role: 'dialog', 'aria-modal': true, 'aria-label': t('main') })}
      >
        {/* Mobile toggle — both icons stay mounted and cross-rotate in CSS,
            which also keeps it centred on the bar (styles/motion/header.css). */}
        <button
          ref={toggleRef}
          type="button"
          className="ap-hdr-toggle fixed right-4 h-12 w-12 flex items-center justify-center text-[color:var(--color-paper)] focus-visible:outline-2 focus-visible:outline-[color:var(--color-signal)] focus-visible:outline-offset-2"
          onClick={() => (open ? closeMenu() : setOpen(true))}
          aria-label={tCommon('menuToggle')}
          aria-expanded={open}
          aria-controls="mobile-menu"
          data-open={open ? 'true' : 'false'}
        >
          <span className="ap-hdr-toggle-icon ap-hdr-toggle-icon--menu" aria-hidden>
            <Menu />
          </span>
          <span className="ap-hdr-toggle-icon ap-hdr-toggle-icon--close" aria-hidden>
            <X />
          </span>
        </button>

        {/* Mobile menu — full-bleed slide from right. Always mounted,
            translated off-canvas, `inert` while closed. */}
        <div
          id="mobile-menu"
          ref={panelRef}
          inert={!open}
          data-open={open ? 'true' : 'false'}
          className="ap-hdr-panel fixed inset-0 bg-[color:var(--color-ink)] z-[55] flex flex-col"
        >
          {/* Same height as the bar, so the toggle lines up with the languages. */}
          <div className="ap-hdr-panel-top flex shrink-0 items-center px-4">
            <LanguageSwitcher onSwitch={closeMenu} focusRef={toggleRef} />
          </div>

          {/* Mobile nav links — staggered clip-path reveal. Type and spacing
              follow the screen height, so Contact shows without scrolling. */}
          <nav
            aria-label={t('main')}
            className="min-h-0 flex-1 overflow-y-auto px-6 sm:px-8 grid content-start gap-x-8 [@media(min-width:600px)_and_(max-height:480px)]:grid-cols-2"
            data-lenis-prevent
          >
            {MOBILE_NAV.map(([k, href], i) => (
              <div
                key={k}
                style={{ '--i': i } as React.CSSProperties}
                className="ap-hdr-panel-item border-b border-[color:var(--color-neutral-800)]"
              >
                <Link
                  href={href}
                  onClick={() => setOpen(false)}
                  aria-current={current(href)}
                  className="group flex min-h-11 items-center py-[clamp(0.25rem,1.1svh,1rem)] font-display text-[clamp(1.375rem,min(9vw,4.4svh),3.5rem)] tracking-[-0.02em] leading-[1] aria-[current]:text-[color:var(--color-signal)]"
                >
                  <span className="flex items-baseline gap-3">
                    <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-[color:var(--color-neutral-400)]">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="group-hover:text-[color:var(--color-signal)] transition-colors duration-300">
                      {t(k)}
                    </span>
                  </span>
                </Link>
              </div>
            ))}
            {/* Fades the last visible row when there is more to scroll to; at
                the end of the list it sits over empty space. */}
            <div
              aria-hidden
              className="pointer-events-none sticky bottom-0 col-span-full h-6 bg-gradient-to-t from-[color:var(--color-ink)] to-transparent"
            />
          </nav>

          {/* Always in view, whatever the list above is scrolled to. */}
          <div className="grid shrink-0 grid-cols-2 gap-2 border-t border-[color:var(--color-neutral-800)] px-6 py-3 sm:grid-cols-3 sm:px-8">
            <Button asChild className="col-span-2 sm:col-span-1 px-3 text-xs">
              <Link href="/contact#form" onClick={() => setOpen(false)}>{t('quote')}</Link>
            </Button>
            <Button asChild variant="ghost" className="px-3 text-xs">
              <a href={whatsappHref} target="_blank" rel="noopener noreferrer" aria-label={tCommon('whatsappAria')}>
                <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                {tCommon('whatsapp')}
              </a>
            </Button>
            <Button asChild variant="ghost" className="px-3 text-xs tracking-normal">
              <a href={telHref(hotline)} aria-label={tCommon('callAria', { phone: hotline })}>
                <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                {hotline}
              </a>
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}

/**
 * Nav link with a signal underline sweep on hover/focus.
 * The old hover letter-spacing expansion (0.15em → 0.3em) is gone on purpose:
 * animating letter-spacing relaid out the entire flex nav row every frame and
 * pushed the neighbouring links sideways. Colour + the scaleX sweep (composited,
 * layout-free) carry the hover state instead. See styles/motion/header.css.
 */
function NavLink({
  href,
  label,
  wide,
  current,
}: {
  href: string;
  label: string;
  wide?: boolean;
  current?: 'page' | 'true';
}) {
  return (
    <Link
      href={href}
      aria-current={current}
      className={`ap-hdr-link relative whitespace-nowrap py-2 tracking-[0.12em] text-[color:var(--color-paper)]${wide ? ' hidden min-[1560px]:inline' : ''}`}
    >
      {label}
      <span className="ap-hdr-sweep bottom-0" aria-hidden />
    </Link>
  );
}
