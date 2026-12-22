/**
 * Small in-memory rate limiter for the AI endpoints (fixed windows, per
 * visitor). The site runs as one instance, so memory is enough; if it is ever
 * scaled to several, move this to a shared store.
 */
type Window = { count: number; resetAt: number };
const buckets = new Map<string, Window>();

/** True if `key` is still within `limit` requests per `windowMs`. */
export function allow(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  // Keep the map from growing without bound.
  if (buckets.size > 5000) {
    for (const [k, w] of buckets) if (w.resetAt <= now) buckets.delete(k);
  }
  const w = buckets.get(key);
  if (!w || w.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  w.count += 1;
  return w.count <= limit;
}

/** Who is asking: Cloudflare's header first, then the proxy chain. */
export function visitorKey(headers: Headers): string {
  return (
    headers.get('cf-connecting-ip') ??
    headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    headers.get('x-real-ip') ??
    'anonymous'
  );
}

/** The limits both AI endpoints share: a burst limit and an hourly limit. */
export function allowAiRequest(headers: Headers, scope: string): boolean {
  const who = visitorKey(headers);
  return allow(`${scope}:min:${who}`, 12, 60_000) && allow(`${scope}:hour:${who}`, 90, 3_600_000);
}
