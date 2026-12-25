/**
 * One careful way to call the AI service (chat-api), shared by the chat route
 * and the Machine Finder action.
 *
 * The service is outside this repository and is allowed to be slow, down or
 * wrong. This module only makes sure that a bad service costs the visitor at
 * most a few seconds and never an error page:
 *
 *   - one deadline for the whole call (a retry shares what is left of it);
 *   - one retry, and only for a fast failure (a network error or a 5xx that came
 *     back quickly, with enough time left); a timeout is never retried;
 *   - 429 and 5xx from the service are failures here, never passed to the visitor;
 *   - a 422 that rejects the optional `context` field is retried once without it
 *     (and remembered, so the next call does not send it);
 *   - a circuit breaker: after a few failures in a row calls are skipped for a
 *     while, then a single probe call decides whether to close it again.
 *
 * Pure: fetch and the clock are injected, and there are no imports, so
 * scripts/check-ai-answer.ts can test every branch with fake services.
 */

export type FetchLike = (
  url: string,
  init: { method: 'POST'; headers: Record<string, string>; body: string; signal: AbortSignal },
) => Promise<{ status: number; ok: boolean; json(): Promise<unknown> }>;

export type Breaker = {
  /** true if a call may start now. closed: true. open: false until cooldown ends. after cooldown: true for exactly one probe, false for others while the probe is in flight. */
  allow(): boolean;
  success(): void;
  failure(): void;
  state(): 'closed' | 'open' | 'half-open';
};

export function createBreaker(o: { threshold?: number; cooldownMs?: number; now?: () => number } = {}): Breaker {
  const threshold = o.threshold ?? 3;
  const cooldownMs = o.cooldownMs ?? 60_000;
  const now = o.now ?? Date.now;
  let failures = 0;
  /** When the breaker opened; null while closed. */
  let openedAt: number | null = null;
  let probing = false;

  return {
    allow() {
      if (openedAt === null) return true;
      if (now() - openedAt < cooldownMs) return false;
      if (probing) return false;
      probing = true;
      return true;
    },
    success() {
      failures = 0;
      openedAt = null;
      probing = false;
    },
    failure() {
      if (probing) {
        // The probe failed: stay open for another cooldown.
        probing = false;
        openedAt = now();
        return;
      }
      failures++;
      if (openedAt === null && failures >= threshold) openedAt = now();
    },
    state() {
      if (openedAt === null) return 'closed';
      return now() - openedAt < cooldownMs ? 'open' : 'half-open';
    },
  };
}

export type ModelCallOptions = {
  url: string;
  headers: Record<string, string>;
  /** May contain `context`. */
  body: Record<string, unknown>;
  /** Total time for the whole call, e.g. 12_000 (chat) or 25_000 (finder). */
  deadlineMs: number;
  /** chat: {2000, 6000}; finder: {3000, 10000}. */
  retry?: { fastFailMs: number; minRemainingMs: number };
  breaker?: Breaker;
  /** Default: the global fetch. */
  fetchImpl?: FetchLike;
  now?: () => number;
};

export type ModelCallResult =
  | { status: 'ok'; data: unknown; elapsedMs: number; attempts: number }
  /** 'skipped' = the breaker refused the call. */
  | { status: 'failed' | 'timeout' | 'skipped'; code: string; elapsedMs: number };

/** Services that rejected `context` with a 422: do not send it to them again (per process). */
const contextRejected = new Set<string>();

/** For tests: forget which services rejected `context`. */
export function resetModelCallState(): void {
  contextRejected.clear();
}

class DeadlineError extends Error {
  constructor() {
    super('deadline');
    this.name = 'DeadlineError';
  }
}

export async function callModel(o: ModelCallOptions): Promise<ModelCallResult> {
  const now = o.now ?? Date.now;
  const started = now();
  const elapsed = () => Math.max(0, now() - started);

  if (o.breaker && !o.breaker.allow()) return { status: 'skipped', code: 'breaker_open', elapsedMs: 0 };

  const fetchImpl: FetchLike = o.fetchImpl ?? ((url, init) => fetch(url, init));
  const ac = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ac.abort();
  }, o.deadlineMs);

  // Whatever the service (or a test double) does with the abort signal, the deadline is a hard one.
  const deadline = new Promise<never>((_, reject) => {
    ac.signal.addEventListener('abort', () => reject(new DeadlineError()), { once: true });
  });
  deadline.catch(() => undefined);
  const withinDeadline = <T>(p: Promise<T>): Promise<T> => Promise.race([p, deadline]);

  let body = o.body;
  if (contextRejected.has(o.url) && 'context' in body) {
    const { context: _drop, ...rest } = body;
    void _drop;
    body = rest;
  }

  const fail = (status: 'failed' | 'timeout', code: string): ModelCallResult => {
    o.breaker?.failure();
    return { status, code, elapsedMs: elapsed() };
  };

  try {
    let attempts = 0;
    let retried = false;
    let resentWithoutContext = false;
    for (;;) {
      attempts++;
      const attemptStart = now();
      let res: Awaited<ReturnType<FetchLike>>;
      try {
        res = await withinDeadline(
          fetchImpl(o.url, { method: 'POST', headers: o.headers, body: JSON.stringify(body), signal: ac.signal }),
        );
      } catch (err) {
        if (timedOut || err instanceof DeadlineError) return fail('timeout', 'timeout');
        // Network error: retry once when it failed fast and there is time left.
        if (canRetry(o, retried, attemptStart, started, now)) {
          retried = true;
          continue;
        }
        return fail('failed', 'network');
      }

      if (res.status === 422 && 'context' in body && !resentWithoutContext) {
        // A strict service that does not accept the extra field: resend without it, and remember.
        contextRejected.add(o.url);
        const { context: _drop, ...rest } = body;
        void _drop;
        body = rest;
        resentWithoutContext = true;
        continue;
      }
      if (res.status === 429) return fail('failed', 'http_429');
      if (res.status >= 500) {
        if (canRetry(o, retried, attemptStart, started, now)) {
          retried = true;
          continue;
        }
        return fail('failed', 'http_5xx');
      }
      if (!res.ok) return fail('failed', 'http_4xx');

      let data: unknown;
      try {
        data = await withinDeadline(res.json());
      } catch (err) {
        if (timedOut || err instanceof DeadlineError) return fail('timeout', 'timeout');
        return fail('failed', 'parse');
      }
      o.breaker?.success();
      return { status: 'ok', data, elapsedMs: elapsed(), attempts };
    }
  } finally {
    clearTimeout(timer);
  }
}

/** A retry is for a fast failure only, and only if enough of the deadline is left. */
function canRetry(o: ModelCallOptions, retried: boolean, attemptStart: number, started: number, now: () => number): boolean {
  if (retried || !o.retry) return false;
  const attemptMs = now() - attemptStart;
  const remaining = o.deadlineMs - (now() - started);
  return attemptMs <= o.retry.fastFailMs && remaining >= o.retry.minRemainingMs;
}
