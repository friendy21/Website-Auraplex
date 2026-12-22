'use client';

import Image from 'next/image';
import { useRef, useState } from 'react';
import { youtubePoster } from '@/lib/youtube';
import { usePauseWhenHidden, youtubeEmbedSrc } from './youtube-player';

/**
 * Click-to-play YouTube embed (a "facade"): the page loads only a poster
 * image and a play button. The real player — and the cookies and ~1 MB of
 * scripts that come with it — is fetched only when a visitor presses play.
 *
 * A plain iframe costs every visitor that bandwidth and sets third-party
 * cookies on page load (Lighthouse flags the cookies under Best Practices),
 * even though most never watch the video. The product gallery uses the same
 * pattern for machine videos.
 */
export function YouTubeFacade({
  videoId,
  iframeTitle,
  playLabel,
}: {
  videoId: string;
  /** Accessible title of the player once it loads. */
  iframeTitle: string;
  /** Accessible name of the play button, e.g. "Play video". */
  playLabel: string;
}) {
  const [playing, setPlaying] = useState(false);
  const frameRef = useRef<HTMLIFrameElement>(null);
  // Switching browser tab or app pauses the video instead of letting it play on unseen.
  usePauseWhenHidden(frameRef, playing);

  return (
    <div className="relative aspect-video overflow-hidden border border-[color:var(--color-neutral-700)] bg-[color:var(--color-neutral-800)]">
      {playing ? (
        <iframe
          ref={frameRef}
          src={youtubeEmbedSrc(videoId)}
          title={iframeTitle}
          allow="autoplay; accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          aria-label={playLabel}
          className="group/play absolute inset-0 h-full w-full cursor-pointer"
        >
          {/* hqdefault is 4:3 with the 16:9 picture letterboxed inside it;
              object-cover on a 16:9 frame crops exactly the bars away. */}
          <Image
            src={youtubePoster(videoId)}
            alt=""
            fill
            unoptimized
            sizes="(max-width: 1600px) 100vw, 1600px"
            className="object-cover"
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[color:var(--color-ink)]/60 via-[color:var(--color-ink)]/20 to-transparent transition-opacity duration-300 group-hover/play:opacity-70"
          />
          <span
            aria-hidden="true"
            className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[color:var(--color-signal)] text-[color:var(--color-ink)] shadow-2xl transition-transform duration-300 group-hover/play:scale-110 md:h-20 md:w-20"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" className="ml-1 h-6 w-6 md:h-8 md:w-8">
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
        </button>
      )}
    </div>
  );
}
