/**
 * Locale-less listing URL for a machine category, for the locale-aware Link.
 *
 * Labelling has a real, crawlable hub page; the other families still use the
 * client-side filter on /products. Kept in its own tiny module (not
 * lib/catalog.ts) so client components can import it without pulling the
 * whole catalog into their bundle.
 */
export function categoryHref(category: string): string {
  return category === 'labelling'
    ? '/products/labelling-machines'
    : `/products?category=${category}`;
}
