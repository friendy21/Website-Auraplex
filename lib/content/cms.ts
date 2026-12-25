/**
 * Client for the content admin (Payload CMS, repo friendy21/auraplex-cms).
 *
 * Server-only. CMS_URL is read at call time, so one image works everywhere:
 * unset during `next build` (pages are prerendered from the built-in content
 * in lib/catalog.ts, lib/news.ts, lib/guides.ts) and set by Nomad at runtime
 * (http://127.0.0.1:3001), where the cached getters in lib/content/* switch
 * to the admin's published content.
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
 * A whole collection. An empty answer counts as a failure: a new admin that has
 * not been filled yet answers 200 with no documents, and publishing that would
 * empty the site (every machine page a 404). The caller falls back instead.
 */
export async function cmsList<T>(path: string, query: Record<string, string>): Promise<T[]> {
  const { docs } = await cmsGet<{ docs?: T[] }>(path, query);
  if (!Array.isArray(docs) || docs.length === 0) throw new Error(`CMS ${path} has no published documents`);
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
};

/**
 * Photos are re-served from this site (app/media/[...path]/route.ts) so image
 * URLs stay on www.auraplex.info and the admin host can stay out of search.
 */
export function mediaPath(m: CmsMedia | number | string | null | undefined): string | null {
  if (!m || typeof m !== 'object' || !m.filename) return null;
  return `/media/${encodeURIComponent(m.filename)}`;
}

export function mediaAlt(m: CmsMedia | number | string | null | undefined, locale: Locale): string | undefined {
  if (!m || typeof m !== 'object' || !m.alt) return undefined;
  return typeof m.alt === 'string' ? m.alt : pick(m.alt, locale);
}

/** Log once per cache fill, not per request — these run inside 'use cache'. */
export function logFallback(what: string, err: unknown) {
  if (!cmsUrl()) return; // expected during builds and local dev
  console.warn(
    `[content] ${what}: nothing usable from the admin, serving the last content it returned ` +
      `(built-in content if none since start-up): ${err instanceof Error ? err.message : String(err)}`,
  );
}
