'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { CursorSpotlight } from '@/components/motion/cursor-spotlight';
import { TiltCard } from '@/components/motion/tilt-card';
import { youtubeId, youtubeThumbnail } from '@/lib/youtube';

/**
 * A slide in the carousel: either a still image or a YouTube video. The video
 * slide shows a thumbnail with a play button until the user clicks it, at
 * which point it swaps in an autoplaying iframe.
 */
type Slide =
  | { kind: 'image'; src: string }
  | { kind: 'video'; id: string };

type Props = {
  /** Gallery images — index 0 is the cover. */
  images: string[];
  alt: string;
  productId: string;
  /** Optional YouTube URL. When present and parseable, becomes slide 0. */
  video?: string | null;
};

/**
 * ProductGallery — the product-detail hero gallery.
 *
 * MECHANISM: this was an <AnimatePresence> crossfade — one absolutely
 * positioned <motion.div> per `active` index, swapped on every thumbnail
 * click — plus a `useInView` gate on the thumbnail strip and a `layoutId`
 * ring that glided between thumbnails. All of it lived on motion/react, on
 * the LCP surface of every /products/[slug] page.
 *
 * It is now a NATIVE SCROLL-SNAP CARRIAGE (styles/motion/products.css). Every
 * view is a slide in a `scroll-snap-type: x mandatory` track; the thumbnails
 * scroll it, the scroll position feeds `active` back. That is a strict upgrade
 * on the buyer-facing surface:
 *   - touch users can now SWIPE the gallery, which was impossible before;
 *   - the snap, momentum and rubber-band are compositor-driven, so paging
 *     through six machine shots costs the main thread nothing;
 *   - only the cover is `priority`; the remaining slides sit outside the
 *     viewport horizontally, so the browser's own lazy-loading defers them
 *     (a stacked crossfade would have had to download every full-size shot).
 *
 * VIDEO (opt-in, slide 0): if a `video` URL is passed and it parses to a
 * YouTube id, a video slide is prepended BEFORE the image slides. It shows
 * the YouTube hqdefault thumbnail with a play affordance until the user
 * clicks it, at which point an autoplaying iframe takes over. Scrolling to
 * another slide resets the iframe back to the thumbnail (so we don't leave
 * a background video playing out of view). The slide count, the thumbnail
 * strip and the counter all include the video slide.
 *
 * VIEW-TRANSITION MORPH: the grid→detail morph uses
 * `viewTransitionName: product-${productId}` on the cover image. That morph
 * is a MATCH between two elements across a navigation; the destination has
 * to be the cover image at its final resting position. When a video is
 * present, the active slide on load is the video — the cover image sits
 * offscreen (one slide to the right), so morphing to it would animate the
 * card into an offscreen target. So the viewTransitionName is only applied
 * when there is NO video; products with a video forgo the morph.
 *
 * Preserved exactly: the `role="listbox"` / `role="option"` strip with its
 * `aria-selected` and per-thumbnail `aria-label`s, the ArrowLeft/ArrowRight
 * handler and its wrap-around, the shot counter, the X-Ray chip, the
 * `priority` on the cover.
 *
 * Reduced motion needs no JS branch any more: the smooth scroll comes from the
 * CSS `scroll-behavior` on the track, and the global block in globals.css
 * already forces `scroll-behavior: auto !important`.
 */
export function ProductGallery({ images, alt, productId, video }: Props) {
  const t = useTranslations('products.detail');
  const [active, setActive] = useState(0);
  const [videoPlaying, setVideoPlaying] = useState(false);

  const trackRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef(0);

  // Combined slide list: video first (if valid), then every image. We
  // memoize so the array identity is stable across renders — otherwise
  // useEffect watching `slides[active]` would retrigger every tick.
  const slides = useMemo<Slide[]>(() => {
    const videoIdValue = video ? youtubeId(video) : null;
    const imageSlides: Slide[] = images.map((src) => ({ kind: 'image', src }));
    return videoIdValue
      ? [{ kind: 'video', id: videoIdValue }, ...imageSlides]
      : imageSlides;
  }, [video, images]);

  const count = slides.length;
  const hasThumbs = count > 1;
  const hasVideo = slides[0]?.kind === 'video';

  // When the user swipes/clicks away from the video slide, swap the iframe
  // back to the thumbnail so the audio and any background costs stop.
  useEffect(() => {
    if (slides[active]?.kind !== 'video' && videoPlaying) {
      setVideoPlaying(false);
    }
  }, [active, slides, videoPlaying]);

  /**
   * Scroll position → active index. rAF-coalesced so a flick doesn't queue a
   * setState per scroll event, and it bails out when the index is unchanged,
   * so a whole swipe costs at most one render.
   */
  const onScroll = useCallback(() => {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      const el = trackRef.current;
      if (!el || el.clientWidth === 0) return;
      const i = Math.round(el.scrollLeft / el.clientWidth);
      const next = Math.min(Math.max(i, 0), count - 1);
      setActive((prev) => (prev === next ? prev : next));
    });
  }, [count]);

  useEffect(
    () => () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    },
    [],
  );

  /** Scroll the track to a slide. `scroll-behavior: smooth` lives in CSS so
   *  reduced-motion users get an instant jump via the global override. */
  const goTo = useCallback(
    (index: number) => {
      const next = ((index % count) + count) % count;
      setActive(next);
      const el = trackRef.current;
      if (el) el.scrollTo({ left: next * el.clientWidth });
    },
    [count],
  );

  return (
    <div>
      <TiltCard intensity={3}>
        <div
          className="pgal-frame group relative aspect-[4/3] overflow-hidden border border-[color:var(--color-neutral-700)] bg-[color:var(--color-neutral-800)]"
          data-cursor="caliper"
        >
          <CursorSpotlight size={420} intensity={0.18} />

          {/* Snap track — one slide per view. */}
          <div ref={trackRef} onScroll={onScroll} className="pgal-track absolute inset-0 flex">
            {slides.map((slide, i) => {
              if (slide.kind === 'video') {
                // Video slide: thumbnail with play overlay, or iframe once
                // the user has clicked play. The iframe is only mounted
                // after the click, so it costs nothing on first paint.
                return (
                  <div
                    key={`video-${slide.id}`}
                    className="pgal-slide pgal-slide--video relative h-full w-full shrink-0"
                  >
                    {videoPlaying ? (
                      <iframe
                        src={`https://www.youtube-nocookie.com/embed/${slide.id}?autoplay=1&rel=0&modestbranding=1&playsinline=1`}
                        title={t('video.iframeTitle', { name: alt })}
                        allow="autoplay; accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        referrerPolicy="strict-origin-when-cross-origin"
                        allowFullScreen
                        className="absolute inset-0 h-full w-full"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setVideoPlaying(true)}
                        aria-label={t('gallery.playVideo')}
                        className="pgal-play group/play absolute inset-0 h-full w-full cursor-pointer"
                      >
                        <Image
                          src={youtubeThumbnail(slide.id)}
                          alt=""
                          fill
                          priority
                          sizes="(max-width: 1024px) 100vw, 60vw"
                          className="object-cover"
                        />
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-[color:var(--color-ink)]/60 via-[color:var(--color-ink)]/20 to-transparent transition-opacity duration-300 group-hover/play:opacity-70"
                        />
                        <span
                          aria-hidden="true"
                          className="pgal-play__disc absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[color:var(--color-signal)] text-[color:var(--color-ink)] shadow-2xl transition-transform duration-300 group-hover/play:scale-110 md:h-20 md:w-20"
                        >
                          <svg
                            viewBox="0 0 24 24"
                            fill="currentColor"
                            className="ml-1 h-6 w-6 md:h-8 md:w-8"
                          >
                            <path d="M8 5v14l11-7z" />
                          </svg>
                        </span>
                      </button>
                    )}
                  </div>
                );
              }

              // Image slide. The viewTransition morph only applies when
              // there is NO video — see the component-level comment.
              const imageIndex = hasVideo ? i - 1 : i;
              const isCoverImage = imageIndex === 0;
              const shouldMorph = !hasVideo && isCoverImage && active === i;
              return (
                <div key={slide.src} className="pgal-slide relative h-full w-full shrink-0">
                  <Image
                    src={slide.src}
                    alt={isCoverImage ? alt : `${alt} — ${t('gallery.viewSuffix', { n: imageIndex + 1 })}`}
                    fill
                    sizes="(max-width: 1024px) 100vw, 60vw"
                    priority={isCoverImage}
                    className="object-contain p-4 md:p-8 lg:p-12 transition-[filter] duration-500 ease-out group-hover:[filter:invert(0.92)_hue-rotate(180deg)_grayscale(0.25)_contrast(1.05)]"
                    style={
                      shouldMorph
                        ? ({ viewTransitionName: `product-${productId}` } as CSSProperties)
                        : undefined
                    }
                  />
                </div>
              );
            })}
          </div>

          {/* X-RAY chip */}
          <div
            className="absolute top-4 right-4 font-mono text-[9px] uppercase tracking-[0.3em] text-[color:var(--color-signal)] border border-[color:var(--color-signal)]/40 px-2 py-1 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none z-10"
            aria-hidden="true"
          >
            ◉ X-Ray
          </div>

          {/* Shot counter */}
          {hasThumbs && (
            <div className="absolute bottom-4 right-4 font-mono text-[9px] uppercase tracking-[0.3em] text-[color:var(--color-steel-soft)] bg-[color:var(--color-ink)]/70 backdrop-blur-sm px-2 py-1 z-10 pointer-events-none">
              {active + 1} / {count}
            </div>
          )}
        </div>
      </TiltCard>

      {/* Thumbnail strip */}
      {hasThumbs && (
        <div className="mt-3 space-y-3">
          <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-[color:var(--color-steel)]">
            {t('galleryLabel', { count })}
          </div>
          <div
            role="listbox"
            aria-label={t('gallery.aria', { name: alt })}
            className="grid grid-cols-4 md:grid-cols-6 gap-3"
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') {
                e.preventDefault();
                goTo(active + 1);
              } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                goTo(active - 1);
              }
            }}
          >
            {slides.map((slide, i) => {
              const isActive = i === active;
              const key = slide.kind === 'video' ? `video-${slide.id}` : slide.src;
              const label =
                slide.kind === 'video'
                  ? t('gallery.showVideo')
                  : t('gallery.showView', { n: (hasVideo ? i - 1 : i) + 1 });
              return (
                <button
                  key={key}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  aria-label={label}
                  onClick={() => goTo(i)}
                  /* `--i` drives the entrance stagger in products.css. Capped
                     at 10 to reproduce framer's Math.min(i * 0.05, 0.5). */
                  style={{ '--i': Math.min(i, 10) } as CSSProperties}
                  className="pgal-thumb relative aspect-square border border-[color:var(--color-neutral-700)] bg-[color:var(--color-neutral-800)] cursor-pointer overflow-hidden transition-colors duration-300 hover:border-[color:var(--color-signal)]/60 focus-visible:outline-2 focus-visible:outline-[color:var(--color-signal)] focus-visible:outline-offset-2"
                >
                  {slide.kind === 'video' ? (
                    <>
                      <Image
                        src={youtubeThumbnail(slide.id)}
                        alt=""
                        fill
                        sizes="(max-width: 768px) 25vw, 12vw"
                        className={`object-cover transition-[transform,opacity] duration-300 ${
                          isActive ? 'opacity-100' : 'opacity-60 hover:opacity-100 hover:scale-[1.05]'
                        }`}
                      />
                      <span
                        aria-hidden="true"
                        className="absolute inset-0 bg-[color:var(--color-ink)]/40"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute left-1/2 top-1/2 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[color:var(--color-signal)] text-[color:var(--color-ink)]"
                      >
                        <svg viewBox="0 0 24 24" fill="currentColor" className="ml-0.5 h-3 w-3">
                          <path d="M8 5v14l11-7z" />
                        </svg>
                      </span>
                    </>
                  ) : (
                    <Image
                      src={slide.src}
                      alt=""
                      fill
                      sizes="(max-width: 768px) 25vw, 12vw"
                      className={`object-contain p-2 transition-[transform,opacity] duration-300 ${
                        isActive ? 'opacity-100' : 'opacity-60 hover:opacity-100 hover:scale-[1.05]'
                      }`}
                    />
                  )}
                  <span
                    aria-hidden="true"
                    className="pgal-thumb__ring absolute inset-0 border-2 border-[color:var(--color-signal)] pointer-events-none"
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
