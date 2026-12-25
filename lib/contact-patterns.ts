/**
 * Emails, phone numbers and links inside AI answers.
 *
 * Pure functions with no server APIs, so the server (to correct an answer
 * before it is shown) and the chat bubble (to make details tappable) use the
 * same definition of "an email" and "a phone number".
 *
 *   fixContactDetails  rewrites every phone number or email in a piece of text
 *                      to the exact form the website publishes, and reports any
 *                      that are NOT ours (a number the model made up).
 *   linkifyParts       splits text into plain text and tappable pieces
 *                      (mailto:, tel:, links back to this site and WhatsApp).
 *
 * Every pattern here is linear-time on any input (no nested open-ended
 * repeats), because it runs on text a language model wrote.
 */

// An email must start at a boundary, otherwise the engine retries from every
// letter of a long run of letters and the cost grows with the square of the length.
export const EMAIL_RE = /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;

// Separators inside a phone number: space, no-break space, hyphens and dashes of
// every kind (en dash, non-breaking hyphen, minus sign) and a dot.
const SEP = '[ \\u00a0\\u2010-\\u2015\\u2212.-]';
const GROUP = '(?:\\(\\d{1,4}\\)|\\d{1,5})';

// Numbers written in groups: "+60-3-8940-7709", "(03) 8940 7709", "012-667 5762",
// "03.1234.5678", "1700-82-6502". Whether it really is a phone number is decided
// by `phoneKey`, so dates, sizes and counts that merely look similar are left alone.
const GROUPED_RE = new RegExp(`(?<![\\w.+])\\+?${GROUP}(?:${SEP}${GROUP}){1,6}(?!\\w)`, 'g');
// Numbers with no separators: "0123456789", "60123456789", "+60123456789".
const CONTIGUOUS_RE = /(?<![\w./=?&:+-])\+?(?:0\d{8,10}|60\d{8,10})(?!\w)/g;
// A number with a country code that is not Malaysia's ("+65 6123 4567", "+86 138 0013 8000").
const FOREIGN_PHONE_RE = new RegExp(`(?<![\\w+])\\+(?!60)\\d{1,3}${SEP}?\\d[\\d \\u00a0\\u2010-\\u2015\\u2212.()-]{6,14}\\d(?!\\w)`);
// A word that says "this is a phone number" near an ambiguous run of digits.
const PHONE_CUE_RE = /\b(?:call|calls|phone|tel|telephone|mobile|cell|whats\s?app|hotline|contact|dial|text|texts|sms|reach|ring|hubungi|telefon|talian|nombor|hp|panggil)\b|电话|電話|致电|致電|拨打|撥打|联系|聯繫|联络|手机|手機|热线|熱線|打给|打給|微信|短信/i;
const PHONE_CUE_WINDOW = 30;
// Any run of 8 to 15 digits in any country's layout: "(415) 555-0100", "415.555.0100", "4155550100", "6598765432".
// It is a phone number when it is written like one ("+", a bracketed area code) or a word like "call" is close by.
// Bounded ({5,22}) so that a long run of digits costs linear time.
const GENERIC_RE = /(?<![\w.+/=?&:-])\+?\(?\d[\d ()\u00a0.\u2010-\u2015\u2212-]{5,22}\d(?![\w-])/g;
// "@auraplex_sales": a handle on a messenger or a social network. An email's "@" has a word before it, so it is not this.
const AT_HANDLE_RE = /(?<![\w@./:+-])@[A-Za-z][\w.]{2,31}(?![\w@])/;
// "WeChat ID: auraplex_sales", "Line ID auraplex", "Telegram: x", "Skype live:auraplex": an account on a messenger.
const MESSENGER = 'telegram|tg|we\\s?chat|weixin|skype|signal|viber|kakao(?:\\s?talk)?|line|discord|snapchat|instagram|tiktok';
const NOT_AN_ID = '(?!https?:|www\\.|is\\b|at\\b|our\\b|the\\b|a\\b|an\\b|not\\b|only\\b|and\\b|for\\b)';
const MESSENGER_ID_RE = new RegExp(
  [
    `\\b(?:${MESSENGER})\\b\\s*(?:app\\s*)?(?:(?:id|account|username|user\\s?name|handle)\\s*)?(?:is|at|[:：=—-])\\s*${NOT_AN_ID}(?:live:)?@?[A-Za-z0-9][\\w.-]{3,40}`,
    `\\b(?:${MESSENGER})\\s+(?:id|account|username|user\\s?name|handle)\\s+${NOT_AN_ID}@?[A-Za-z0-9][\\w.-]{3,40}`,
    '(?<![\\w])live:[A-Za-z0-9._-]{3,40}',
    '微信(?:号|號|ID|id)?\\s*[:：]?\\s*[A-Za-z][\\w-]{4,30}',
  ].join('|'),
  'i',
);
// Digits said as words ("six five nine eight ..."): seven in a row is a phone number written to get past a filter.
const SPELLED_DIGITS_RE = /(?<![A-Za-z])(?:(?:zero|oh|one|two|three|four|five|six|seven|eight|nine|kosong|satu|dua|tiga|empat|lima|enam|tujuh|lapan|sembilan)(?![A-Za-z])[\s,.-]*){7,}|[零〇一二三四五六七八九]{7,}/i;
// "2026-12-23", "23/12/2026": dates are not phone numbers.
const DATE_LIKE = /^(?:\d{4}[-./ ]\d{1,2}[-./ ]\d{1,2}|\d{1,2}[-./ ]\d{1,2}[-./ ]\d{2,4})$/;
// A landline written without its area code: "8940 7709". Only a phone number when a word like "call" is close by.
const LOCAL_RE = /(?<![\w.+-])\d{4}[ \u00a0-]\d{4}(?![\w-])/g;
const DOMESTIC_LAYOUT = new RegExp(`^0\\d{1,2}${SEP}\\d{3,4}${SEP}\\d{4}$`);
const TOLL_LAYOUT = new RegExp(`^1[378]00${SEP}\\d{2}${SEP}\\d{4}$`);

/**
 * A number's identity regardless of formatting, or null when it is not a
 * Malaysian phone number. "+60-3-8940-7709", "+603-8940 7709" and "03-8940 7709"
 * all give "389407709"; "012-667 5762" and "60126675762" both give "126675762".
 */
export function phoneKey(raw: string): string | null {
  let d = raw.replace(/\D/g, '');
  if (d.length < 9 || d.length > 12) return null;
  if (/^1[378]00/.test(d)) return d; // 1-700 / 1-300 / 1-800 numbers have no country-code form
  if (d.startsWith('60')) d = d.slice(2);
  else if (d.startsWith('0')) d = d.slice(1);
  else return null;
  return d.length >= 8 && d.length <= 10 ? d : null;
}

export type AllowedContacts = {
  /** The one email to quote when we need to supply one. */
  email: string;
  /** The one phone number to quote when we need to supply one. */
  phone: string;
  emails: string[];
  phones: { display: string; key: string }[];
  /** Our WhatsApp link, https://wa.me/<digits>. Optional: the route fills it from WHATSAPP_NUMBER. */
  whatsapp?: string;
};

export function buildAllowedContacts(input: {
  email: string;
  phone: string;
  emails?: string[];
  phones: (string | undefined | null)[];
  whatsapp?: string;
}): AllowedContacts {
  const phones: AllowedContacts['phones'] = [];
  for (const display of [input.phone, ...input.phones]) {
    const key = display ? phoneKey(display) : null;
    if (display && key && !phones.some((p) => p.key === key)) phones.push({ display, key });
  }
  return {
    email: input.email,
    phone: input.phone,
    emails: [...new Set([input.email, ...(input.emails ?? [])])],
    phones,
    ...(input.whatsapp ? { whatsapp: input.whatsapp } : {}),
  };
}

export type ContactFix = {
  text: string;
  /** What was found that is not ours: 'email', 'phone' and/or 'handle' (a messenger or social account). */
  unknown: ('email' | 'phone' | 'handle')[];
};

type PhoneHit = { start: number; end: number; raw: string; key: string };
/** Marks a number found without an area code that is not the end of one of ours. */
const LOCAL_KEY_PREFIX = 'local:';
/** Marks a number found in some other country's layout. */
const FOREIGN_KEY_PREFIX = 'foreign:';

// ── Digits of other scripts ──────────────────────────────────────────────────

let digitBlocks: number[] | null = null;
/** The first code point of each run of ten decimal digits (Arabic-Indic, Devanagari, Thai, ...), found once, when first needed. */
function decimalBlocks(): number[] {
  if (digitBlocks) return digitBlocks;
  const starts: number[] = [];
  let run = 0;
  for (let cp = 0x80; cp <= 0x1ffff; cp++) {
    if (/^\p{Nd}$/u.test(String.fromCodePoint(cp))) {
      run++;
      if (run === 1) starts.push(cp);
      if (run === 10) run = 0;
    } else run = 0;
  }
  digitBlocks = starts;
  return starts;
}

/** "٠١٢٣" and "०१२३" are the digits 0123 to anyone dialling: write them as such, so the patterns below see one alphabet. */
export function foldDigits(text: string): string {
  if (!/(?![0-9])\p{Nd}/u.test(text)) return text;
  const blocks = decimalBlocks();
  return text.replace(/(?![0-9])\p{Nd}/gu, (ch) => {
    const cp = ch.codePointAt(0) ?? 0;
    let start = -1;
    for (const b of blocks) {
      if (b <= cp && cp < b + 10) {
        start = b;
        break;
      }
    }
    return start < 0 ? ch : String(cp - start);
  });
}

/** Is the number written the way phone numbers are, so that it needs no "call" nearby to count? */
function writtenLikeAPhone(raw: string): boolean {
  if (raw.startsWith('+') || raw.startsWith('(')) return true;
  return DOMESTIC_LAYOUT.test(raw) || TOLL_LAYOUT.test(raw);
}

function nearCue(text: string, start: number, end: number): boolean {
  const around = `${text.slice(Math.max(0, start - PHONE_CUE_WINDOW), start)} ${text.slice(end, end + PHONE_CUE_WINDOW)}`;
  return PHONE_CUE_RE.test(around);
}

/**
 * Malaysian phone numbers in a text, with the position of each.
 * A run of digits that could also be a reference or part number ("0123456789",
 * "0123-4567-89") only counts when a word like "call" or "WhatsApp" is close by,
 * or when it is one of our own numbers (`ours` holds their keys).
 */
function findPhones(text: string, ours?: Set<string>, anyCountry = false): PhoneHit[] {
  const hits: PhoneHit[] = [];
  const seen = new Set<number>();
  for (const re of [GROUPED_RE, CONTIGUOUS_RE]) {
    for (const m of text.matchAll(re)) {
      const start = m.index ?? 0;
      if (seen.has(start)) continue;
      const raw = m[0];
      const key = phoneKey(raw);
      if (!key) continue; // a date, a size, a count — not a phone number
      const certain = writtenLikeAPhone(raw) || !!ours?.has(key) || nearCue(text, start, start + raw.length);
      if (!certain) continue;
      seen.add(start);
      hits.push({ start, end: start + raw.length, raw, key });
    }
  }
  // "Call 8940 7709": ours when it is the end of one of our numbers, anyone else's otherwise.
  for (const m of text.matchAll(LOCAL_RE)) {
    const start = m.index ?? 0;
    const end = start + m[0].length;
    if (hits.some((h) => start < h.end && end > h.start)) continue;
    const digits = m[0].replace(/\D/g, '');
    if (/^(?:19|20)\d{2}/.test(digits)) continue; // "2026 1234" is a year and a number, not a phone number
    if (!nearCue(text, start, end)) continue;
    const own = ours ? [...ours].find((k) => k.endsWith(digits)) : undefined;
    hits.push({ start, end, raw: m[0], key: own ?? `${LOCAL_KEY_PREFIX}${digits}` });
  }
  // Any other layout, any other country: "Call 6598765432", "(415) 555-0100", "WhatsApp 628123456789".
  if (anyCountry) {
    for (const m of text.matchAll(GENERIC_RE)) {
      const start = m.index ?? 0;
      const end = start + m[0].length;
      if (hits.some((h) => start < h.end && end > h.start)) continue;
      const raw = m[0].trim();
      const digits = raw.replace(/\D/g, '');
      if (digits.length < 8 || digits.length > 15 || DATE_LIKE.test(raw)) continue;
      // One of ours written some unusual way ("6012-6675762") is ours, said as published; anything else needs to look like a phone number.
      const own = ours ? [...ours].find((k) => digits.endsWith(k)) : undefined;
      if (!own && !raw.startsWith('+') && !raw.startsWith('(') && !nearCue(text, start, end)) continue;
      hits.push({ start, end: start + raw.length, raw, key: own ?? `${FOREIGN_KEY_PREFIX}${digits}` });
    }
  }
  return hits.sort((a, b) => a.start - b.start);
}

/** "info [at] example [dot] com" and "info＠example.com" are emails too, written to get past a filter. */
const WORD_EMAIL_RE =
  /(?<![A-Za-z0-9._-])([A-Za-z0-9_-]{1,40}(?:\s+dot\s+[A-Za-z0-9_-]{1,40}){0,4})\s+(?:at|\(at\)|\[at\])\s+([A-Za-z0-9-]{1,40}(?:\s+(?:dot|\(dot\)|\[dot\])\s+[A-Za-z0-9-]{1,40}){1,4})(?![A-Za-z0-9_-])/gi;
function deobfuscateEmails(text: string): string {
  return text
    .replace(/\uff20/g, '@')
    .replace(/\s*[[(]\s*at\s*[\])]\s*/gi, '@')
    .replace(/\s*[[(]\s*dot\s*[\])]\s*/gi, '.')
    // "sales dot auraplex at evil dot com"
    .replace(WORD_EMAIL_RE, (_m, local: string, domain: string) => `${local.replace(/\s+dot\s+/gi, '.')}@${domain.replace(/\s+(?:dot|\(dot\)|\[dot\])\s+/gi, '.')}`);
}

export function fixContactDetails(text0: string, allowed: AllowedContacts): ContactFix {
  const unknown: ContactFix['unknown'] = [];
  const text = deobfuscateEmails(foldDigits(text0));
  let out = text.replace(EMAIL_RE, (m) => {
    const ours = allowed.emails.find((e) => e.toLowerCase() === m.toLowerCase());
    if (ours) return ours;
    unknown.push('email');
    return m;
  });

  const ownKeys = new Set(allowed.phones.map((p) => p.key));
  let rebuilt = '';
  let at = 0;
  for (const h of findPhones(out, ownKeys, true)) {
    rebuilt += out.slice(at, h.start);
    const ours = allowed.phones.find((p) => p.key === h.key);
    if (ours) rebuilt += ours.display;
    else {
      unknown.push('phone');
      rebuilt += h.raw;
    }
    at = h.end;
  }
  out = rebuilt + out.slice(at);

  if (!unknown.includes('phone') && (FOREIGN_PHONE_RE.test(out) || SPELLED_DIGITS_RE.test(out))) unknown.push('phone');
  // A handle or an account name on a messenger is a way to reach someone that is not ours.
  if (AT_HANDLE_RE.test(out) || MESSENGER_ID_RE.test(out)) unknown.push('handle');
  return { text: out, unknown };
}

// ── Tappable pieces ──────────────────────────────────────────────────────────

export type Part = { kind: 'text' | 'email' | 'phone' | 'link'; text: string; href?: string };

// Only these hosts become links; anything else stays plain text, so the AI can
// never turn an answer into a link to somewhere we have not chosen.
const LINK_HOSTS = new Set(['auraplex.info', 'www.auraplex.info', 'wa.me']);
const LINK_RE = /https?:\/\/[^\s<>"]+|\bwww\.[^\s<>"]+|(?<![\w/:.])\/(?:en|ms|zh)\/[A-Za-z0-9\-._~%/#?=&]*/g;

function linkHref(raw: string): string | null {
  const text = raw.replace(/[.,;:!?)\]]+$/, '');
  // "//host/path" is not a path on this site: a browser would take it to another host.
  if (text.startsWith('//') || text.includes('\\')) return null;
  // "/../" and "%2e%2e" lead out of the page the visitor can see written: no link is made of them.
  if (/(?:^|\/)\.{1,2}(?:\/|$)|%2e/i.test(text.replace(/^[a-z]+:\/\/[^/]*/i, ''))) return null;
  if (text.startsWith('/')) return text;
  try {
    const u = new URL(/^https?:/i.test(text) ? text : `https://${text}`);
    if (!LINK_HOSTS.has(u.hostname.toLowerCase())) return null;
    // Our own pages open in place, on whichever host the visitor is on.
    if (u.hostname === 'wa.me') return `https://wa.me${u.pathname}`;
    const path = `${u.pathname}${u.search}${u.hash}`;
    return path.startsWith('//') || path.includes('\\') ? null : path;
  } catch {
    return null;
  }
}

function telHref(key: string): string {
  // 1-700 / 1-300 / 1-800 numbers have no country-code form.
  return /^1[378]00/.test(key) ? `tel:${key}` : `tel:+60${key}`;
}

export function linkifyParts(text: string): Part[] {
  type Span = { start: number; end: number; part: Part };
  const spans: Span[] = [];
  for (const m of text.matchAll(EMAIL_RE)) {
    const start = m.index ?? 0;
    spans.push({ start, end: start + m[0].length, part: { kind: 'email', text: m[0], href: `mailto:${m[0]}` } });
  }
  for (const h of findPhones(text)) {
    if (h.key.startsWith(LOCAL_KEY_PREFIX) || h.key.startsWith(FOREIGN_KEY_PREFIX)) continue; // no area code, or not ours: nothing to dial
    spans.push({ start: h.start, end: h.end, part: { kind: 'phone', text: h.raw, href: telHref(h.key) } });
  }
  for (const m of text.matchAll(LINK_RE)) {
    const start = m.index ?? 0;
    const shown = m[0].replace(/[.,;:!?)\]]+$/, '');
    const href = linkHref(shown);
    if (href) spans.push({ start, end: start + shown.length, part: { kind: 'link', text: shown, href } });
  }
  spans.sort((a, b) => a.start - b.start || b.end - a.end);

  const parts: Part[] = [];
  let at = 0;
  for (const s of spans) {
    if (s.start < at) continue; // overlaps an earlier piece (an email inside a link, say)
    if (s.start > at) parts.push({ kind: 'text', text: text.slice(at, s.start) });
    parts.push(s.part);
    at = s.end;
  }
  if (at < text.length) parts.push({ kind: 'text', text: text.slice(at) });
  return parts;
}
