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

/** One row in the list. Pagefind excerpts are HTML (with <mark>); live ones are plain text. */
type Hit = { url: string; title: string; excerpt: string; html: boolean };

type LiveHit = { url: string; title: string; excerpt: string };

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
 * Machine, news and guide pages, which come from the live list (/api/search):
 * Pagefind only has the built-in copies from build time. The labelling hub
 * and its type pages are static, so Pagefind keeps those.
 */
function isLivePage(url: string, locale: string): boolean {
  const rest = url.slice(locale.length + 2).replace(/\/$/, '');
  return url.startsWith(`/${locale}/`) && /^(?:products|news|guides)\/[^/]+$/.test(rest) && rest !== 'products/labelling-machines';
}

/** Ranked Pagefind pages (unfiltered), or null when Pagefind isn't there (dev). */
async function searchPagefind(term: string, locale: string, count: number): Promise<Hit[] | null> {
  try {
    const { results: found } = await (await openIndex(locale)).search(term);
    const pages = await Promise.all(found.slice(0, count).map((r) => r.data()));
    return pages.map((p) => {
      const url = pageUrl(p.url);
      return { url, title: p.meta?.title ?? url, excerpt: p.excerpt, html: true };
    });
  } catch {
    return null;
  }
}

/** Machines, news and guides from the live content, or null if the call failed. */
async function searchLive(term: string, locale: string, signal: AbortSignal): Promise<Hit[] | null> {
  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(term)}&locale=${encodeURIComponent(locale)}`, { signal });
    if (!res.ok) return null;
    const { results } = (await res.json()) as { results?: LiveHit[] };
    if (!Array.isArray(results)) return null;
    return results.map((r) => ({ url: r.url, title: r.title, excerpt: r.excerpt, html: false }));
  } catch {
    return null;
  }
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
  const [results, setResults] = useState<Hit[] | null>(null);

  // Fetch the index while the visitor is still typing.
  useEffect(() => {
    if (open) openIndex(locale).catch(() => {});
  }, [open, locale]);

  useEffect(() => {
    const term = query.trim();
    if (!term) return;
    let stale = false;
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      // Both at once. Pagefind gets more candidates than it shows, since its
      // machine/news/guide pages are dropped in favour of the live list.
      const [live, pages] = await Promise.all([
        searchLive(term, locale, abort.signal),
        searchPagefind(term, locale, 16),
      ]);
      if (stale) return;
      // The index also holds Next's own error page, which has no address.
      const inLocale = (p: Hit) => p.url === `/${locale}` || p.url.startsWith(`/${locale}/`);
      if (live) {
        setResults([...live, ...(pages ?? []).filter((p) => inLocale(p) && !isLivePage(p.url, locale))].slice(0, 12));
      } else if (pages) {
        // Live search unavailable: Pagefind alone, as before.
        setResults(pages.slice(0, 8).filter(inLocale));
      }
      /* Neither answered (Pagefind not built yet in dev, and no API) — silently ignore. */
    }, 150);
    return () => {
      stale = true;
      abort.abort();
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
              <div className="font-display text-lg">{r.title}</div>
              {r.html ? (
                <div className="text-sm text-[color:var(--color-steel-soft)] mt-1" dangerouslySetInnerHTML={{ __html: r.excerpt }} />
              ) : (
                <div className="text-sm text-[color:var(--color-steel-soft)] mt-1">{r.excerpt}</div>
              )}
            </a>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
