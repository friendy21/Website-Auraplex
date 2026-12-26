/**
 * Which type each labelling machine is: the groups on
 * /products/labelling-machines and the machine lists of the type landing pages.
 * Plain data (no server APIs), shared by the hub page, the landing pages and
 * scripts/seed-cms.ts, which copies the type into the admin's "Labelling type".
 *
 * Built-in machines keep this slug map, so the hub's order and grouping can't
 * be changed by accident in the admin. A machine added in the admin (slug not
 * listed here) uses the type its editor picked, else 'special'.
 */
import type { LabellingType, Machine } from './catalog';

export type { LabellingType };

export const LABELLING_TYPES: readonly LabellingType[] = ['top', 'wrap', 'side', 'printApply', 'special'];

// Explicit slug → group map, in display order within each group.
export const LABELLING_GROUPS: { key: LabellingType; slugs: string[] }[] = [
  {
    key: 'top',
    slugs: [
      'top-labelling-machine',
      'standard-top-labelling-machine',
      'customized-top-labelling-machine',
      'custom-top-labelling-machine-with-checking-system',
      'top-labelling-machine-with-corner-press-device',
      'top-labelling-machine-with-thermal-transfer-printer-auto-feeder',
      'top-labelling-machine-with-thermal-transfer-printer-auto-feeder-v2',
      'flat-labelling-machine',
    ],
  },
  {
    key: 'wrap',
    slugs: [
      'semi-auto-round-bottle-labelling-machine',
      'semi-auto-wrap-around-labelling-machine',
      'vertical-wrap-around-labelling-machine',
      'one-side-wrap-around-side-labelling-machine',
      'two-in-one-wrap-around-side-labelling-machine',
      'body-neck-labelling-machine',
    ],
  },
  {
    key: 'side',
    slugs: [
      'two-side-labelling-machine',
      'two-side-labelling-machine-with-corner-press',
      'three-side-labelling-machine',
      'front-back-labelling-machine',
    ],
  },
  {
    key: 'printApply',
    slugs: ['print-apply-top-labelling-machine', 'print-apply-labeller'],
  },
  {
    key: 'special',
    slugs: [
      'bottom-labelling-machine',
      'customized-bottom-labelling-machine',
      'egg-tray-labelling-machine',
      'flexy-applicator',
    ],
  },
];

const BY_SLUG = new Map<string, LabellingType>(
  LABELLING_GROUPS.flatMap((g) => g.slugs.map((s) => [s, g.key] as const)),
);

/** The built-in group of a slug, if the code lists it. */
export function builtInLabellingType(slug: string): LabellingType | undefined {
  return BY_SLUG.get(slug);
}

/** A labelling machine's type: the code's slug map, else the admin's choice, else 'special'. */
export function labellingTypeOf(m: Pick<Machine, 'slug' | 'labellingType'>): LabellingType {
  return BY_SLUG.get(m.slug) ?? m.labellingType ?? 'special';
}

/** Type landing page (lib/landing-pages.ts slug) → labelling type. security-seal has none. */
export const LANDING_LABELLING_TYPE: Readonly<Record<string, LabellingType>> = {
  'round-bottle': 'wrap',
  'top-flat-surface': 'top',
  'double-side': 'side',
  'print-and-apply': 'printApply',
  custom: 'special',
};
