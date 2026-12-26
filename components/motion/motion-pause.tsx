'use client';

import { useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Pause, Play } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * A Pause/Play button for a looping CSS band (WCAG 2.2.2: moving content that
 * runs for more than five seconds needs a way to stop it without a mouse).
 * Pausing sets `data-motion-paused`, and a rule in globals.css stops every
 * animation inside. Hidden under reduced motion, where the bands are frozen.
 */
export function MotionPause({
  children,
  className,
  buttonClassName,
}: {
  children: ReactNode;
  className?: string;
  buttonClassName?: string;
}) {
  const t = useTranslations('common');
  const [paused, setPaused] = useState(false);
  return (
    <div className={cn('relative', className)} data-motion-paused={paused || undefined}>
      {children}
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-pressed={paused}
        className={cn(
          'absolute right-2 top-1/2 z-10 inline-flex size-11 -translate-y-1/2 items-center justify-center border border-[color:var(--color-neutral-700)] bg-[color:var(--color-ink)] text-[color:var(--color-paper)] transition-colors hover:border-[color:var(--color-signal)] motion-reduce:hidden',
          buttonClassName,
        )}
      >
        {paused ? <Play className="size-3.5" aria-hidden="true" /> : <Pause className="size-3.5" aria-hidden="true" />}
        <span className="sr-only">{t(paused ? 'playMotion' : 'pauseMotion')}</span>
      </button>
    </div>
  );
}
