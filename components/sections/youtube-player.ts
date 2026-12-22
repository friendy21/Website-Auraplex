'use client';

import { useEffect, type RefObject } from 'react';

const YT_ORIGIN = 'https://www.youtube-nocookie.com';

/**
 * Embed address for a click-to-play video. `enablejsapi` lets this page send the
 * player commands (see pauseYouTube); `origin` tells YouTube which page is
 * allowed to. Only called after a click, so `window` is always there.
 */
export function youtubeEmbedSrc(id: string): string {
  const origin = encodeURIComponent(window.location.origin);
  return `${YT_ORIGIN}/embed/${id}?autoplay=1&rel=0&modestbranding=1&playsinline=1&enablejsapi=1&origin=${origin}`;
}

/** Pause the player inside `frame`, keeping its place so it can be resumed. */
export function pauseYouTube(frame: HTMLIFrameElement | null): void {
  frame?.contentWindow?.postMessage(
    JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }),
    YT_ORIGIN,
  );
}

/**
 * While `playing`, pause the video whenever the visitor leaves the page: they
 * switch to another browser tab, switch apps, lock their phone or navigate away.
 * Without this the video keeps playing its sound in the background.
 */
export function usePauseWhenHidden(frame: RefObject<HTMLIFrameElement | null>, playing: boolean) {
  useEffect(() => {
    if (!playing) return;
    const pause = () => pauseYouTube(frame.current);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') pause();
    };
    document.addEventListener('visibilitychange', onVisibility);
    // pagehide covers leaving the page entirely (and mobile app switches that skip visibilitychange).
    window.addEventListener('pagehide', pause);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', pause);
    };
  }, [frame, playing]);
}
