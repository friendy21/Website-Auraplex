'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Pause, Play } from 'lucide-react';

// Real, verifiable recognition + positioning — sourced from the live site
// (auraplex.com.my) and the committed catalogue. No fabricated customer
// quotes; every line is true and on the record. Content lives in
// messages/*.json → home.testimonials.items so it translates with the locale.
type Testimonial = { quote: string; author: string };

/**
 * Two-row marquee, opposite directions. Row 1 carries the quotes in display
 * type at 60s/loop; row 2 carries attributions in mono signal-cerulean at 45s
 * (different rates = depth).
 *
 * Hover behavior — on entry of any quote:
 *   - Both rows freeze (CSS animation-play-state via :has() ancestor)
 *   - The hovered quote: opacity 1, color signal, underline draws in
 *   - Siblings: opacity 0.35, slight blur
 *   - Listening attribution row tracks the active index by aria-relationship
 *
 * Pausing without a mouse (WCAG 2.2.2): the button beside the eyebrow, a tap on
 * the rows, or keyboard focus on a quote. Focus is matched with :focus-visible,
 * not :focus-within: a tap also leaves focus on the quote, and the rows would
 * then stay frozen after the visitor pressed Play.
 *
 * The movement itself is pure CSS — no JS scroll, no rAF cost.
 */
export function TestimonialMarquee() {
  const t = useTranslations('home.testimonials');
  const tCommon = useTranslations('common');
  const TESTIMONIALS = t.raw('items') as Testimonial[];
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const doubled = [...TESTIMONIALS, ...TESTIMONIALS];

  return (
    <section className="py-24 lg:py-32 overflow-hidden border-y border-[color:var(--color-neutral-700)] bg-[color:var(--color-ink)]">
      <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-16 mx-auto max-w-[1600px] px-6 lg:px-12 flex items-center gap-3">
        <span className="h-px w-12 bg-[color:var(--color-signal)]" />
        {t('eyebrow')}
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          className="-my-3.5 ml-auto shrink-0 inline-flex min-h-11 items-center gap-2 border border-[color:var(--color-neutral-700)] bg-[color:var(--color-ink)] px-4 font-mono text-[11px] uppercase tracking-[0.2em] text-[color:var(--color-paper)] transition-colors hover:border-[color:var(--color-signal)] motion-reduce:hidden"
        >
          {paused ? <Play className="size-3.5" aria-hidden="true" /> : <Pause className="size-3.5" aria-hidden="true" />}
          {/* Icon only on phones: beside the eyebrow there is no room for the words. */}
          <span className="max-sm:sr-only">{tCommon(paused ? 'playMotion' : 'pauseMotion')}</span>
        </button>
      </div>

      {/* Edge-faded marquee container. Both rows live inside so a single hover,
          focused quote or tap can pause both. */}
      <div
        className="group/marquee lean relative"
        data-paused={paused || undefined}
        onClick={() => setPaused((p) => !p)}
        style={{
          WebkitMaskImage:
            'linear-gradient(to right, transparent 0, #000 5%, #000 95%, transparent 100%)',
          maskImage:
            'linear-gradient(to right, transparent 0, #000 5%, #000 95%, transparent 100%)',
        }}
      >
        {/* ── Row 1 — quotes in display type, 60s left ── */}
        <div className="flex gap-20 whitespace-nowrap animate-[scroll-x_60s_linear_infinite] group-hover/marquee:[animation-play-state:paused] group-has-[:focus-visible]/marquee:[animation-play-state:paused] group-data-[paused]/marquee:[animation-play-state:paused] mb-10">
          {doubled.map((t, i) => {
            const idx = i % TESTIMONIALS.length;
            const isActive = activeIdx === idx;
            const dim = activeIdx !== null && !isActive;
            // The second copy exists purely for the seamless CSS loop —
            // hide it from assistive tech and the tab order, otherwise
            // screen readers announce every quote twice and keyboard
            // users tab through phantom duplicates.
            const isDuplicate = i >= TESTIMONIALS.length;
            return (
              <button
                key={`q-${i}`}
                aria-hidden={isDuplicate || undefined}
                tabIndex={isDuplicate ? -1 : undefined}
                onMouseEnter={() => setActiveIdx(idx)}
                onMouseLeave={() => setActiveIdx(null)}
                onFocus={() => setActiveIdx(idx)}
                onBlur={() => setActiveIdx(null)}
                className={`relative inline-flex max-w-2xl shrink-0 items-baseline gap-3 whitespace-normal text-left transition-all duration-500 ${
                  isActive
                    ? 'text-[color:var(--color-paper)] scale-[1.02]'
                    : dim
                      ? 'text-[color:var(--color-neutral-400)] opacity-50 blur-[1px]'
                      : 'text-[color:var(--color-paper)]'
                }`}
              >
                <span
                  className={`font-display text-6xl leading-none translate-y-2 transition-colors duration-500 ${
                    isActive
                      ? 'text-[color:var(--color-signal)]'
                      : 'text-[color:var(--color-neutral-600)]'
                  }`}
                  aria-hidden="true"
                >
                  &ldquo;
                </span>
                <span className="font-display text-2xl md:text-3xl leading-snug max-w-xl relative">
                  {t.quote}
                  {/* Underline draws in under the active quote */}
                  <span
                    className={`absolute -bottom-2 left-0 right-0 h-px bg-[color:var(--color-signal)] origin-left transition-transform duration-500 ease-[cubic-bezier(0.65,0,0.35,1)] ${
                      isActive ? 'scale-x-100' : 'scale-x-0'
                    }`}
                  />
                </span>
              </button>
            );
          })}
        </div>

        {/* ── Row 2 — attributions, mono signal, 45s right (reversed) ── */}
        <div className="flex gap-16 whitespace-nowrap animate-[scroll-x-reverse_45s_linear_infinite] group-hover/marquee:[animation-play-state:paused] group-has-[:focus-visible]/marquee:[animation-play-state:paused] group-data-[paused]/marquee:[animation-play-state:paused]">
          {doubled.map((t, i) => {
            const idx = i % TESTIMONIALS.length;
            const isActive = activeIdx === idx;
            const dim = activeIdx !== null && !isActive;
            const isDuplicate = i >= TESTIMONIALS.length;
            return (
              <span
                key={`a-${i}`}
                aria-hidden={isDuplicate || undefined}
                className={`inline-flex shrink-0 items-center gap-3 font-mono text-xs uppercase tracking-[0.25em] transition-all duration-500 ${
                  isActive
                    ? 'text-[color:var(--color-signal-bright)] scale-[1.02]'
                    : dim
                      ? 'opacity-40 blur-[1px] text-[color:var(--color-neutral-400)]'
                      : 'text-[color:var(--color-signal)]'
                }`}
              >
                <span className="text-[color:var(--color-neutral-600)]">—</span>
                {t.author}
              </span>
            );
          })}
        </div>
      </div>
    </section>
  );
}
