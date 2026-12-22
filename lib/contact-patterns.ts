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
 */

export const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;

// Groups of digits joined by a space or hyphen: "+60-3-8940-7709", "012-667 5762",
// "1700-82-6502". Whether it really is a phone number is decided by `phoneKey`,
// so dates, sizes and counts that merely look similar are left alone.
const PHONE_CANDIDATE_RE = /(?<![\w.])\+?\d[\d()]*(?:[ \u00a0-]\d[\d()]*){1,4}(?!\w)/g;

/**
 * A number's identity regardless of formatting, or null when it is not a
 * Malaysian phone number. "+60-3-8940-7709", "+603-8940 7709" and "03-8940 7709"
 * all give "389407709"; "012-667 5762" and "60126675762" both give "126675762".
 */
export function phoneKey(raw: string): string | null {
  let d = raw.replace(/\D/g, '');
  if (d.length < 9 || d.length > 12) return null;
  if (d.startsWith('1700')) return d; // 1-700 numbers have no country-code form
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
};

export function buildAllowedContacts(input: {
  email: string;
  phone: string;
  emails?: string[];
  phones: (string | undefined | null)[];
}): AllowedContacts {
  const phones: AllowedContacts['phones'] = [];
  for (const display of [input.phone, ...input.phones]) {
    const key = display ? phoneKey(display) : null;
    if (display && key && !phones.some((p) => p.key === key)) phones.push({ display, key });
  }
  return { email: input.email, phone: input.phone, emails: [...new Set([input.email, ...(input.emails ?? [])])], phones };
}

export type ContactFix = {
  text: string;
  /** What was found that is not ours: 'email' and/or 'phone'. */
  unknown: ('email' | 'phone')[];
};

export function fixContactDetails(text: string, allowed: AllowedContacts): ContactFix {
  const unknown: ContactFix['unknown'] = [];
  let out = text.replace(EMAIL_RE, (m) => {
    const ours = allowed.emails.find((e) => e.toLowerCase() === m.toLowerCase());
    if (ours) return ours;
    unknown.push('email');
    return m;
  });
  out = out.replace(PHONE_CANDIDATE_RE, (m) => {
    const key = phoneKey(m);
    if (!key) return m; // a date, a size, a count — not a phone number
    const ours = allowed.phones.find((p) => p.key === key);
    if (ours) return ours.display;
    unknown.push('phone');
    return m;
  });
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
  if (text.startsWith('/')) return text;
  try {
    const u = new URL(/^https?:/i.test(text) ? text : `https://${text}`);
    if (!LINK_HOSTS.has(u.hostname.toLowerCase())) return null;
    // Our own pages open in place, on whichever host the visitor is on.
    return u.hostname === 'wa.me' ? u.toString() : `${u.pathname}${u.search}${u.hash}`;
  } catch {
    return null;
  }
}

function telHref(display: string, key: string): string {
  return display.trim().startsWith('1700') ? `tel:${key}` : `tel:+60${key}`;
}

export function linkifyParts(text: string): Part[] {
  type Span = { start: number; end: number; part: Part };
  const spans: Span[] = [];
  for (const m of text.matchAll(EMAIL_RE)) {
    spans.push({ start: m.index, end: m.index + m[0].length, part: { kind: 'email', text: m[0], href: `mailto:${m[0]}` } });
  }
  for (const m of text.matchAll(PHONE_CANDIDATE_RE)) {
    const key = phoneKey(m[0]);
    if (key) spans.push({ start: m.index, end: m.index + m[0].length, part: { kind: 'phone', text: m[0], href: telHref(m[0], key) } });
  }
  for (const m of text.matchAll(LINK_RE)) {
    const shown = m[0].replace(/[.,;:!?)\]]+$/, '');
    const href = linkHref(shown);
    if (href) spans.push({ start: m.index, end: m.index + shown.length, part: { kind: 'link', text: shown, href } });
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
