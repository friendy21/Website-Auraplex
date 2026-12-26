/**
 * The chat widget's request logic, kept apart from React so it can be tested
 * with a fake fetch and nothing else: what we send to /api/ai/chat, how a
 * response is read defensively, when one automatic retry is allowed, and the
 * lookup of related pages for answers that arrive without cards.
 *
 * Why defensive: the widget must never show an empty bubble or crash on a
 * strange body (an HTML gateway page, `{}`, `null`, an answer that is only
 * reasoning labels), whatever the server or a proxy in front of it sends.
 *
 * No imports from the repo, so scripts can load it with tsx and nothing here
 * can pull the guardrails or the language detector into the browser bundle.
 * The caller passes in the function that strips reasoning scaffolding.
 */

export type ChatLang = 'en' | 'ms' | 'zh';

/** A page on this site shown under an answer. */
export type Related = { title: string; path: string; type?: string; image?: string };

/** Timings, in one place (spec section 1.3). */
export const SLOW_AFTER_MS = 6_000;
export const CLIENT_TIMEOUT_MS = 32_000;
export const AUTO_RETRY_DELAY_MS = 1_000;
export const LOOKUP_TIMEOUT_MS = 2_500;

/** Length caps, mirrored on the server. */
export const MAX_QUESTION_CHARS = 500;
export const MAX_PREVIOUS_CHARS = 300;
/** The character counter appears from here. */
export const COUNTER_FROM_CHARS = 400;

/** The fixed site header (about 73px tall, 57px once scrolled) and a gap below it: the panel stays under this line. */
export const HEADER_CLEARANCE_PX = 80;
/** With the soft keyboard up on a short screen there is no room for the panel under the header: it may cover the header, down to this height. */
export const MIN_KEYBOARD_PANEL_PX = 220;
/** Widths up to this (below Tailwind's md, 768px) are a phone: the open panel covers nearly the whole page. */
export const PHONE_MAX_WIDTH_PX = 767;

/**
 * The tallest the panel may be while the soft keyboard is up, from the height still visible above it. It stays under
 * the fixed site header (the header does not move for the keyboard, so a panel that fills the visible area would have
 * its title and Close button behind it); where that leaves too little to use, it may cover the header instead.
 */
export function keyboardPanelMaxHeight(visibleHeight: number): number {
  const room = Math.max(0, Math.round(visibleHeight) - 16);
  return Math.max(room - HEADER_CLEARANCE_PX, Math.min(room, MIN_KEYBOARD_PANEL_PX));
}

/**
 * Should activating a link inside the chat close the panel? On a phone the panel hides the page the link leads to, so yes
 * (the conversation stays, the button reopens it); with a modifier key or a middle click the visitor opens another tab and
 * stays here; on a larger screen the panel sits beside the page.
 */
export function closesPanelOnNavigate(
  click: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; defaultPrevented?: boolean },
  viewportWidth: number,
): boolean {
  if (click.defaultPrevented || click.button !== 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return false;
  return viewportWidth <= PHONE_MAX_WIDTH_PX;
}
const MAX_ANSWER_CHARS = 6_000;

export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

/** What the widget sends. `previous_question` is left out when there is none. */
export type ChatRequestBody = {
  question: string;
  session_id: string | null;
  locale: string;
  previous_question?: string;
};

export function buildChatBody(i: {
  question: string;
  sessionId: string | null;
  locale: string;
  /** The visitor's previous question in this chat. Pass '' on a retry or a new chat. */
  previous?: string;
}): ChatRequestBody {
  const body: ChatRequestBody = {
    question: i.question,
    session_id: i.sessionId,
    locale: i.locale,
  };
  const prev = (i.previous ?? '').trim().slice(0, MAX_PREVIOUS_CHARS);
  // Repeating the same question is not a follow-up, so it adds nothing.
  if (prev && prev !== i.question.trim()) body.previous_question = prev;
  return body;
}

/** A parsed, display-ready reply. */
export type ChatAnswer = {
  answer: string;
  sessionId?: string;
  blocked: boolean;
  unknown: boolean;
  kind?: string;
  lang?: ChatLang;
  topic?: string;
  /** Present (possibly empty) when the server chose the cards itself. */
  cards?: Related[];
  suggestions?: string[];
};

export type Parsed =
  | { type: 'answer'; value: ChatAnswer }
  /** A JSON object with nothing to show. `hasKind`: the server meant it (a deliberate reply). */
  | { type: 'empty'; sessionId?: string; hasKind: boolean }
  /** Not a JSON object at all. */
  | { type: 'invalid' };

export function isLang(value: unknown): value is ChatLang {
  return value === 'en' || value === 'ms' || value === 'zh';
}

/** Only paths on this site: "/…" and never "//host" or a backslash trick. */
function isLocalPath(p: string): boolean {
  return p.startsWith('/') && !p.startsWith('//') && !/[\\\u0000-\u001f]/.test(p);
}

/**
 * Cards from the server, cleaned. Anything that is not a path on this site is
 * dropped (a card never leaves the site), and an image must be a local file so
 * next/image cannot throw on an unknown host. Undefined when `value` is not an
 * array, so "no cards sent" stays different from "an empty list".
 */
export function sanitizeCards(value: unknown, max = 4): Related[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out: Related[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const c = item as Record<string, unknown>;
    const path = typeof c.path === 'string' ? c.path.trim() : '';
    const title = typeof c.title === 'string' ? c.title.trim().slice(0, 140) : '';
    if (!title || !isLocalPath(path)) continue;
    const key = `${path}\n${title}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const image = typeof c.image === 'string' && isLocalPath(c.image.trim()) ? c.image.trim() : undefined;
    out.push({
      title,
      path,
      ...(typeof c.type === 'string' ? { type: c.type } : {}),
      ...(image ? { image } : {}),
    });
    if (out.length >= max) break;
  }
  return out;
}

/** Suggested next questions from the server: short plain strings, at most 3. */
export function sanitizeSuggestions(value: unknown, max = 3): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const s = item.replace(/\s+/g, ' ').trim();
    if (s.length < 2 || s.length > 140) continue;
    const key = s.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Reads a response body. `clean` is the reasoning-scaffolding stripper: an
 * answer that is nothing but scaffolding counts as empty, so no bubble is
 * ever blank. Never throws.
 */
export function readBody(json: unknown, clean: (text: string) => string): Parsed {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return { type: 'invalid' };
  const o = json as Record<string, unknown>;
  const sessionId = typeof o.session_id === 'string' && o.session_id ? o.session_id : undefined;
  const kind = typeof o.kind === 'string' && o.kind ? o.kind : undefined;
  const raw = typeof o.answer === 'string' ? o.answer : '';
  let cleaned = raw;
  try {
    cleaned = clean(raw);
  } catch {
    // keep the raw text rather than lose the answer
  }
  const answer = (typeof cleaned === 'string' ? cleaned : '').trim().slice(0, MAX_ANSWER_CHARS);
  if (!answer) return { type: 'empty', sessionId, hasKind: kind !== undefined };
  return {
    type: 'answer',
    value: {
      answer,
      sessionId,
      blocked: o.blocked === true,
      unknown: o.unknown === true,
      kind,
      lang: isLang(o.lang) ? o.lang : undefined,
      topic: typeof o.topic === 'string' ? o.topic : undefined,
      cards: sanitizeCards(o.cards),
      suggestions: sanitizeSuggestions(o.suggestions),
    },
  };
}

/** Seconds to wait after a 429: the Retry-After header (seconds or a date), 1 to 120, else 30. */
export function parseRetryAfter(header: string | null | undefined, nowMs: number = Date.now()): number {
  const FALLBACK = 30;
  const MAX = 120;
  if (!header || !header.trim()) return FALLBACK;
  const asNumber = Number(header.trim());
  const seconds = Number.isFinite(asNumber) ? asNumber : (Date.parse(header) - nowMs) / 1000;
  if (!Number.isFinite(seconds)) return FALLBACK;
  return Math.min(MAX, Math.max(1, Math.ceil(seconds)));
}

/** A pause that ends early when `signal` aborts. */
export function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve();
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal.addEventListener('abort', done, { once: true });
  });
}

export type Outcome =
  | { type: 'answer'; value: ChatAnswer }
  | { type: 'rate-limit'; retryAfter: number }
  | { type: 'network' }
  | { type: 'http'; status: number }
  /** 2xx, but the body is not a JSON object (a proxy page, plain text). */
  | { type: 'invalid' }
  /** 2xx and a JSON object, but no answer text to show. */
  | { type: 'empty'; sessionId?: string }
  /** The caller's signal aborted (timeout, Stop, New chat). */
  | { type: 'aborted' };

type Attempt = { outcome: Outcome; retryable: boolean };

async function attempt(
  fetchImpl: FetchFn,
  body: ChatRequestBody,
  signal: AbortSignal,
  clean: (text: string) => string,
): Promise<Attempt> {
  let res: Response;
  try {
    res = await fetchImpl('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
  } catch {
    return signal.aborted
      ? { outcome: { type: 'aborted' }, retryable: false }
      : { outcome: { type: 'network' }, retryable: true };
  }

  // A 429 is never retried by us: it would double the count against the limit.
  if (res.status === 429) {
    return {
      outcome: { type: 'rate-limit', retryAfter: parseRetryAfter(res.headers.get('retry-after')) },
      retryable: false,
    };
  }

  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  if (signal.aborted) return { outcome: { type: 'aborted' }, retryable: false };

  const parsed = readBody(json, clean);
  // A usable answer is shown whatever the status code was.
  if (parsed.type === 'answer') return { outcome: { type: 'answer', value: parsed.value }, retryable: false };

  if (!res.ok) {
    // 502 and 503 without a deliberate reply from our own route (a JSON body
    // with a `kind`) are a gateway hiccup, worth one more try.
    const gatewayHiccup =
      (res.status === 502 || res.status === 503) && !(parsed.type === 'empty' && parsed.hasKind);
    return { outcome: { type: 'http', status: res.status }, retryable: gatewayHiccup };
  }
  if (parsed.type === 'empty') {
    return { outcome: { type: 'empty', sessionId: parsed.sessionId }, retryable: false };
  }
  return { outcome: { type: 'invalid' }, retryable: false };
}

/**
 * POSTs the question. One automatic retry after `retryDelayMs`, only for a
 * network failure or a 502/503 that is not one of our own JSON replies.
 * Everything shares the caller's signal, so the 32 second deadline covers both
 * attempts.
 */
export async function requestChat(o: {
  body: ChatRequestBody;
  signal: AbortSignal;
  clean: (text: string) => string;
  fetchImpl?: FetchFn;
  retryDelayMs?: number;
}): Promise<Outcome> {
  const fetchImpl: FetchFn = o.fetchImpl ?? ((input, init) => fetch(input, init));
  const first = await attempt(fetchImpl, o.body, o.signal, o.clean);
  if (!first.retryable || o.signal.aborted) return first.outcome;
  await wait(o.retryDelayMs ?? AUTO_RETRY_DELAY_MS, o.signal);
  if (o.signal.aborted) return { type: 'aborted' };
  return (await attempt(fetchImpl, o.body, o.signal, o.clean)).outcome;
}

/**
 * The pages on this site that best match `question`, for answers that came
 * without their own cards. Gives up after 2.5 seconds and never throws: the
 * answer simply has no links then.
 */
export async function lookupRelated(
  question: string,
  locale: string,
  fetchImpl: FetchFn = (input, init) => fetch(input, init),
  timeoutMs: number = LOOKUP_TIMEOUT_MS,
): Promise<Related[]> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(
      `/api/site-search?q=${encodeURIComponent([...question].slice(0, 300).join(''))}&locale=${encodeURIComponent(locale)}`,
      { signal: ctrl.signal },
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: unknown };
    return sanitizeCards(data?.results, 3) ?? [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}
