/**
 * Auraplex machine catalog — public API.
 *
 * Data comes from `lib/catalog.generated.ts`, which is produced by
 * `scripts/build-catalog.ts` reading source-of-truth files
 * (MACHINE_MAPPING.json + manifest.json + filesystem). Regenerate with
 * `pnpm catalog` after adding new photography.
 *
 * This module adds the decorative layer that doesn't belong in generated data:
 *   - human-written category summaries
 *   - the featured-slug allowlist
 *   - placeholder fields (speed/price/specs) ready to be filled when real
 *     data arrives — pages render an honest "On request" fallback meanwhile.
 */

import { MACHINES_RAW, type RawMachine } from './catalog.generated';

export type Category = 'labelling' | 'packaging' | 'automation';

export type Machine = RawMachine & {
  featured: boolean;
  /** Canonical English name, preserved when `name` is localized so that
   *  name-parsing logic (machineTags, regexes) stays locale-independent.
   *  Undefined on the canonical (English) records; set by localizeMachine. */
  nameEn?: string;
  summary: string;
  /** Throughput (units/min). Null until real numbers are supplied. */
  speed: number | null;
  /** Monthly quote in RM (where the sales team chooses to publish one).
   *  Null = "Quote on request" per Auraplex's standard sales process. */
  monthlyPrice: number | null;
  /** Long-form specs. Empty until supplied. */
  specs: { label: string; value: string; unit?: string }[];
  /** YouTube URLs — watch, youtu.be, shorts or embed form. Each URL becomes a
   *  video slide at the START of the product-gallery carousel, in order, so
   *  videos are shown before photos. Empty array = photos only. Populate from
   *  MACHINE_VIDEOS, where a single URL or an array is both accepted. */
  videos: string[];
  /** Present when the record came from the content admin (lib/content/machines.ts):
   *  that machine's own Malay/Chinese text. localizeMachine prefers it over the
   *  built-in overlays in lib/catalog-i18n.ts. */
  i18n?: Partial<Record<'ms' | 'zh', { name?: string; summary?: string; specs?: MachineSpec[] }>>;
  /** Search title/description overrides per locale, set in the admin. */
  seo?: {
    title?: Partial<Record<'en' | 'ms' | 'zh', string>>;
    description?: Partial<Record<'en' | 'ms' | 'zh', string>>;
  };
  /** YouTube details from the admin, keyed by video id; else lib/video-meta.ts. */
  videoMeta?: Record<string, { title: string; description: string; uploadDate: string; duration: string }>;
  /** ISO time of the last edit in the admin (sitemap lastmod). */
  updatedAt?: string;
};

export type MachineSpec = { label: string; value: string; unit?: string };

const CATEGORY_SUMMARY: Record<Category, string> = {
  labelling:
    'Precision applicator engineered for ASEAN container shapes. Local installation and parts support.',
  packaging:
    'Continuous-operation sealing built for Malaysian production lines. Local installation and parts support.',
  automation:
    'AR-series additive manufacturing for prototyping, fixtures and short-run production.',
};

// Hand-picked feature flags — surfaced on the homepage and category heroes.
const FEATURED_SLUGS = new Set([
  'flexy-applicator',
  'semi-auto-wrap-around-labelling-machine',
  'print-apply-top-labelling-machine',
  'customized-top-labelling-machine',
  'continuous-band-sealing-machine',
]);

/**
 * Real per-machine copy + specs, verified from the live Auraplex site
 * (autolabellermalaysia.com — the "Auto Labeller Malaysia" trading site),
 * fetched 2026-07. Only machines whose live application copy could be
 * CONFIDENTLY matched to our slug are listed here; every other machine falls
 * back to the honest category summary rather than inventing copy. The site
 * publishes no numeric labelling specs (speed/dimensions), so only the 3D
 * printers — which list real feature sets — carry `specs`.
 */
const MACHINE_DETAILS: Record<
  string,
  { summary?: string; specs?: { label: string; value: string; unit?: string }[] }
> = {
  'top-labelling-machine': {
    summary: 'To apply a label on the top flat surface of a unit box or corrugated carton.',
  },
  'standard-top-labelling-machine': {
    summary:
      'To apply a label on the top flat surface of a unit box — used for hologram labels, ice-cream lids and pouches.',
  },
  'top-labelling-machine-with-corner-press-device': {
    summary:
      'A top labelling machine with a corner-press device — applies an anti-counterfeit security label that presses neatly over a corner.',
  },
  'two-side-labelling-machine-with-corner-press': {
    summary:
      'To apply a front-side corner label on a unit box or corrugated carton, pressed around the corner.',
  },
  'customized-top-labelling-machine': {
    summary:
      "A customized top labelling machine for uneven-surface products on a customer's production line.",
  },
  'bottom-labelling-machine': {
    summary: 'Applies a label to the bottom of products — a customized bottom-labelling solution.',
  },
  'customized-bottom-labelling-machine': {
    summary: 'Custom-made bottom labelling — e.g. for vegetable packaging.',
  },
  'egg-tray-labelling-machine': {
    summary: 'To apply a label on egg trays — configurable for 4, 6, 10, 15 or 30-egg trays.',
  },
  'three-side-labelling-machine': {
    summary: 'To apply a three-sided label on a square or rectangular container.',
  },
  'front-back-labelling-machine': {
    summary: 'To apply front and back labels on an oval or rectangular container.',
  },
  'body-neck-labelling-machine': {
    summary: 'To apply a body label and a neck label on a round bottle with a tapered neck.',
  },
  'semi-auto-round-bottle-labelling-machine': {
    summary: 'To apply a wrap-around label on a round-shape container.',
  },
  'vertical-wrap-around-labelling-machine': {
    summary: 'A semi-automatic machine to apply a wrap-around label on round bottles.',
  },
  // ── The 11 labellers below previously had no copy and all shared the
  // generic CATEGORY_SUMMARY (11 identical meta descriptions per locale).
  // Written 2026-12 from the descriptions of Auraplex's own demo videos on
  // youtube.com/@auraplex5219 (the videos now embedded on each page) — no
  // specs or claims beyond what those videos state.
  'semi-auto-wrap-around-labelling-machine': {
    summary:
      'Semi-automatic labeller for bottles and jars: a full wrap-around label on round containers, or separate front and back labels on oval and asymmetrical bottles, with a custom jig to hold odd shapes.',
  },
  'two-side-labelling-machine': {
    summary:
      'Labels both sides of a product in one pass — used on hand sanitizer and personal-care bottles, and suited to bottles, jars, cans and boxes. Heads, speed and configuration are tailored to your line.',
  },
  'custom-top-labelling-machine-with-checking-system': {
    summary:
      'Custom top labelling machine with a checking system, built for irregular-shaped bottles. A self-equalizing jig keeps each bottle level so every label lands in the same place, and each labelled product is checked on the line.',
  },
  'two-in-one-wrap-around-side-labelling-machine': {
    summary:
      'One machine, two jobs: full wrap-around labels on round bottles and side labels on flat-sided containers, with orientation positioning so the label lands at the same point on every product.',
  },
  'print-apply-top-labelling-machine': {
    summary:
      'Prints variable data such as batch numbers, dates or barcodes onto each label and applies it to the top of the product in the same pass — for food, beverage, pharmaceutical, cosmetic and logistics lines.',
  },
  'one-side-wrap-around-side-labelling-machine': {
    summary:
      'One-side labelling machine that applies full wrap-around labels to small and large oval metal cans. A custom jig positions each can; swap the jig set for other sizes and odd shapes. Label alignment within 1 mm.',
  },
  'top-labelling-machine-with-thermal-transfer-printer-auto-feeder': {
    summary:
      'Top labelling machine with an automatic feeder that separates and feeds products one at a time, and a thermal transfer printer that prints batch numbers and dates onto each label before it is applied.',
  },
  'top-labelling-machine-with-thermal-transfer-printer-auto-feeder-v2': {
    summary:
      'Updated version of our top labeller with thermal transfer printer and auto feeder: products are fed, coded and top-labelled in one continuous pass. Ask us how it compares with the first version for your product.',
  },
  'print-apply-labeller': {
    summary:
      'Print and apply labeller built around a TSC printer, with a pneumatic or servo tamp pad that presses each freshly printed label onto plastic containers, clamshell trays and punnets for a smooth, bubble-free finish.',
  },
  'flat-labelling-machine': {
    summary:
      'For labelling flat surfaces — the tops of boxes, cartons, lids, pouches and trays — with the label wiped down flat and bubble-free as the product travels along the conveyor.',
  },
  'flexy-applicator': {
    summary:
      'The Flexy is an adaptable label applicator, set up for different product shapes and label positions rather than one fixed job. Send us a sample and we will configure and test it on your product.',
  },
  'continuous-band-sealing-machine': {
    summary: 'Suitable to seal any light-weight plastic packaging on a continuous band.',
  },
  'continuous-band-sealing-machine-v2': {
    summary: 'Suitable to seal any light-weight plastic packaging on a continuous band.',
  },
  'ar600-3d-printer': {
    summary:
      'Locally built and supported 3D printer with HEPA filtration, automatic bed levelling, power-failure resume, a colour touchscreen and a filament run-out alarm.',
    specs: [
      { label: 'Bed levelling', value: 'Automatic (BLTouch)' },
      { label: 'Filtration', value: 'HEPA' },
      { label: 'Power-failure resume', value: 'Yes (LLRP)' },
      { label: 'Display', value: 'Colour touchscreen + USB' },
      { label: 'Filament', value: 'Run-out alarm + auto feed' },
    ],
  },
  'ar320-3d-printer': {
    summary:
      'Locally built and supported 3D printer with HEPA filtration, automatic bed levelling, power-failure resume, a colour touchscreen and a filament run-out alarm.',
    specs: [
      { label: 'Bed levelling', value: 'Automatic (BLTouch)' },
      { label: 'Filtration', value: 'HEPA' },
      { label: 'Power-failure resume', value: 'Yes (LLRP)' },
      { label: 'Display', value: 'Colour touchscreen + USB' },
      { label: 'Filament', value: 'Run-out alarm + auto feed' },
    ],
  },
  'ar220-3d-printer': {
    summary:
      'Locally built and supported 3D printer with a pause function, heated nozzle and cooling fan, and automatic filament feed.',
    specs: [
      { label: 'Pause / resume', value: 'Yes' },
      { label: 'Hot end', value: 'Heated nozzle + cooling fan' },
      { label: 'Filament', value: 'Auto feed' },
    ],
  },
};

/**
 * Clean cover renders imported from the original Auraplex CAD/render archive
 * (D:\WORK\Auraplex → public/products/real, via scripts/import-workimages.mjs).
 * These are watermark-free and higher quality than the scraped site images, so
 * where present they OVERRIDE both the cover and the gallery. Two of these
 * slugs (vertical-wrap-around, top-labelling-machine-v2,
 * custom-top-...-checking-system) previously had NO photo — this promotes them
 * out of the "photography pending" state. Only machines confidently identified
 * from the renders are listed; the rest keep their existing images / pending
 * state (no mismatched photos).
 */
const REAL_IMAGES: Record<string, string> = {
  'flexy-applicator': '/products/real/flexy-applicator.webp',
  'two-side-labelling-machine': '/products/real/two-side-labelling-machine.webp',
  'two-in-one-wrap-around-side-labelling-machine':
    '/products/real/two-in-one-wrap-around-side-labelling-machine.webp',
  'ar600-3d-printer': '/products/real/ar600-3d-printer.webp',
  'ar320-3d-printer': '/products/real/ar320-3d-printer.webp',
  'ar220-3d-printer': '/products/real/ar220-3d-printer.webp',
  'bottom-labelling-machine': '/products/real/bottom-labelling-machine.webp',
  'standard-top-labelling-machine': '/products/real/standard-top-labelling-machine.webp',
  'semi-auto-round-bottle-labelling-machine':
    '/products/real/semi-auto-round-bottle-labelling-machine.webp',
  'top-labelling-machine': '/products/real/top-labelling-machine.webp',
  'vertical-wrap-around-labelling-machine':
    '/products/real/vertical-wrap-around-labelling-machine.webp',
  'top-labelling-machine-v2': '/products/real/top-labelling-machine-v2.webp',
  'custom-top-labelling-machine-with-checking-system':
    '/products/real/custom-top-labelling-machine-with-checking-system-iso.webp',
  // Front & back = a dual-head two-sided labeller (the "LEGACY" render).
  'front-back-labelling-machine': '/products/real/front-back-labelling-machine.webp',
  // NOTE: for slugs that also have REAL_GALLERY_EXTRA entries below, the
  // cover above is slide 1 and the extras follow in listed order.
  // v2 is the same machine as the original Continuous Band Sealing — reuse its photo.
  'continuous-band-sealing-machine-v2': '/products/Continuous_Band_Sealing_Machine_6.png',
  // Representative real renders for the last three (closest archive match).
  'three-side-labelling-machine': '/products/real/three-side-labelling-machine.webp',
  'top-labelling-machine-with-corner-press-device':
    '/products/real/top-labelling-machine-with-corner-press-device.webp',
  'body-neck-labelling-machine': '/products/real/body-neck-labelling-machine.webp',
};

/**
 * Round 1 human-review corrections proposed for Friendy's PR review.
 * See docs/product-image-round1/changes.json for file hashes and review item IDs.
 * Filter catalogue references only; original assets and generated data stay intact.
 */
const GALLERY_EXCLUDE: Record<string, readonly string[]> = {
  "two-side-labelling-machine-with-corner-press": [
    "/products/Two_Side_Labelling_Machine_with_Corner_Press_3.webp",
    "/products/Two_Side_Labelling_Machine_with_Corner_Press_6.png",
    "/products/Two_Side_Labelling_Machine_with_Corner_Press_7.png",
    "/products/Two_Side_Labelling_Machine_with_Corner_Press_8.png",
    "/products/Two_Side_Labelling_Machine_with_Corner_Press_9.png",
    "/products/Two_Side_Labelling_Machine_with_Corner_Press_10.webp",
    "/products/Two_Side_Labelling_Machine_with_Corner_Press_12.webp"
  ],
  "semi-auto-wrap-around-labelling-machine": [
    "/products/Semi_Auto_Wrap_Around_Labelling_Machine_10.webp",
    "/products/Semi_Auto_Wrap_Around_Labelling_Machine_11.webp",
    "/products/Semi_Auto_Wrap_Around_Labelling_Machine_13.webp"
  ],
  "print-apply-top-labelling-machine": [
    "/products/Print_Apply_Top_Labelling_Machine_13.webp",
    "/products/Print_Apply_Top_Labelling_Machine_14.webp"
  ],
  "one-side-wrap-around-side-labelling-machine": [
    "/products/One_Side_Wrap_Around_Side_Labelling_Machine_4.webp",
    "/products/One_Side_Wrap_Around_Side_Labelling_Machine_7.webp"
  ],
  "top-labelling-machine-with-thermal-transfer-printer-auto-feeder": [
    "/products/Top_Labelling_Machine_with_Thermal_Transfer_Printer_Auto_Feeder_1.webp",
    "/products/Top_Labelling_Machine_with_Thermal_Transfer_Printer_Auto_Feeder_6.webp"
  ],
  "top-labelling-machine-with-thermal-transfer-printer-auto-feeder-v2": [
    "/products/Top_Labelling_Machine_with_Thermal_Transfer_Printer_Auto_Feeder_v2_0.webp",
    "/products/Top_Labelling_Machine_with_Thermal_Transfer_Printer_Auto_Feeder_v2_3.webp",
    "/products/Top_Labelling_Machine_with_Thermal_Transfer_Printer_Auto_Feeder_v2_5.webp",
    "/products/Top_Labelling_Machine_with_Thermal_Transfer_Printer_Auto_Feeder_v2_6.webp"
  ],
  "customized-bottom-labelling-machine": [
    "/products/Customized_Bottom_Labelling_Machine_2.webp",
    "/products/Customized_Bottom_Labelling_Machine_3.webp",
    "/products/Customized_Bottom_Labelling_Machine_5.webp"
  ],
  "egg-tray-labelling-machine": [
    "/products/Egg_Tray_Labelling_Machine_0.webp",
    "/products/Egg_Tray_Labelling_Machine_3.webp",
    "/products/Egg_Tray_Labelling_Machine_4.webp",
    "/products/Egg_Tray_Labelling_Machine_5.webp"
  ],
  "customized-top-labelling-machine": [
    "/products/Customized_Top_Labelling_Machine_7.jpg",
    "/products/Customized_Top_Labelling_Machine_8.jpg",
    "/products/Customized_Top_Labelling_Machine_9.png",
    "/products/Customized_Top_Labelling_Machine_10.png",
    "/products/Customized_Top_Labelling_Machine_11.png",
    "/products/Customized_Top_Labelling_Machine_12.png",
    "/products/Customized_Top_Labelling_Machine_14.webp",
    "/products/Customized_Top_Labelling_Machine_15.webp"
  ],
  "flat-labelling-machine": [
    "/products/Flat_Labelling_Machine_4.webp"
  ]
};

// Round 1: Correct Machine + Suitable as Cover (V3.2 item 1).
const COVER_FIX: Record<string, string> = {
  'two-side-labelling-machine-with-corner-press': '/products/Two_Side_Labelling_Machine_with_Corner_Press_2.webp',
};

/**
 * Curated extra gallery slides for slugs whose REAL_IMAGES cover otherwise
 * collapses the gallery to a single slide. Index 0 of REAL_IMAGES stays the
 * cover; these are appended after it, in declared order.
 */
const REAL_GALLERY_EXTRA: Record<string, readonly string[]> = {
  'custom-top-labelling-machine-with-checking-system': [
    '/products/real/custom-top-labelling-machine-with-checking-system-front.webp',
    '/products/real/custom-top-labelling-machine-with-checking-system.webp',
    '/products/real/custom-top-labelling-machine-with-checking-system-print-apply.webp',
  ],
};

/**
 * YouTube URL (or an ordered list of URLs) per machine. Accepts any of the
 * standard YouTube forms — `https://www.youtube.com/watch?v=…`,
 * `https://youtu.be/…`, `https://www.youtube.com/shorts/…` or an already-
 * embedded `https://www.youtube.com/embed/…` URL — the `youtubeId()` helper
 * in `lib/youtube.ts` normalises them.
 *
 * Each URL becomes its own video slide at the START of the product gallery,
 * in the order listed here, so a machine with four videos shows four video
 * slides before its photos. A single string behaves as a one-element array.
 * Omit a slug to show photos only.
 */
function normaliseVideos(entry: string | string[] | undefined): string[] {
  if (entry == null) return [];
  return Array.isArray(entry) ? entry : [entry];
}

const MACHINE_VIDEOS: Record<string, string | string[]> = {
  'continuous-band-sealing-machine': 'https://youtu.be/i4vZUt494pE',
  'customized-top-labelling-machine': [
    'https://youtu.be/eWdoGP3RS2o',
    'https://youtu.be/Nx6prup3wlU',
    'https://youtu.be/i6aIkXWRmEY',
    'https://youtu.be/4xqy99kqPtM',
  ],
  'flexy-applicator': [
    'https://youtu.be/_8JYeH4IO_4',
    'https://youtu.be/HchhooSToQk',
  ],
  'print-apply-top-labelling-machine': 'https://youtu.be/8Cehh7ofyxo',
  'semi-auto-wrap-around-labelling-machine': [
    'https://youtube.com/shorts/dMqoSAOJDh8',
    'https://youtube.com/shorts/VtdDNqeIm0g',
  ],
  'ar220-3d-printer': 'https://youtu.be/vG8tnCMUhOk',
  'body-neck-labelling-machine': 'https://youtu.be/HchhooSToQk',
  'bottom-labelling-machine': [
    'https://youtu.be/PXU1bcNzo8w',
    'https://youtu.be/XzLN0K6QiqU',
  ],
  'custom-top-labelling-machine-with-checking-system':
    'https://youtu.be/gJCWJMBeBao',
  'customized-bottom-labelling-machine': 'https://youtu.be/XzLN0K6QiqU',
  'egg-tray-labelling-machine': [
    'https://youtube.com/shorts/L04Kt0C-9YY',
    'https://youtube.com/shorts/8-j_mDqEiMo',
    'https://youtu.be/Ajoa1grEQVc',
  ],
  'flat-labelling-machine': 'https://youtu.be/8Cehh7ofyxo',
  // Catalog slug is `front-back-...`, not `front-and-back-...`.
  'front-back-labelling-machine': 'https://youtu.be/TuRzZXXXFoY',
  'one-side-wrap-around-side-labelling-machine': 'https://youtu.be/6mkj8wBDLGA',
  // Catalog uses UK spelling `labeller`.
  'print-apply-labeller': [
    'https://youtu.be/ohFWF2a2Tgs',
    'https://youtu.be/t7b2HRduU0Q',
  ],
  'semi-auto-round-bottle-labelling-machine':
    'https://youtube.com/shorts/dMqoSAOJDh8',
  'standard-top-labelling-machine': 'https://youtu.be/Nx6prup3wlU',
  'three-side-labelling-machine': 'https://youtu.be/9iykMzcPV98',
  'top-labelling-machine': 'https://youtu.be/kg2pScvzbEY',
  // Catalog slug is `...corner-press-device`, not `...corner-press`.
  'top-labelling-machine-with-corner-press-device': 'https://youtu.be/wm7H5Pb1pD4',
  'top-labelling-machine-with-thermal-transfer-printer-auto-feeder': [
    'https://youtu.be/kg2pScvzbEY',
    'https://youtu.be/B9kJFzhdYJI',
  ],
  'top-labelling-machine-with-thermal-transfer-printer-auto-feeder-v2': [
    'https://youtu.be/kg2pScvzbEY',
    'https://youtu.be/B9kJFzhdYJI',
  ],
  'two-in-one-wrap-around-side-labelling-machine': [
    'https://youtu.be/WoZUDI-xsl8',
    'https://youtu.be/5h_GR46ucXM',
  ],
  'two-side-labelling-machine': [
    'https://youtu.be/zh139YpWApQ',
    'https://youtu.be/mpLEu7-W484',
    'https://youtu.be/YsuxWY9NVfA',
  ],
  'two-side-labelling-machine-with-corner-press': [
    'https://youtu.be/jLNbumUR1FQ',
    'https://youtu.be/9Pq228iRtiM',
  ],
  // Catalog slug is `vertical-wrap-around-...`, not `vertical-wrap-around-side-...`.
  'vertical-wrap-around-labelling-machine': 'https://youtu.be/WoZUDI-xsl8',
};

/**
 * Search-title overrides for machines whose full name is too long for a 60
 * character <title> (Google cuts longer ones). Editable per machine in the
 * content admin's "Google (SEO)" tab; these are the built-in values.
 */
const MACHINE_SEO: Record<string, NonNullable<Machine['seo']>> = {
  'top-labelling-machine-with-thermal-transfer-printer-auto-feeder': {
    title: {
      en: 'Top Labeller with Thermal Transfer Printer | Auraplex',
      ms: 'Pelabel Atas dengan Pencetak Pindah Terma | Auraplex',
    },
  },
  'top-labelling-machine-with-thermal-transfer-printer-auto-feeder-v2': {
    title: {
      en: 'Top Labeller, Thermal Transfer Printer V2 | Auraplex',
      ms: 'Pelabel Atas, Pencetak Pindah Terma V2 | Auraplex',
    },
  },
};

export const MACHINES: Machine[] = MACHINES_RAW.map((m) => {
  const real = REAL_IMAGES[m.slug];
  const image = real ?? COVER_FIX[m.slug] ?? m.image;
  const extras = REAL_GALLERY_EXTRA[m.slug] ?? [];
  const gallery = real
    ? [real, ...extras]
    : m.gallery.filter((file) => !GALLERY_EXCLUDE[m.slug]?.includes(file));
  return {
    ...m,
    image,
    gallery: image ? [image, ...gallery.filter((file) => file !== image)] : gallery,
    featured: FEATURED_SLUGS.has(m.slug),
    summary: MACHINE_DETAILS[m.slug]?.summary ?? CATEGORY_SUMMARY[m.category],
    speed: null,
    monthlyPrice: null,
    specs: MACHINE_DETAILS[m.slug]?.specs ?? [],
    videos: normaliseVideos(MACHINE_VIDEOS[m.slug]),
    seo: MACHINE_SEO[m.slug],
  };
});

export function getMachine(slug: string): Machine | null {
  return MACHINES.find((m) => m.slug === slug) ?? null;
}

export function getMachinesByCategory(category?: Category): Machine[] {
  if (!category) return MACHINES;
  return MACHINES.filter((m) => m.category === category);
}

/** Machines with a verified cover image — surface these first in grids. */
export function getMachinesWithCover(): Machine[] {
  return MACHINES.filter((m) => m.image !== null);
}

export function getFeaturedMachines(): Machine[] {
  return MACHINES.filter((m) => m.featured && m.image !== null);
}

/** Pretty category label for UI. */
export function categoryLabel(category: Category): string {
  return category === 'labelling'
    ? 'Labelling'
    : category === 'packaging'
      ? 'Packaging'
      : 'Automation';
}

/**
 * Auto-derive feature tags from a machine's name. Names follow a stable
 * vocabulary on auraplex.com.my, so token-matching is reliable. Limited to
 * the 3 most-informative tags per machine to keep cards scannable.
 */
export function machineTags(m: Machine): string[] {
  // Always parse the canonical English name — tag regexes match English tokens
  // and must keep working when `m.name` has been localized.
  const n = (m.nameEn ?? m.name).toLowerCase();
  const tags: string[] = [];

  // Application style (mutually-exclusive — pick the most specific match)
  if (/print\s*[&\s]?\s*apply/.test(n)) tags.push('Print & Apply');
  else if (/wrap[\s-]?around/.test(n)) tags.push('Wrap-Around');
  else if (/flat/.test(n)) tags.push('Flat');

  // Position
  if (/two[\s-]?in[\s-]?one/.test(n)) tags.push('2-in-1');
  else if (/two[\s-]?side/.test(n)) tags.push('Two-Side');
  else if (/three[\s-]?side/.test(n)) tags.push('Three-Side');
  else if (/front[\s-]?[&\s]?[\s-]?back/.test(n)) tags.push('Front & Back');
  else if (/body[\s-]?[&\s]?[\s-]?neck/.test(n)) tags.push('Body & Neck');
  else if (/\btop\b/.test(n)) tags.push('Top');
  else if (/\bbottom\b/.test(n)) tags.push('Bottom');
  else if (/vertical/.test(n)) tags.push('Vertical');

  // Capability
  if (/checking|vision/.test(n)) tags.push('Vision');
  else if (/thermal\s*transfer/.test(n)) tags.push('Thermal Transfer');
  else if (/corner\s*press/.test(n)) tags.push('Corner Press');
  else if (/round\s*bottle/.test(n)) tags.push('Round Bottle');
  else if (/egg\s*tray/.test(n)) tags.push('Egg Tray');
  else if (/auto\s*feeder/.test(n)) tags.push('Auto Feeder');

  // Automation
  if (/semi[\s-]?auto/.test(n)) tags.push('Semi-Auto');

  // Custom flag — never first, treated as a modifier
  if (/customi[sz]ed|custom/.test(n) && !tags.includes('Vision')) {
    tags.push('Custom');
  }

  // Versioning
  const vMatch = n.match(/\bv(\d+)\b/);
  if (vMatch) tags.push(`v${vMatch[1]}`);

  return tags.slice(0, 3);
}

/** Counts per category (and total) — for filter UI. */
export function categoryCounts(): {
  all: number;
  labelling: number;
  packaging: number;
  automation: number;
} {
  return {
    all: MACHINES.length,
    labelling: MACHINES.filter((m) => m.category === 'labelling').length,
    packaging: MACHINES.filter((m) => m.category === 'packaging').length,
    automation: MACHINES.filter((m) => m.category === 'automation').length,
  };
}
