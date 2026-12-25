import { isIP } from 'node:net';

/**
 * Small in-memory rate limiter for the AI endpoints (fixed windows, per
 * visitor). The site runs as one instance, so memory is enough; if it is ever
 * scaled to several, move this to a shared store.
 *
 * Who is "a visitor" is the part that needs care, because every header a
 * browser can send, a script can send too:
 *
 *   - The key is a canonical address, never the raw header text. "203.0.113.5",
 *     "203.0.113.5:443", "::ffff:203.0.113.5" and "[::ffff:203.0.113.5]:80" are one
 *     visitor, an IPv6 address is judged by its /64 (one household or one rented
 *     server owns a whole /64, so rotating inside it must not reset the count),
 *     and a header that is not an address at all shares one generous fallback
 *     bucket. A key is at most 64 characters whatever the header said.
 *   - `X-Forwarded-For` is a list that every proxy appends to, and the client can
 *     write the left part of it. Only the entry the last trusted proxy added (the
 *     right-most one, or the Nth from the right when several proxies sit in front)
 *     is believed.
 *   - `CF-Connecting-IP` is set by Cloudflare, which overwrites a client-supplied
 *     one, so behind Cloudflare it is the most exact answer. It is only as good as
 *     the guarantee that every request comes through Cloudflare: lock the origin to
 *     Cloudflare (firewall to Cloudflare's published address ranges, or a Cloudflare
 *     Tunnel, or Authenticated Origin Pulls). If the origin can be reached directly,
 *     set AI_TRUST_CF_CONNECTING_IP=0 and the header is ignored.
 *   - Whatever the headers say, the memory is bounded (MAX_KEYS, oldest dropped
 *     first) and a flood of never-seen-before visitors is admitted at a fixed rate
 *     (NEW_VISITORS_PER_MINUTE): forged, rotating addresses buy a request each, not
 *     a fresh allowance each.
 *
 * Environment:
 *   AI_TRUST_CF_CONNECTING_IP  "0" ignores CF-Connecting-IP (default: trusted)
 *   AI_TRUSTED_PROXY_HOPS      proxies in front of the app that append to
 *                              X-Forwarded-For, 0 to 8 (default 1)
 */
type Window = { count: number; resetAt: number };
const buckets = new Map<string, Window>();

/** The most windows remembered at once; past it the oldest go first. */
export const MAX_KEYS = 20_000;
/** Visitors never seen before that are let in per minute, over all addresses together. */
export const NEW_VISITORS_PER_MINUTE = 600;
/** The longest key (and the longest header value looked at). */
export const MAX_KEY_CHARS = 64;
/** Requests with no usable address share this bucket, so its allowance is larger than one visitor's. */
const UNKNOWN_KEY = 'unknown';
const UNKNOWN_LIMITS = { perMinute: 60, perHour: 600 };
const VISITOR_LIMITS = { perMinute: 12, perHour: 90 };

let lastSweep = 0;
let admission = { count: 0, resetAt: 0 };

/** Makes room for one more window: expired ones first (at most once a second), then the oldest. */
function makeRoom(now: number): void {
  if (buckets.size < MAX_KEYS) return;
  if (now - lastSweep >= 1000) {
    lastSweep = now;
    for (const [k, w] of buckets) if (w.resetAt <= now) buckets.delete(k);
  }
  while (buckets.size >= MAX_KEYS) {
    const oldest = buckets.keys().next();
    if (oldest.done) break;
    buckets.delete(oldest.value);
  }
}

/** True if `key` is still within `limit` requests per `windowMs`. */
export function allow(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const w = buckets.get(key);
  if (w && w.resetAt > now) {
    w.count += 1;
    return w.count <= limit;
  }
  // A new window. Deleting first puts the key at the back of the map, so the map's order is the age of its windows.
  if (w) buckets.delete(key);
  makeRoom(now);
  buckets.set(key, { count: 1, resetAt: now + windowMs });
  return limit >= 1;
}

/** Lets a visitor never seen before in, at a fixed rate overall. */
function admitNewVisitor(now: number): boolean {
  if (admission.resetAt <= now) admission = { count: 0, resetAt: now + 60_000 };
  admission.count += 1;
  return admission.count <= NEW_VISITORS_PER_MINUTE;
}

// ── who is asking ───────────────────────────────────────────────────────────

/** The eight 16-bit groups of an IPv6 address that `isIP` accepted, or null. */
function ipv6Groups(ip: string): number[] | null {
  let s = ip;
  const tail4 = /^(.*:)(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(s);
  if (tail4) {
    const o = [tail4[2], tail4[3], tail4[4], tail4[5]].map(Number);
    if (o.some((n) => n > 255)) return null;
    s = `${tail4[1]}${((o[0] << 8) | o[1]).toString(16)}:${((o[2] << 8) | o[3]).toString(16)}`;
  }
  const halves = s.split('::');
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(':') : [];
  const rest = halves.length === 2 ? (halves[1] ? halves[1].split(':') : []) : [];
  const fill = halves.length === 2 ? 8 - head.length - rest.length : 0;
  if (fill < 0 || (halves.length === 2 && fill < 1)) return null;
  const groups = [...head, ...Array<string>(fill).fill('0'), ...rest].map((g) => (/^[0-9a-f]{1,4}$/.test(g) ? parseInt(g, 16) : NaN));
  return groups.length === 8 && groups.every((g) => Number.isInteger(g)) ? groups : null;
}

/**
 * One visitor, one key: the address in canonical form ("203.0.113.5", or the /64
 * of an IPv6 address), or null when the text is not an address. Accepts the forms
 * proxies write: a port, brackets, an IPv4-mapped IPv6 address, a zone id, capitals.
 */
export function canonicalIp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let s = raw.trim();
  if (s.length === 0 || s.length > 100) return null;
  const bracket = /^\[([^\]]+)\](?::\d{1,5})?$/.exec(s);
  if (bracket) s = bracket[1];
  else if (/^\d{1,3}(?:\.\d{1,3}){3}:\d{1,5}$/.test(s)) s = s.slice(0, s.lastIndexOf(':'));
  s = s.replace(/%[\w.-]{1,32}$/, '').toLowerCase();
  const family = isIP(s);
  if (family === 4) return s.split('.').map((o) => String(Number(o))).join('.');
  if (family !== 6) return null;
  const g = ipv6Groups(s);
  if (!g) return null;
  // "::ffff:203.0.113.5" is the IPv4 address 203.0.113.5 as seen by a dual-stack server.
  if (g.slice(0, 5).every((x) => x === 0) && g[5] === 0xffff) return `${g[6] >> 8}.${g[6] & 255}.${g[7] >> 8}.${g[7] & 255}`;
  return `${g.slice(0, 4).map((x) => x.toString(16)).join(':')}::/64`;
}

export type TrustConfig = {
  /** Believe CF-Connecting-IP (true when the origin only takes traffic from Cloudflare). */
  trustCloudflare: boolean;
  /** How many proxies in front of the app append to X-Forwarded-For. */
  proxyHops: number;
};

function trustFromEnv(): TrustConfig {
  const hops = Number.parseInt(process.env.AI_TRUSTED_PROXY_HOPS ?? '1', 10);
  return {
    trustCloudflare: process.env.AI_TRUST_CF_CONNECTING_IP !== '0',
    proxyHops: Number.isFinite(hops) ? Math.min(8, Math.max(0, hops)) : 1,
  };
}

/** The entry of X-Forwarded-For that the last trusted proxy wrote, counted from the right. */
function forwardedFor(header: string | null, hops: number): string | null {
  if (!header || hops < 1) return null;
  // The client controls the left part and can make the header huge: look at the tail only.
  const entries = header.slice(-1024).split(',');
  const at = entries.length - hops;
  return entries[at < 0 ? 0 : at]?.trim() || null;
}

/** Who is asking, as a short canonical key (never longer than MAX_KEY_CHARS), or the shared fallback key. */
export function visitorKey(headers: Headers, trust: TrustConfig = trustFromEnv()): string {
  const candidates = [
    trust.trustCloudflare ? headers.get('cf-connecting-ip') : null,
    forwardedFor(headers.get('x-forwarded-for'), trust.proxyHops),
    trust.proxyHops >= 1 ? headers.get('x-real-ip') : null,
  ];
  for (const c of candidates) {
    const ip = canonicalIp(c);
    if (ip) return `ip:${ip}`.slice(0, MAX_KEY_CHARS);
  }
  return UNKNOWN_KEY;
}

/** The limits both AI endpoints share: a burst limit and an hourly limit. */
export function allowAiRequest(headers: Headers, scope: string, trust?: TrustConfig): boolean {
  const who = visitorKey(headers, trust);
  const perMinute = `${scope}:min:${who}`;
  const limits = who === UNKNOWN_KEY ? UNKNOWN_LIMITS : VISITOR_LIMITS;
  if (!buckets.has(perMinute) && who !== UNKNOWN_KEY && !admitNewVisitor(Date.now())) return false;
  return allow(perMinute, limits.perMinute, 60_000) && allow(`${scope}:hour:${who}`, limits.perHour, 3_600_000);
}

/** For the checks only: how many windows are remembered, and a clean slate. */
export const __rateLimit = {
  size: () => buckets.size,
  reset: () => {
    buckets.clear();
    lastSweep = 0;
    admission = { count: 0, resetAt: 0 };
  },
};
