'use client';

import dynamic from 'next/dynamic';
import { useMediaQuery } from '@/lib/hooks';
import { MachineGallery } from './machine-gallery';

type Machine = { image: string; slug: string; name: string };

/**
 * Lazy boundary for MachineHyperscroll — the single heaviest below-the-fold
 * client section (a 3D scroll flythrough that pulls in the animation runtime).
 * Code-split with `ssr: false` so its JS is NOT in the initial bundle and does
 * not run during first load — the main lever for the homepage's LCP/TBT
 * (Lighthouse showed ~4.5s of vendor JS blocking the main thread on throttled
 * mobile). No SEO cost: these featured machines also render in the SSR'd
 * MachineAccordion immediately below and in the /products catalogue.
 *
 * Phones never get the flythrough (it falls back to a static gallery), so:
 *   · below `md` the gallery is in the server HTML and the 3D chunk is never
 *     requested. Before, a phone scrolling down from the hero hit an empty
 *     full-screen dark block that stayed blank until the chunk had loaded —
 *     seconds on a slow Android connection — which read as a gap in the page.
 *   · from `md` up the placeholder still reserves a screen of height so the
 *     swap-in (far below the fold) does not shift above-the-fold content.
 */
const MachineHyperscrollImpl = dynamic(
  () => import('./machine-hyperscroll').then((m) => m.MachineHyperscroll),
  {
    ssr: false,
    loading: () => (
      <div className="min-h-screen bg-[color:var(--color-ink)]" aria-hidden="true" />
    ),
  },
);

export function MachineHyperscrollLazy({ machines }: { machines: Machine[] }) {
  // False on the server and during hydration, so the first paint matches the
  // HTML; flips to true on desktop-sized screens right after.
  const wide = useMediaQuery('(min-width: 768px)');

  return (
    <>
      <div className="md:hidden">
        <MachineGallery machines={machines} />
      </div>
      {wide ? (
        <MachineHyperscrollImpl machines={machines} />
      ) : (
        <div
          className="hidden md:block min-h-screen bg-[color:var(--color-ink)]"
          aria-hidden="true"
        />
      )}
    </>
  );
}
