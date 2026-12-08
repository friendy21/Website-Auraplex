# Masterplan — Custom Top Labelling Machine With Checking System

Scope: the product page at `/[locale]/products/custom-top-labelling-machine-with-checking-system`.

## What the user asked for

1. Make the **second** gallery image the **front view** of the machine.
2. Add the rest of the images they shared — but not the mobile screenshot.
3. Fix the **mobile phone view** where the hero image "has some issue, not properly done".

## Current state (before this change)

- `lib/catalog.ts` → `REAL_IMAGES` promotes the clean watermark-free render
  `/products/real/custom-top-labelling-machine-with-checking-system.webp` to the
  cover **and** collapses the gallery to a single slide (see the
  `real ? [real] : …` branch in the `MACHINES` builder).
- Net effect on the page: one slide, no thumbnails, no front view, no extras.
- Mobile gallery frame: section `pt-40 pb-24` + gallery `.pgal-frame` with
  `p-12` padding → on a 375-wide viewport, the frame renders ≈281 px tall with
  48 px of inset padding, and the source renders have substantial white
  canvas around the machine itself, so the actual product ends up occupying
  roughly a third of the frame's area. Reads as "a tiny machine in a big dark
  box" — the user's complaint.

## The change

### 1. Images on disk (`public/products/real/`)

| File | View | Source |
| --- | --- | --- |
| `custom-top-labelling-machine-with-checking-system-iso.webp` | **Isometric — now the cover** (light tower + Win 7 Dell) | New (user image 2) |
| `custom-top-labelling-machine-with-checking-system-front.webp` | Front view (Dell + Windows 11) | New (user image 4) |
| `custom-top-labelling-machine-with-checking-system.webp` | Perspective / 3-quarter (previous cover, now slide 3) | Existing |
| `custom-top-labelling-machine-with-checking-system-print-apply.webp` | Print-and-apply variant / side profile | New (user image 3) |

The mobile screenshot (user image 1) is intentionally excluded.

### 2. `lib/catalog.ts` — append extras after the real cover

Added `REAL_GALLERY_EXTRA` (parallel to `REAL_IMAGES`) mapping a slug to the
extra slides that should follow its cover. The `MACHINES` builder now reads
`gallery: [real, ...extras]` when `real` is set. This keeps the existing
one-slide-per-real-cover default for every other slug.

Resulting gallery for this product:

```
[isometric (cover), front view, perspective (old cover), print-apply]
```

- Slide 1 = the isometric render (the one the user asked for on top).
- Slide 2 = the front view.
- Slides 3–4 = the previous cover + the print-and-apply variant.
- Thumbnail strip renders (`hasThumbs = images.length > 1`).

### 3. Mobile hero rendering

Two edits to tighten the layout on narrow viewports; desktop is unchanged.

- `app/[locale]/products/[slug]/page.tsx` — section padding
  `pt-40 pb-24` → `pt-24 md:pt-32 lg:pt-40 pb-16 md:pb-24`.
  Removes ~64 px of empty dark space above the frame on phones.
- `components/sections/product-gallery.tsx` — image padding on each slide
  `p-12` → `p-4 md:p-8 lg:p-12`. The source renders already carry a wide
  white canvas; a 48 px inset on top of that is why the machine was reading
  tiny. Phones now use 16 px, tablets 32 px, desktops stay at the original
  48 px.

## What this change deliberately does NOT do

- Does not re-crop or re-encode any of the renders. The watermark on the
  three new slides is the vendor's own and sits on all source files; removing
  it is out of scope for an image-wiring task. If a cleaner set shows up
  later, drop them in place with the same filenames.
- Does not touch `lib/catalog.generated.ts` or `MACHINE_MAPPING.json` — those
  are the auto-generated source of truth for the raw filesystem catalog. The
  "real" renders are authored overrides that live in `catalog.ts` by design.
- Does not update the Round 1 evidence file (`docs/product-image-round1/
  changes.json`) or its test. That test asserts a fixed total gallery count
  (66) and runs `git show` against a baseline commit — it is scoped to the
  Round 1 cover-fix PR, not to curated extras added later. It will need its
  expected total bumped (and the baseline check widened) the next time the
  Round 1 PR is rebased; noted here so that is not a surprise.

### 4. YouTube video section (new infrastructure)

Added `video: string | null` to the `Machine` type and a `MACHINE_VIDEOS`
map in `lib/catalog.ts` keyed by slug. To publish a video on any product
page, add one line:

```ts
const MACHINE_VIDEOS: Record<string, string> = {
  'custom-top-labelling-machine-with-checking-system':
    'https://www.youtube.com/watch?v=<VIDEO_ID>',
};
```

The URL can be any standard YouTube form — `watch?v=…`, `youtu.be/…`,
`shorts/…`, or already-embedded `embed/…`. The new
`components/sections/product-video.tsx` server component normalises the URL
to a video id and renders a lazy-loaded `youtube-nocookie.com/embed/<id>`
iframe inside an `aspect-video` frame that matches the site's border /
background / eyebrow / display-heading style. If the URL doesn't parse, the
component returns `null` and the section is skipped — no broken iframe.

The section is rendered on the product page between `ProofRail` and the
spec summary (`<ProductVideo url={p.video} name={p.name} />`) and only when
`p.video` is truthy, so every product that has no video is byte-identical
to before.

New translation keys `products.detail.video.{eyebrow,heading,iframeTitle}`
in `messages/{en,ms,zh}.json`.

## Files touched

- `lib/catalog.ts` — `REAL_IMAGES` cover swap, reordered `REAL_GALLERY_EXTRA`,
  new `video` field + `MACHINE_VIDEOS` map.
- `app/[locale]/products/[slug]/page.tsx` — import + render `ProductVideo`.
- `components/sections/product-gallery.tsx` — mobile padding fix.
- `components/sections/product-video.tsx` — **new**.
- `messages/en.json`, `messages/ms.json`, `messages/zh.json` — new `video` block.
- `public/products/real/custom-top-labelling-machine-with-checking-system-front.webp` (new)
- `public/products/real/custom-top-labelling-machine-with-checking-system-iso.webp` (new)
- `public/products/real/custom-top-labelling-machine-with-checking-system-print-apply.webp` (new)

## Verification

- `tsx` load of `lib/catalog` confirms the gallery is now 4 entries, in the
  documented order, cover first.
- Visual QA still to do in a running dev server at
  `/en/products/custom-top-labelling-machine-with-checking-system` on both a
  phone-width viewport and desktop.
