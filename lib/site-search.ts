/**
 * Search over the site's own text (lib/passages.ts): given a visitor's
 * question, find the passages that answer it. No external service and no index
 * to build — a few hundred short passages are scored on every request, so
 * results always reflect what is currently published.
 *
 * How a passage is scored (BM25-style):
 *  - a rare word counts for more than a common one ("egg" over "labelling");
 *  - a word in the page title or the FAQ question counts for more than one in the body;
 *  - words that mean the same ("custom", "bespoke", "tersuai", "定制") are one
 *    idea, so a question finds text that words it differently
 *    (lib/search-synonyms.ts);
 *  - a passage that covers more of the question beats one that repeats a single word;
 *  - a FAQ entry is preferred for "can you…/how long…" questions, a machine for
 *    "which machine…" questions.
 *
 * `coverage` (0–1) says how much of the question a passage accounts for. The
 * chat uses it to decide when the site can answer from its own FAQ.
 */
import { SYNONYM_GROUPS } from '@/lib/search-synonyms';
import type { Passage } from '@/lib/passages';

// Words that carry no search meaning, in English and Malay.
const STOP = new Set(
  (
    'a an the and or of to for with in on at by is are was be do does did can could would should how what which who why when where ' +
    'i you we it this that these those my your our me us there any some about from as if not no yes please tell want need like ' +
    'many have has will also get give ' +
    'ada apa itu ini yang dan atau di ke dari untuk dengan pada adalah boleh bagaimana berapa mana siapa kenapa bila saya anda kami kita ' +
    'tolong nak mahu mesin adakah apakah diberi diberikan berikan memberi memberikan'
  ).split(' '),
);

/** Chinese question and filler words: they match every page, so they are cut before searching. */
const HAN_FILLER = /你们|我们|可以|能够|能否|是否|什么时候|什么|怎么|如何|请问|有没有|哪些|哪个|哪台|哪里|这台|那台|[的了吗呢吧是在有和给对要到从向把被让也都就还不与或及]/g;

const HAN = /\p{Script=Han}/u;

/** Search terms of a piece of text: Latin words (plural folded), Chinese runs (short ones whole, long ones as pairs). */
export function tokens(text: string): string[] {
  const out: string[] = [];
  for (const m of text.toLowerCase().normalize('NFKC').matchAll(/\p{Script=Han}+|[\p{Script=Latin}\p{N}]+/gu)) {
    const w = m[0];
    if (HAN.test(w)) {
      for (const piece of w.replace(HAN_FILLER, ' ').split(/\s+/).filter(Boolean)) {
        if (piece.length <= 3) out.push(piece);
        else for (let i = 0; i < piece.length - 1; i++) out.push(piece.slice(i, i + 2));
      }
    } else if (w.length > 1 && !STOP.has(w)) {
      // "machines" and "machine" should match each other.
      out.push(w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w);
    }
  }
  return [...new Set(out)];
}

/**
 * A page's title as a visitor should read it on a card. Page titles are written
 * for search engines ("Labelling Machine Repair & Service Malaysia | Auraplex");
 * on a card the brand and the repeated country are noise.
 */
export function cardTitle(title: string): string {
  const short = title
    .replace(/\s*[|–—-]\s*Auraplex\b.*$/i, '')
    .replace(/\s+Malaysia\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return short || title;
}

export type SiteHit = {
  /** The passage this card comes from (stable, e.g. "page:home#faq-3"). */
  id: string;
  title: string;
  path: string;
  /** 'faq' for a question-and-answer entry; otherwise the kind of page. */
  type: Passage['kind'];
  snippet: string;
  score: number;
  image?: string;
};

export type PassageHit = {
  passage: Passage;
  score: number;
  /** Share of the question's meaning (by rarity) found in the passage, 0–1. */
  coverage: number;
};

// ── concepts: what the question is about ────────────────────────────────────

type Alt = { term: string; weight: number; infix: boolean; noise?: boolean; phrase?: boolean };
type Concept = {
  alts: Alt[];
  idf: number;
  /** Rarity counts the best of all alternatives, not only the words the visitor typed. */
  anyAlt?: boolean;
};

const GROUPS = SYNONYM_GROUPS.map((terms) => ({ terms, tokens: terms.map((t) => (HAN.test(t) ? [t] : tokens(t))) }));

/** Malay words wear prefixes and suffixes: "menghantar", "penghantaran" → "hantar". */
function malayStem(w: string): string | null {
  if (HAN.test(w)) return null;
  const s = w
    .replace(/^(meng|meny|men|mem|me|peng|peny|pen|pem|pe|ber|ter|di|ke|se)(?=.{4})/, '')
    .replace(/(kan|an|i)$/, '');
  return s.length >= 5 && s !== w ? s : null;
}

function buildConcepts(query: string, locale: string): Omit<Concept, 'idf'>[] {
  const norm = query.toLowerCase().normalize('NFKC');
  const have = new Set(tokens(query));
  const squashed = norm.replace(/\s+/g, '');
  const absorbed = new Set<string>();
  const concepts: Omit<Concept, 'idf'>[] = [];
  // Chinese words that name an idea are taken out of the question first, so the
  // characters left over are not paired across the gap ("定制机器" → 定制 + 机器, not 制机).
  let residual = query;

  for (const g of GROUPS) {
    const typed: string[] = [];
    g.terms.forEach((term, i) => {
      const parts = g.tokens[i];
      // Chinese terms are matched in the raw question; word terms need all their words.
      const han = HAN.test(term);
      const hit = han ? squashed.includes(term) : parts.length > 0 && parts.every((t) => have.has(t));
      if (hit) typed.push(...(han ? [term] : parts));
      if (hit && han) residual = residual.split(term).join(' ');
    });
    if (typed.length === 0) continue;
    for (const t of typed) {
      absorbed.add(t);
      // The question's own pairs of a longer Chinese term ("多少钱" → 多少, 少钱) belong to it too.
      if (HAN.test(t)) for (let i = 0; i < t.length - 1; i++) absorbed.add(t.slice(i, i + 2));
    }
    const alts = new Map<string, Alt>();
    g.terms.forEach((term, i) => {
      const parts = g.tokens[i];
      // A one-word term is an alternative; a longer one only counts as the whole phrase.
      if (parts.length === 1) alts.set(parts[0], { term: parts[0], weight: 0.65, infix: false });
      else if (parts.length > 1) alts.set(term, { term: term.toLowerCase(), weight: 0.65, infix: false, phrase: true });
    });
    for (const t of typed) alts.set(t, { term: t, weight: 1, infix: false });
    concepts.push({ alts: [...alts.values()] });
  }
  // Chinese: each piece between filler words is one idea; a long one also matches by its pairs.
  for (const m of residual.toLowerCase().normalize('NFKC').matchAll(/\p{Script=Han}+/gu)) {
    for (const piece of m[0].replace(HAN_FILLER, ' ').split(/\s+/).filter(Boolean)) {
      const alts: Alt[] = [{ term: piece, weight: 1, infix: false, noise: true }];
      if (piece.length > 3) for (let i = 0; i < piece.length - 1; i++) alts.push({ term: piece.slice(i, i + 2), weight: 0.6, infix: false, noise: true });
      concepts.push({ alts, anyAlt: true });
    }
  }
  for (const t of tokens(residual.replace(/\p{Script=Han}+/gu, ' ')).slice(0, 14)) {
    if (absorbed.has(t)) continue;
    const alts: Alt[] = [{ term: t, weight: 1, infix: false }];
    const stem = locale === 'ms' ? malayStem(t) : null;
    if (stem) alts.push({ term: stem, weight: 0.8, infix: true });
    concepts.push({ alts });
  }
  return concepts;
}

// ── passage index ───────────────────────────────────────────────────────────

type Indexed = {
  p: Passage;
  /** Latin words, lower case. */
  words: string[];
  /** Words of the FAQ question or section heading: a match there says what the passage is about. */
  headWords: string[];
  /** Words of the page title. */
  titleWords: string[];
  /** All the Chinese text, for substring matching. */
  han: string;
  headHan: string;
  titleHan: string;
  len: number;
};

function split(text: string) {
  const lower = text.toLowerCase().normalize('NFKC');
  return {
    words: [...lower.matchAll(/[\p{Script=Latin}\p{N}]+/gu)].map((m) => m[0]),
    han: [...lower.matchAll(/\p{Script=Han}+/gu)].map((m) => m[0]).join(' '),
  };
}

function indexPassages(passages: Passage[]): Indexed[] {
  return passages.map((p) => {
    const body = split(p.text);
    const head = split(p.heading ?? '');
    const title = split(p.title);
    return { p, words: body.words, headWords: head.words, titleWords: title.words, han: body.han, headHan: head.han, titleHan: title.han, len: body.words.length + body.han.length / 2 };
  });
}

/** Does a word of the text match the term? Prefixes match both ways ("label" ~ "labelling", "installation" ~ "install"). */
function wordMatches(w: string, t: string, infix: boolean): boolean {
  if (infix) return w.includes(t);
  if (t.length <= 3 || w.length <= 3) return w === t;
  return w.startsWith(t) || (w.length >= 4 && t.startsWith(w));
}

/** How often an alternative occurs in one field of a passage. */
function countIn(words: string[], han: string, a: Alt): number {
  if (a.phrase) return ` ${words.join(' ')} `.split(` ${a.term} `).length - 1;
  if (HAN.test(a.term)) return han ? han.split(a.term).length - 1 : 0;
  let n = 0;
  for (const w of words) if (wordMatches(w, a.term, a.infix)) n++;
  return n;
}

// ── intent ──────────────────────────────────────────────────────────────────

const PRODUCT_RE = /\b(which|what)\s+(\w+\s+)?(machine|labeller|labeler|printer|model)s?\b|\bmachines?\s+(for|that|to)\b|\bmesin\s+mana\b|哪(台|种|个|款)?(机|贴标|打印)/i;
const QUESTION_RE =
  /\b(can|could|do|does|did|is|are|will|would|how|what|where|when|why|who)\b|\?|^\s*(boleh|adakah|apakah|bagaimana|berapa|bila|mengapa|siapa)\b|吗|么|呢|能否|是否|多久|多少|怎么|如何|哪/i;

/** The visitor wants the company's own details (phone, address, hours, visiting). */
const CONTACT_RE =
  /\b(phone|call|contact|e-?mail|whatsapp|reach|address|located|location|where|hours|open|visit|directions)\b|telefon|hubungi|menghubungi|alamat|lokasi|di\s?mana|buka|lawat|电话|联系|邮箱|地址|位置|在哪|营业|参观/i;

function priors(query: string) {
  const product = PRODUCT_RE.test(query);
  const question = !product && QUESTION_RE.test(query);
  return { faq: product ? 1 : question ? 1.7 : 1.3, machine: product ? 1.3 : 1, company: CONTACT_RE.test(query) ? 2 : question ? 1.2 : 1, news: 0.6 };
}

// ── search ──────────────────────────────────────────────────────────────────

/** Rarity stops mattering past this: one rare word must not outweigh everything else asked. */
const MAX_IDF = 3;
const HEADING_BONUS = 2.5;
/** A machine, guide or news post is named by its title; a page title is generic wording. */
const SUBJECT_TITLE = new Set(['machine', 'guide', 'news']);
const SUBJECT_BONUS = 2;
const PAGE_TITLE_BONUS = 0.5;
const K1 = 1.2;
const B = 0.5;

/** The passages that best answer the question, best first. */
export function searchPassages(passages: Passage[], query: string, limit = 8): PassageHit[] {
  const indexed = indexPassages(passages);
  const N = indexed.length;
  if (N === 0) return [];
  const locale = passages[0].locale;
  const raw = buildConcepts(query, locale);
  if (raw.length === 0) return [];
  const avgLen = indexed.reduce((n, x) => n + x.len, 0) / N || 1;

  // Rarity of each alternative across all passages (title, heading and body).
  const idfOf = new Map<string, number>();
  const idf = (a: Alt) => {
    const key = `${a.infix ? '~' : ''}${a.term}`;
    let v = idfOf.get(key);
    if (v === undefined) {
      const df = indexed.filter((x) => countIn(x.words, x.han, a) + countIn(x.headWords, x.headHan, a) + countIn(x.titleWords, x.titleHan, a) > 0).length;
      v = df === 0 && a.noise ? 0.5 : Math.min(MAX_IDF, Math.log(1 + (N - df + 0.5) / (df + 0.5)));
      idfOf.set(key, v);
    }
    return v;
  };
  const concepts: Concept[] = raw.map((c) => ({ ...c, idf: Math.max(0.05, ...c.alts.filter((a) => c.anyAlt || a.weight === 1).map(idf)) }));
  const totalIdf = concepts.reduce((n, c) => n + c.idf, 0);
  const pr = priors(query);

  const hits: PassageHit[] = [];
  for (const x of indexed) {
    let score = 0;
    let matchedIdf = 0;
    const subject = SUBJECT_TITLE.has(x.p.kind);
    for (const c of concepts) {
      const parts: number[] = [];
      let said = false;
      for (const a of c.alts) {
        const body = countIn(x.words, x.han, a);
        const inHead = countIn(x.headWords, x.headHan, a) > 0;
        const inTitle = countIn(x.titleWords, x.titleHan, a) > 0;
        if (body === 0 && !inHead && !inTitle) continue;
        // For a FAQ entry only its own question and answer say something; the generic page title does not.
        if (body > 0 || inHead || (inTitle && subject)) said = true;
        const sat = body > 0 ? (body * (K1 + 1)) / (body + K1 * (1 - B + (B * x.len) / avgLen)) : 0;
        // A word in the page title or the FAQ question says what the passage is about.
        const bonus = Math.max(inHead ? HEADING_BONUS : 0, inTitle ? (subject ? SUBJECT_BONUS : PAGE_TITLE_BONUS) : 0);
        parts.push(a.weight * idf(a) * (sat + bonus));
      }
      if (parts.length === 0) continue;
      parts.sort((a, b) => b - a);
      // The best wording counts in full; each further one adds a little.
      score += parts[0] + 0.25 * parts.slice(1).reduce((n, v) => n + v, 0);
      if (said) matchedIdf += c.idf;
    }
    if (score <= 0) continue;
    const coverage = totalIdf > 0 ? matchedIdf / totalIdf : 0;
    score *= 0.4 + 0.6 * coverage;
    const k = x.p.kind;
    score *= k === 'faq' ? pr.faq : k === 'machine' ? pr.machine : k === 'company' ? pr.company : k === 'news' ? pr.news : 1;
    hits.push({ passage: x.p, score, coverage });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** The start of a passage, cut at a word boundary. */
function snippet(text: string, max = 180): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max);
  const end = cut.lastIndexOf(' ');
  return `${cut.slice(0, end > 60 ? end : max).trim()}…`;
}

/**
 * The pages to show a visitor under an answer: the best passage of each page,
 * at most two of one kind (three near-identical machine pages is not three
 * answers), and nothing far behind the best result.
 */
export function cardsFromHits(hits: PassageHit[], limit = 3): SiteHit[] {
  const top = hits[0]?.score ?? 0;
  const seenDoc = new Set<string>();
  const perKind = new Map<string, number>();
  const cards: SiteHit[] = [];
  for (const h of hits) {
    if (h.score < top * 0.45) break;
    const p = h.passage;
    if (seenDoc.has(p.docId)) continue;
    const n = perKind.get(p.kind) ?? 0;
    if (n >= 2) continue;
    seenDoc.add(p.docId);
    perKind.set(p.kind, n + 1);
    cards.push({
      id: p.id,
      title: p.kind === 'faq' && p.heading ? p.heading : cardTitle(p.title),
      path: p.path,
      type: p.kind,
      image: p.kind === 'faq' ? undefined : p.image,
      snippet: snippet(p.text),
      score: Math.round(h.score * 10) / 10,
    });
    if (cards.length >= limit) break;
  }
  return cards;
}

/**
 * The FAQ entry that answers the question outright, when there is one: the best
 * passage is a FAQ entry and it accounts for most of what was asked. Anything
 * the site does not actually say (a price, a speed, a certificate) leaves some
 * of the question unmatched and falls below the bar.
 */
export const DIRECT_ANSWER_COVERAGE = 0.7;
export function directAnswer(hits: PassageHit[]): PassageHit | null {
  const top = hits[0];
  return top && top.passage.kind === 'faq' && top.coverage >= DIRECT_ANSWER_COVERAGE ? top : null;
}
