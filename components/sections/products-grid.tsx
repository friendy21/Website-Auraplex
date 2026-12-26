'use client';

import { useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { PlainLink as Link } from '@/lib/navigation';
import { EmptyState } from '@/components/primitives/empty-state';
import type { Category } from '@/lib/catalog';

type SortKey = 'featured' | 'az';

/** One machine: what filtering and sorting need, plus its server-rendered card. */
export type GridItem = {
  id: string;
  name: string;
  category: Category;
  featured: boolean;
  hasImage: boolean;
  card: ReactNode;
};

/** Cards past this many may be skipped by the browser until they come near the
 *  screen — see `.pgrid-card--later` in styles/motion/products.css. */
const CARDS_AT_LOAD = 8;

interface Props {
  machines: GridItem[];
  categories: { key?: Category; label: string; count: number }[];
  sortItems: { key: SortKey; label: string }[];
  locale: string;
  t: Record<string, string>;
}

/**
 * ProductsGrid — client-side filtered/sorted product grid.
 *
 * Filtering and sorting happen locally (no full page reload); the URL is
 * kept in sync (locale-prefixed) so shareable links still work. The cards
 * themselves are Server Components, rendered by the page and passed in as
 * `card`: this component only picks and orders them, so a filter change never
 * re-renders a card's contents.
 *
 * MECHANISM: this was the heaviest framer surface on the site — AnimatePresence
 * around every card, `layout` on the grid and on each item, and a `layoutId`
 * pill on the category tabs. All of it is native CSS now
 * (styles/motion/products.css), and two behaviours were deliberately dropped
 * rather than kept alive on framer:
 *
 *   1. The FLIP reorder. `layout` animated cards gliding to new grid slots
 *      when the sort changed. That is a true shared-layout animation — it
 *      needs measured before/after rects — and CSS cannot express it without
 *      animating layout properties. Cards now simply reflow into their new
 *      positions. (Per brief: prefer dropping the reorder over keeping framer.)
 *   2. The exit animation. React unmounts a filtered-out card immediately, so
 *      there is no node left to animate; `@starting-style` +
 *      `transition-behavior: allow-discrete` only covers the enter half.
 *      Filtered-out cards disappear at once.
 *
 * ?category= / ?sort= are read from the URL after hydration, not passed in
 * from the page's `searchParams`: awaiting those on the server turned the
 * route into a request-time PPR hole (slower, and the resume path that broke
 * hydration on /contact). The server renders the default view — every
 * machine, featured order — which is also what crawlers should index. The
 * filter state lives in the URL alone (see `subscribeToUrl`), so links to
 * `/products?category=…` land filtered both on a fresh load and as a client
 * navigation while the grid is already mounted.
 *
 * What is preserved exactly: the category filter, the sort, the URL sync, the
 * result counters, `aria-pressed` on both tab groups, the empty state, and the
 * card entrance (staggered, now transform-only per RULE ZERO — the first card
 * has been an LCP candidate on this route).
 */
// Re-read the URL whenever it changes: our own tab writes (`ownWrites`),
// back/forward (`popstate`), and Next's client navigations — e.g. the footer's
// /products?category=… links while already on /products, which keep this
// component mounted. Next updates the URL with history.pushState, which only
// the Navigation API reports; browsers without it still get the first two.
const ownWrites = new Set<() => void>();
function subscribeToUrl(onChange: () => void) {
  const nav = (window as Window & { navigation?: EventTarget }).navigation;
  ownWrites.add(onChange);
  window.addEventListener('popstate', onChange);
  nav?.addEventListener('currententrychange', onChange);
  return () => {
    ownWrites.delete(onChange);
    window.removeEventListener('popstate', onChange);
    nav?.removeEventListener('currententrychange', onChange);
  };
}
const readSearch = () => window.location.search;

// Silently update the URL (no reload; Next syncs native history calls into its
// router). Must keep the locale prefix — writing a bare `/products?…` from
// `/ms/products` stripped the locale, so a shared link re-entered locale
// detection and could land the recipient in a different language.
function writeQuery(locale: string, category: Category | undefined, sort: SortKey) {
  const params = new URLSearchParams();
  if (category) params.set('category', category);
  if (sort !== 'featured') params.set('sort', sort);
  const q = params.toString();
  const base = `/${locale}/products`;
  window.history.replaceState({}, '', q ? `${base}?${q}` : base);
  ownWrites.forEach((fn) => fn());
}

export function ProductsGrid({
  machines,
  categories,
  sortItems,
  locale,
  t,
}: Props) {
  // The URL is the single source of truth for the filter. On the server and
  // during hydration `search` is empty, so the first client render matches the
  // default server HTML; the client snapshot then applies ?category=/&sort=.
  // Empty (not null) also means a plain /products visit has nothing to apply
  // and skips that second render.
  const search = useSyncExternalStore(subscribeToUrl, readSearch, () => '');
  const params = new URLSearchParams(search);
  const urlCategory = params.get('category');
  const urlSort = params.get('sort');
  const category = categories.some((x) => x.key && x.key === urlCategory)
    ? (urlCategory as Category)
    : undefined;
  const sort: SortKey = sortItems.some((x) => x.key === urlSort) ? (urlSort as SortKey) : 'featured';
  const setCategory = (next?: Category) => writeQuery(locale, next, sort);
  const setSort = (next: SortKey) => writeQuery(locale, category, next);

  const filtered = category
    ? machines.filter((m) => m.category === category)
    : machines;

  const sorted = sortMachines(filtered, sort);

  return (
    // One wrapper around the controls, counter and grid, so the sticky bar
    // lets go at the end of the grid instead of covering the rest of <main>.
    <div>
      {/* ── CONTROLS BAR ── */}
      <section className="md:sticky md:top-14 z-30 bg-[color:var(--color-ink)]/90 backdrop-blur-xl border-b border-[color:var(--color-neutral-700)]">
        <div className="mx-auto max-w-[1600px] px-6 lg:px-12 py-4 flex items-center justify-between gap-6 flex-wrap">
          {/* Category tabs with a signal pill on the active tab. The pill is
              rendered in EVERY tab and driven off `aria-pressed`, so the wipe
              is pure CSS — see the FLIP note in styles/motion/products.css. */}
          <div className="flex flex-wrap gap-2 font-mono text-[11px] uppercase tracking-[0.15em]">
            {categories.map((c) => {
              const active = category === c.key || (!category && !c.key);
              return (
                <button
                  key={c.label}
                  onClick={() => setCategory(c.key)}
                  aria-pressed={active}
                  className="cat-tab relative px-3 py-1.5 pointer-coarse:py-3 flex items-center gap-2 transition-colors duration-300"
                >
                  <span
                    aria-hidden="true"
                    className="cat-tab__pill absolute inset-0 border border-[color:var(--color-signal)] bg-[color:var(--color-signal)]/10"
                  />
                  <span className="relative z-10 text-[color:var(--color-paper)]">
                    {c.label}
                  </span>
                  <span
                    className={`relative z-10 text-[11px] ${
                      active
                        ? 'text-[color:var(--color-signal-bright)]'
                        : 'text-[color:var(--color-neutral-400)]'
                    }`}
                  >
                    {c.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Sort tabs */}
          <div className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.15em]">
            <span className="text-[color:var(--color-neutral-400)]">{t.sortLabel}</span>
            <div className="flex gap-1">
              {sortItems.map((s) => (
                <button
                  key={s.key}
                  onClick={() => setSort(s.key)}
                  aria-pressed={sort === s.key}
                  className={`px-2.5 py-1 pointer-coarse:py-3 transition-colors duration-300 ${
                    sort === s.key
                      ? 'text-[color:var(--color-signal)]'
                      : 'text-[color:var(--color-steel-soft)] hover:text-[color:var(--color-paper)]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── RESULT COUNTER ── */}
      <section className="mx-auto max-w-[1600px] px-6 lg:px-12 pt-8 pb-4 flex items-end justify-between flex-wrap gap-3">
        {/* Announced when the filter changes the count. */}
        <div role="status" className="font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-steel)]">
          {t.showing?.replace('{n}', String(sorted.length))}
          {category && t.ofTotal?.replace('{total}', String(machines.length))}
          {category && (
            <>
              {' '}
              · <span className="text-[color:var(--color-signal)]">{t[`cat_${category}`]}</span>
            </>
          )}
        </div>
      </section>

      {/* ── ANIMATED GRID ── */}
      <section className="mx-auto max-w-[1600px] px-6 lg:px-12 pb-20 md:pb-32">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {sorted.map((p, i) => (
            <div
              key={p.id}
              /* `--i` drives the entrance stagger in products.css. Capped at
                 13 to reproduce framer's Math.min(i * 0.03, 0.4) delay. */
              style={{ '--i': Math.min(i, 13) } as CSSProperties}
              className={`pgrid-card group${i >= CARDS_AT_LOAD ? ' pgrid-card--later' : ''}`}
            >
              {p.card}
            </div>
          ))}
        </div>

        {/* Empty state — shared EmptyState primitive */}
        {sorted.length === 0 && (
          <EmptyState
            icon="◍"
            title={t.noMatch}
            action={
              <Link
                href={`/${locale}/products`}
                className="inline-flex min-h-11 items-center font-mono text-sm uppercase tracking-wider text-[color:var(--color-signal)] hover:text-[color:var(--color-signal-bright)] transition"
              >
                {t.seeAll} →
              </Link>
            }
          />
        )}
      </section>
    </div>
  );
}

function sortMachines(machines: GridItem[], sort: SortKey): GridItem[] {
  const arr = [...machines];
  if (sort === 'az') {
    return arr.sort((a, b) => a.name.localeCompare(b.name));
  }
  return arr.sort((a, b) => {
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    if (a.hasImage !== b.hasImage) return a.hasImage ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}
