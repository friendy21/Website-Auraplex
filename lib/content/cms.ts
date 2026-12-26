/**
 * Client for the content admin (Payload CMS, repo friendy21/auraplex-cms).
 *
 * Server-only. CMS_URL is read at call time, so one image works everywhere:
 * unset during `next build` (pages are prerendered from the built-in content
 * in lib/catalog.ts, lib/news.ts, lib/guides.ts) and set by Nomad at runtime
 * (http://127.0.0.1:3001). Machines, news and guides switch to the admin's
 * published content only once "Show admin content on the website" (contentLive,
 * on the Business details page) is ticked; until then the built-in content is
 * served, so a half-filled admin never replaces the catalogue. Business details
 * come from the admin as soon as they are filled in.
 */

export type Locale = 'en' | 'ms' | 'zh';
export const LOCALES: Locale[] = ['en', 'ms', 'zh'];

/** Field value as returned with `?locale=all`. */
export type Localized<T> = Partial<Record<Locale, T | null>> | null | undefined;

export function cmsUrl(): string | null {
  const url = process.env.CMS_URL?.trim();
  return url ? url.replace(/\/$/, '') : null;
}

/**
 * GET from the admin's REST API. Only published documents are visible to an
 * anonymous caller (see access rules in the CMS). Throws on any failure so the
 * caller can fall back to the built-in content.
 */
export async function cmsGet<T>(path: string, query: Record<string, string> = {}): Promise<T> {
  const base = cmsUrl();
  if (!base) throw new Error('CMS_URL is not set');
  const qs = new URLSearchParams(query).toString();
  const res = await fetch(`${base}/api/${path}${qs ? `?${qs}` : ''}`, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`CMS ${path} → HTTP ${res.status}`);
  return (await res.json()) as T;
}

/**
 * A whole collection. An empty list is a valid answer: the loaders only ask
 * once the admin is live (see isContentLive in ./settings), and then an editor
 * who unpublishes the last post means "no posts", not "use the built-in ones".
 * Only a failed request or a malformed answer throws.
 */
export async function cmsList<T>(path: string, query: Record<string, string>): Promise<T[]> {
  const { docs } = await cmsGet<{ docs?: T[] }>(path, query);
  if (!Array.isArray(docs)) throw new Error(`CMS ${path} answered without a document list`);
  return docs;
}

/** Pick `locale`, falling back to English (mirrors the admin's own fallback). */
export function pick<T>(value: Localized<T>, locale: Locale): T | undefined {
  if (!value) return undefined;
  const v = value[locale];
  if (v !== null && v !== undefined && v !== '') return v;
  const en = value.en;
  return en === null || en === undefined ? undefined : en;
}

/** Only the locale's own value (no English fallback) — for translation overlays. */
export function own<T>(value: Localized<T>, locale: Locale): T | undefined {
  const v = value?.[locale];
  if (v === null || v === undefined || v === '') return undefined;
  if (Array.isArray(v) && v.length === 0) return undefined;
  return v;
}

export type CmsMedia = {
  id: number | string;
  filename?: string | null;
  alt?: Localized<string> | string | null;
  width?: number | null;
  height?: number | null;
  updatedAt?: string | null;
};

/**
 * Photos are re-served from this site (app/media/[...path]/route.ts) so image
 * URLs stay on www.auraplex.info and the admin host can stay out of search.
 *
 * The photo's last-change time goes in the path (/media/v<ms>/<file>). The
 * file behind a name can change (a crop in the admin rewrites it in place, a
 * deleted photo's name is free for the next upload), and the versioned URL is
 * cached as immutable, so a changed photo must get a new URL. A path segment,
 * not ?v=, because next/image refuses local sources with a query string
 * unless images.localPatterns allows it.
 */
export function mediaPath(m: CmsMedia | number | string | null | undefined): string | null {
  if (!m || typeof m !== 'object' || !m.filename) return null;
  const name = encodeURIComponent(m.filename);
  const version = m.updatedAt ? Date.parse(m.updatedAt) : NaN;
  return Number.isFinite(version) ? `/media/v${version}/${name}` : `/media/${name}`;
}

export function mediaAlt(m: CmsMedia | number | string | null | undefined, locale: Locale): string | undefined {
  if (!m || typeof m !== 'object' || !m.alt) return undefined;
  return typeof m.alt === 'string' ? m.alt : pick(m.alt, locale);
}

/** The photo's own alt text in `locale` only (no English fallback). */
export function mediaOwnAlt(m: CmsMedia | number | string | null | undefined, locale: Locale): string | undefined {
  if (!m || typeof m !== 'object' || !m.alt) return undefined;
  if (typeof m.alt === 'string') return locale === 'en' ? m.alt || undefined : undefined;
  return own(m.alt, locale);
}

/** Alt text per photo path, per language, as written in the admin's Photos. */
export type PhotoAlt = Record<string, Partial<Record<Locale, string>>>;

/**
 * Each photo's own alt text, keyed by the path mediaPath() gives it (the same
 * string the record's image/gallery hold). Languages left empty are omitted;
 * renderers fall back to English, then to their generated text.
 */
export function photoAlts(list: (CmsMedia | number | string | null | undefined)[]): PhotoAlt | undefined {
  const out: PhotoAlt = {};
  for (const m of list) {
    const path = mediaPath(m);
    if (!path || out[path]) continue;
    const alt: Partial<Record<Locale, string>> = {};
    for (const loc of LOCALES) {
      const v = mediaOwnAlt(m, loc);
      if (v) alt[loc] = v;
    }
    if (Object.keys(alt).length > 0) out[path] = alt;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Log once per cache fill, not per request — these run inside 'use cache'. */
export function logFallback(what: string, err: unknown) {
  if (!cmsUrl()) return; // expected during builds and local dev
  console.warn(
    `[content] ${what}: the admin could not be read, serving the last content it returned ` +
      `(built-in content if none since start-up): ${err instanceof Error ? err.message : String(err)}`,
  );
}
