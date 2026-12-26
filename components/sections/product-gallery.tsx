'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { CursorSpotlight } from '@/components/motion/cursor-spotlight';
import { TiltCard } from '@/components/motion/tilt-card';
import { youtubeId, youtubePoster } from '@/lib/youtube';
import { usePauseWhenHidden, youtubeEmbedSrc } from './youtube-player';

/**
 * A slide in the carousel: either a still image or a YouTube video. The video
 * slide shows a thumbnail with a play button until the user clicks it, at
 * which point it swaps in an autoplaying iframe.
 *   - `ordinal` on a video slide (1-based) numbers it among sibling videos
 *     for the aria label when more than one video is present.
 */
type Slide =
  | { kind: 'image'; src: string }
  | { kind: 'video'; id: string; ordinal: number };

type Props = {
  /** Gallery images — index 0 is the cover. */
  images: string[];
  alt: string;
  /** Description of each photo from the content admin, by image path, already
   *  in the page language. Photos without one get `alt` (+ view number). */
  photoAlts?: Record<string, string>;
  productId: string;
  /** YouTube URLs, in order. Each becomes a video slide BEFORE the images. */
  videos?: string[];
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
 *   - only the first slide is `priority`; the remaining slides sit outside the
 *     viewport horizontally, so the browser's own lazy-loading defers them
 *     (a stacked crossfade would have had to download every full-size shot).
 *
 * VIDEOS (opt-in, prepended): if the `videos` prop is non-empty, each URL
 * becomes a video slide BEFORE the image slides, in the order given. A
 * machine with four demo videos shows four video slides, then its photos.
 * Each video slide renders the YouTube hqdefault thumbnail with a cerulean
 * play affordance; clicking swaps the thumbnail for an autoplaying
 * youtube-nocookie iframe. Only ONE video can play at a time — scrolling to
 * another slide (video or image) resets the playing slide back to its
 * thumbnail so we don't leave audio playing out of view, and leaving the
 * browser tab pauses it (components/sections/youtube-player.ts).
 *
 * VIEW-TRANSITION MORPH: the grid→detail morph uses
 * `viewTransitionName: product-${productId}` on the cover image. That morph
 * is a MATCH between two elements across a navigation; the destination has
 * to be the cover image at its final resting position. When videos are
 * present, the active slide on load is the first video — the cover image
 * sits offscreen (one or more slides to the right), so morphing to it would
 * animate the card into an offscreen target. So the viewTransitionName is
 * only applied when there are NO videos; products with videos forgo the
 * morph.
 *
 * THUMBNAILS: plain toggle buttons (`aria-pressed`) in a labelled group. They
 * used to claim `role="listbox"`, but the arrow keys only moved the selection
 * and left focus behind, so the pattern was announced and not delivered. On
 * phones they sit in one row that scrolls sideways: ten slides used to wrap to
 * three rows and push the quote buttons off the first screen.
 *
 * Preserved exactly: the per-thumbnail `aria-label`s, the shot counter, the
 * X-Ray chip, and the `priority` on the first slide (the video poster, or the
 * cover photo when there is no video).
 *
 * Reduced motion needs no JS branch any more: the smooth scroll comes from the
 * CSS `scroll-behavior` on the track, and the global block in globals.css
 * already forces `scroll-behavior: auto !important`.
 */
export function ProductGallery({ images, alt, photoAlts, productId, videos = [] }: Props) {
  const t = useTranslations('products.detail');
  const [active, setActive] = useState(0);

  /**
   * Which slide's video is currently playing, if any. Only one video can be
   * mounted-as-iframe at a time — the others stay as thumbnail buttons.
   *
   * Reset happens in `applyActive` below, i.e. in the event handler that moves
   * to a new slide, not in a useEffect. The react-hooks/set-state-in-effect
   * rule rejects "setState inside useEffect watching state" because it costs
   * an extra render; driving the reset from the user event skips that render.
   */
  const [playingSlideIndex, setPlayingSlideIndex] = useState<number | null>(null);

  const trackRef = useRef<HTMLDivElement>(null);
  const thumbsRef = useRef<HTMLDivElement>(null);
  /** The one video iframe that exists while a video plays. */
  const playerRef = useRef<HTMLIFrameElement>(null);
  // Leaving the browser tab (or app) pauses the playing video.
  usePauseWhenHidden(playerRef, playingSlideIndex !== null);

  const rafRef = useRef(0);
  // Set by a thumbnail tap while the track smooth-scrolls to that slide:
  // the slides passed on the way must not each become active (the strip
  // would flicker 2, 3, 4… and swing back and forth). Expires on its own in
  // case a swipe interrupts the scroll before it arrives.
  const scrollTargetRef = useRef<{ index: number; until: number } | null>(null);
  /** Mirror of `active` for use inside the rAF callback below, where we don't
   *  want to depend on a stale closure of `active` to decide whether the slide
   *  actually changed. Kept in sync by `applyActive`. */
  const activeRef = useRef(0);

  // Parse every URL to an id, drop anything that doesn't resolve, and build
  // the final slide list: valid videos first (in order), then images.
  const slides = useMemo<Slide[]>(() => {
    const videoIds = videos
      .map((url) => youtubeId(url))
      .filter((id): id is string => id !== null);
    const videoSlides: Slide[] = videoIds.map((id, i) => ({
      kind: 'video',
      id,
      ordinal: i + 1,
    }));
    const imageSlides: Slide[] = images.map((src) => ({ kind: 'image', src }));
    return [...videoSlides, ...imageSlides];
  }, [videos, images]);

  const count = slides.length;
  const hasThumbs = count > 1;

  // Count video slides so we know whether to render the numbered aria labels
  // (which only make sense when a product has more than one video).
  const videoCount = useMemo(
    () => slides.reduce((n, s) => n + (s.kind === 'video' ? 1 : 0), 0),
    [slides],
  );
  const hasVideo = videoCount > 0;

  /**
   * Move to a new slide index. Callers: `onScroll` (user swipe) and `goTo`
   * (thumbnail click). Any slide change —
   * video OR image — also resets playback, so a swipe away from a playing
   * video swaps its iframe back to a thumbnail; the audio and the network
   * cost stop with it. This runs inside a user event handler, not a
   * useEffect, so it costs at most one render per slide change.
   */
  const applyActive = useCallback((next: number) => {
    if (activeRef.current === next) return;
    activeRef.current = next;
    setActive(next);
    setPlayingSlideIndex(null);
    // Keep the active thumbnail in view in the phone's one-row strip (a no-op
    // from md up, where the strip is a grid that doesn't scroll).
    const strip = thumbsRef.current;
    const thumb = strip?.children[next] as HTMLElement | undefined;
    if (strip && thumb) {
      strip.scrollTo({ left: thumb.offsetLeft - (strip.clientWidth - thumb.offsetWidth) / 2 });
    }
  }, []);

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
      const target = scrollTargetRef.current;
      if (target) {
        if (next !== target.index && performance.now() < target.until) return;
        scrollTargetRef.current = null;
      }
      applyActive(next);
    });
  }, [count, applyActive]);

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
      applyActive(index);
      const el = trackRef.current;
      if (el) {
        scrollTargetRef.current = { index, until: performance.now() + 1000 };
        el.scrollTo({ left: index * el.clientWidth });
      }
    },
    [applyActive],
  );

  const playLabel = useCallback(
    (ordinal: number) =>
      videoCount > 1
        ? t('gallery.playVideoN', { n: ordinal })
        : t('gallery.playVideo'),
    [t, videoCount],
  );
  const showLabel = useCallback(
    (ordinal: number) =>
      videoCount > 1
        ? t('gallery.showVideoN', { n: ordinal })
        : t('gallery.showVideo'),
    [t, videoCount],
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
                const isPlaying = playingSlideIndex === i;
                return (
                  <div
                    key={`video-${i}-${slide.id}`}
                    className="pgal-slide pgal-slide--video relative h-full w-full shrink-0"
                  >
                    {isPlaying ? (
                      <iframe
                        ref={playerRef}
                        src={youtubeEmbedSrc(slide.id)}
                        title={t('video.iframeTitle', { name: alt })}
                        allow="autoplay; accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        referrerPolicy="strict-origin-when-cross-origin"
                        allowFullScreen
                        className="absolute inset-0 h-full w-full"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPlayingSlideIndex(i)}
                        aria-label={playLabel(slide.ordinal)}
                        className="pgal-play group/play absolute inset-0 h-full w-full cursor-pointer"
                      >
                        <Image
                          src={youtubePoster(slide.id)}
                          alt=""
                          fill
                          // The first slide is the page's LCP element. The poster is a
                          // tiny 480x360 image (a local copy under /yt/, or YouTube's own
                          // thumbnail), so the optimiser would only add a round trip.
                          unoptimized
                          priority={i === 0}
                          fetchPriority={i === 0 ? 'high' : undefined}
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

              // Image slide. The viewTransition morph only applies when there
              // are NO videos — see the component-level comment. imageIndex
              // is 0 for the cover photograph regardless of how many videos
              // precede it in the slide list.
              const imageIndex = i - videoCount;
              const isCoverImage = imageIndex === 0;
              // Only the slide shown on load is preloaded. With videos the cover
              // photo is the second slide, off-screen; preloading it would
              // compete with the video poster for the LCP bandwidth.
              const isFirstSlide = i === 0;
              const shouldMorph = !hasVideo && isCoverImage && active === i;
              return (
                <div key={slide.src} className="pgal-slide relative h-full w-full shrink-0">
                  <Image
                    src={slide.src}
                    alt={
                      photoAlts?.[slide.src] ||
                      (isCoverImage ? alt : `${alt} — ${t('gallery.viewSuffix', { n: imageIndex + 1 })}`)
                    }
                    fill
                    sizes="(max-width: 1024px) 100vw, 60vw"
                    priority={isFirstSlide}
                    fetchPriority={isFirstSlide ? 'high' : undefined}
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
            className="absolute top-4 right-4 font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-signal)] border border-[color:var(--color-signal)]/40 px-2 py-1 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none z-10"
            aria-hidden="true"
          >
            ◉ X-Ray
          </div>

          {/* Shot counter */}
          {hasThumbs && (
            <div className="absolute bottom-4 right-4 font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-steel-soft)] bg-[color:var(--color-ink)]/70 backdrop-blur-sm px-2 py-1 z-10 pointer-events-none">
              {active + 1} / {count}
            </div>
          )}
        </div>
      </TiltCard>

      {/* Thumbnail strip */}
      {hasThumbs && (
        <div className="mt-3 space-y-3">
          <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-steel)]">
            {t('gallery.countLabel', { images: images.length, videos: videoCount })}
          </div>
          <div
            ref={thumbsRef}
            role="group"
            aria-label={t('gallery.aria', { name: alt })}
            className="pgal-thumbs relative flex gap-3 md:grid md:grid-cols-6"
          >
            {slides.map((slide, i) => {
              const isActive = i === active;
              const key = slide.kind === 'video' ? `video-${i}-${slide.id}` : slide.src;
              const label =
                slide.kind === 'video'
                  ? showLabel(slide.ordinal)
                  : t('gallery.showView', { n: i - videoCount + 1 });
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={isActive}
                  aria-label={label}
                  onClick={() => goTo(i)}
                  /* `--i` drives the entrance stagger in products.css. Capped
                     at 10 to reproduce framer's Math.min(i * 0.05, 0.5). */
                  style={{ '--i': Math.min(i, 10) } as CSSProperties}
                  className="pgal-thumb relative aspect-square w-1/5 shrink-0 md:w-auto border border-[color:var(--color-neutral-700)] bg-[color:var(--color-neutral-800)] cursor-pointer overflow-hidden transition-colors duration-300 hover:border-[color:var(--color-signal)]/60 focus-visible:outline-2 focus-visible:outline-[color:var(--color-signal)] focus-visible:outline-offset-2"
                >
                  {slide.kind === 'video' ? (
                    <>
                      <Image
                        src={youtubePoster(slide.id)}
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
