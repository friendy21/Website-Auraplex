'use client';

import { useEffect, useState, type RefObject } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Search } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/primitives/dialog';

type Result = {
  url: string;
  excerpt: string;
  meta?: { title?: string };
};

type Pagefind = {
  search: (q: string) => Promise<{ results: { data: () => Promise<Result> }[] }>;
  destroy: () => Promise<void>;
};

// Pagefind picks its index from <html lang> on the first search and keeps it,
// so after a language switch the old index has to be dropped.
let indexLocale = '';

async function openIndex(locale: string): Promise<Pagefind> {
  // Pagefind is generated post-build into /public/pagefind/ and is not present
  // at compile time, so we bypass the bundler with a runtime URL string.
  // Using Function() ensures Turbopack/webpack never see the specifier.
  const pagefind: Pagefind = await new Function('p', 'return import(p)')('/pagefind/pagefind.js');
  if (indexLocale && indexLocale !== locale) await pagefind.destroy();
  indexLocale = locale;
  return pagefind;
}

/** Pagefind indexes the prerendered files (/en/about.html); the site serves /en/about. */
function pageUrl(url: string): string {
  return url.replace(/(\/index)?\.html(?=$|[?#])/, '');
}

/**
 * Site search. The trigger and the Ctrl/Cmd+K shortcut live in the header,
 * which only downloads this file (and Radix Dialog) once search is asked for.
 */
export function SearchDialog({
  open,
  onOpenChange,
  returnFocusRef,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The search button: takes focus back when the dialog closes. */
  returnFocusRef: RefObject<HTMLElement | null>;
}) {
  const t = useTranslations('common');
  const locale = useLocale();
  const [query, setQuery] = useState('');
  // null = nothing searched yet, so "No matches" never shows before an answer.
  const [results, setResults] = useState<Result[] | null>(null);

  // Fetch the index while the visitor is still typing.
  useEffect(() => {
    if (open) openIndex(locale).catch(() => {});
  }, [open, locale]);

  useEffect(() => {
    const term = query.trim();
    if (!term) return;
    let stale = false;
    const timer = setTimeout(async () => {
      try {
        const { results: found } = await (await openIndex(locale)).search(term);
        const pages = await Promise.all(found.slice(0, 8).map((r) => r.data()));
        if (stale) return;
        setResults(
          pages
            .map((p) => ({ ...p, url: pageUrl(p.url) }))
            // The index also holds Next's own error page, which has no address.
            .filter((p) => p.url === `/${locale}` || p.url.startsWith(`/${locale}/`)),
        );
      } catch {
        /* Pagefind not built yet (dev) — silently ignore. */
      }
    }, 150);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [query, locale]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* On phones the box hangs from the top, clear of the on-screen keyboard. */}
      <DialogContent
        className="top-4 w-[calc(100%-2rem)] translate-y-0 p-0 sm:top-1/2 sm:-translate-y-1/2"
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          returnFocusRef.current?.focus();
        }}
      >
        <DialogTitle className="sr-only">{t('search')}</DialogTitle>
        <DialogDescription className="sr-only">{t('searchHint')}</DialogDescription>
        <div className="flex items-center gap-3 border-b border-[color:var(--color-steel)]/30 py-4 pl-4 pr-12">
          <Search className="h-5 w-5 shrink-0 text-[color:var(--color-steel)]" aria-hidden="true" />
          <input
            value={query}
            onChange={(e) => {
              const v = e.target.value;
              setQuery(v);
              if (!v.trim()) setResults(null);
            }}
            aria-label={t('search')}
            placeholder={t('searchPlaceholder')}
            className="min-w-0 flex-1 bg-transparent outline-none font-body text-lg"
          />
        </div>
        <div className="max-h-[60vh] overflow-y-auto" data-lenis-prevent>
          <div
            role="status"
            className="font-mono text-xs uppercase tracking-widest text-[color:var(--color-steel)]"
          >
            {results && (
              <p className={results.length ? 'px-4 pt-3' : 'px-4 py-8 text-center'}>
                {results.length ? t('searchResults', { count: results.length }) : t('searchNoMatches')}
              </p>
            )}
          </div>
          {results?.map((r) => (
            <a
              key={r.url}
              href={r.url}
              className="block px-4 py-3 hover:bg-[color:var(--color-ink-soft)] border-b border-[color:var(--color-steel)]/10"
            >
              <div className="font-display text-lg">{r.meta?.title ?? r.url}</div>
              <div className="text-sm text-[color:var(--color-steel-soft)] mt-1" dangerouslySetInnerHTML={{ __html: r.excerpt }} />
            </a>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
