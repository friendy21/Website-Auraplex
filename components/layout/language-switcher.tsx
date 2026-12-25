'use client';

import { useEffect, useRef, type RefObject } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/lib/navigation';
import { locales, type Locale } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const LABEL: Record<Locale, string> = { en: 'EN', ms: 'BM', zh: '中' };
// Full language names for assistive tech — the visible 2-char labels are
// too terse for screen readers to announce meaningfully.
const FULL_NAME: Record<Locale, string> = {
  en: 'English',
  ms: 'Bahasa Melayu',
  zh: '中文',
};

// The language just picked. Switching remounts the whole [locale] layout, which
// drops keyboard focus on <body>; the new switcher reads this to take it back.
let switchedTo: Locale | null = null;
const rememberSwitch = (to: Locale | null) => {
  switchedTo = to;
};

export function LanguageSwitcher({
  onSwitch,
  focusRef,
}: {
  onSwitch?: () => void;
  /** What to focus after a switch, when not the active language button. */
  focusRef?: RefObject<HTMLElement | null>;
}) {
  const locale = useLocale();
  const t = useTranslations('common');
  // next-intl's usePathname returns the path WITHOUT the locale prefix (e.g.
  // "/about"); its router re-navigates to the same page in the chosen locale
  // and persists the choice (NEXT_LOCALE cookie) so it survives page changes.
  const pathname = usePathname();
  const router = useRouter();
  const activeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (switchedTo !== locale) return;
    // The header renders two switchers (bar and phone menu). The one that isn't
    // displayed can't take focus, so its call does nothing.
    const target = (focusRef ?? activeRef).current;
    target?.focus({ preventScroll: true });
    if (target && document.activeElement === target) rememberSwitch(null);
  }, [locale, focusRef]);

  function switchTo(next: Locale) {
    if (next === locale) return;
    rememberSwitch(next);
    onSwitch?.();
    // Query and hash are read at click time: useSearchParams() would push the
    // whole header out of the prerendered HTML.
    const { search, hash } = window.location;
    router.replace(`${pathname}${search}${hash}`, { locale: next, scroll: false });
  }

  return (
    <div
      className="flex font-mono text-xs"
      role="group"
      aria-label={t('language')}
    >
      {locales.map((l) => (
        <button
          key={l}
          ref={l === locale ? activeRef : undefined}
          type="button"
          onClick={() => switchTo(l)}
          lang={l}
          aria-current={l === locale ? 'true' : undefined}
          className={cn(
            'min-h-11 min-w-11 xl:pointer-fine:min-w-9 uppercase tracking-wider transition-colors',
            l === locale ? 'text-[color:var(--color-signal)]' : 'text-[color:var(--color-steel)] hover:text-[color:var(--color-paper)]',
          )}
        >
          {/* Visible code + spoken full name: an aria-label of just the full
              name hid the visible "EN"/"BM" from voice-control users. */}
          {LABEL[l]}
          <span className="sr-only"> {FULL_NAME[l]}</span>
        </button>
      ))}
    </div>
  );
}
