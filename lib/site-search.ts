/**
 * Search over the site's own text (lib/passages.ts): given a visitor's
 * question, find the passages that answer it. No external service and no index
 * to build by hand — a few hundred short passages are scored on every request
 * (the word index is built once per passages array and reused), so results
 * always reflect what is currently published.
 *
 * How a passage is scored (BM25-style):
 *  - a rare word counts for more than a common one ("egg" over "labelling");
 *  - a word in the page title or the FAQ question counts for more than one in the body;
 *  - words that mean the same ("custom", "bespoke", "tersuai", "定制") are one
 *    idea, so a question finds text that words it differently
 *    (lib/search-synonyms.ts);
 *  - a passage that covers more of the question beats one that repeats a single word;
 *  - a FAQ entry is preferred for "can you…/how long…" questions, a machine for
 *    "which machine…" questions;
 *  - a misspelt word the site never uses is read as the nearest word it does use.
 *
 * `coverage` (0–1) says how much of the question a passage accounts for;
 * `hitConfidence` turns coverage and score into high / medium / low, which is
 * what decides whether the site answers from its own text, offers it as "the
 * closest thing on our website", or hands the visitor to the team.
 *
 * Pure: no framework, so scripts (npm run check:ai, npm run eval:ai) use it as is.
 */
import { SYNONYM_GROUPS, WEAK_FIRST_TERMS, t2s } from '@/lib/search-synonyms';
import type { Passage } from '@/lib/passages';

// Words that carry no search meaning, in English and Malay. Request verbs, thanks
// and filler are here too: "Do you sell…?", "tell me more", "terima kasih" say nothing about the topic.
const STOP = new Set(
  (
    'a an the and or of to for with in on at by is are was were be been am do does did can could would should how what which who why when where whom whose ' +
    'i you we it this that these those my your our me us there any some about from as if not no yes please tell want need like ' +
    'many have has had will also get give he she they them their his her its than then so just very too here now more up out ' +
    'fully completely totally really actually exactly specifically especially mainly usually normally typically currently directly quite rather ur whats pls plz thx ' +
    'sell offer make makes produce sells offers provide provides supply list show buy purchase available info information details detail ok okay ' +
    'thanks thank hello hi hey yep yeah sure alright auraplex malaysia company ' +
    'ada apa itu ini yang dan atau di ke dari untuk dengan pada adalah boleh bagaimana berapa mana siapa kenapa bila saya anda kami kita awak kamu ' +
    'tolong nak mahu mesin adakah bolehkah apakah diberi diberikan berikan memberi memberikan ' +
    'ya tidak tak okey terima kasih sila jual menjual tawar menawarkan sedia menyediakan senarai tunjuk tunjukkan beli membeli bekalkan ' +
    'beritahu lagi sahaja juga semua tentang mengenai buat membuat bikin dibuat dijual dijualkan oleh pukul baik'
  ).split(' '),
);

/** Chinese question and filler words: they match every page, so they are cut before searching. */
const HAN_FILLER =
  /你们|我们|可以|能够|能否|是否|什么时候|什么|怎么|如何|请问|有没有|有无|哪些|哪个|哪台|哪里|这台|那台|销售|出售|提供|供应|生产|制造|购买|好的|谢谢|你好|再多|一点|马来西亚|需要|几点|[你我他它谁的了吗呢吧是在有和给对要到从向把被让也都就还不与或及卖买做咋]/g;

const HAN = /\p{Script=Han}/u;

/** Search terms of a piece of text: Latin words (plural folded), Chinese runs (short ones whole, long ones as pairs). */
export function tokens(text: string): string[] {
  const out: string[] = [];
  for (const m of t2s(text).toLowerCase().normalize('NFKC').matchAll(/\p{Script=Han}+|[\p{Script=Latin}\p{N}]+/gu)) {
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

export type SearchOptions = {
  /** Only passages of these kinds. */
  kinds?: Passage['kind'][];
  /** Only passages whose docId starts with one of these prefixes, e.g. 'page:internship'. */
  docPrefixes?: string[];
};

// ── confidence ──────────────────────────────────────────────────────────────

type ConfidenceThresholds = {
  HIGH_COVERAGE: number;
  HIGH_SCORE: number;
  MEDIUM_COVERAGE: number;
  MEDIUM_SCORE: number;
};

/**
 * When is a hit good enough to answer from? Scores are not comparable across the
 * three languages (the corpora differ in size, and Chinese is matched by pairs of
 * characters), so each language has its own bars. They were set against
 * `npm run eval:ai`: high must never be reached by a question the site cannot
 * answer, and medium by very few of them. Retune only with that script, and re-run
 * `npm run check:ai` after: the answers pin their behaviour on these numbers.
 */
export const CONFIDENCE: Record<'en' | 'ms' | 'zh', ConfidenceThresholds> = {
  en: { HIGH_COVERAGE: 0.6, HIGH_SCORE: 5, MEDIUM_COVERAGE: 0.3, MEDIUM_SCORE: 3 },
  ms: { HIGH_COVERAGE: 0.6, HIGH_SCORE: 5, MEDIUM_COVERAGE: 0.3, MEDIUM_SCORE: 3 },
  zh: { HIGH_COVERAGE: 0.6, HIGH_SCORE: 5, MEDIUM_COVERAGE: 0.3, MEDIUM_SCORE: 3 },
};

/** How sure is the site that this passage answers the question? A missing hit is 'low'. */
export function hitConfidence(hit: PassageHit | undefined): 'high' | 'medium' | 'low' {
  if (!hit) return 'low';
  const c = CONFIDENCE[hit.passage.locale] ?? CONFIDENCE.en;
  if (hit.coverage >= c.HIGH_COVERAGE && hit.score >= c.HIGH_SCORE) return 'high';
  if (hit.coverage >= c.MEDIUM_COVERAGE && hit.score >= c.MEDIUM_SCORE) return 'medium';
  return 'low';
}

// ── concepts: what the question is about ────────────────────────────────────

type Alt = {
  term: string;
  weight: number;
  infix: boolean;
  noise?: boolean;
  phrase?: boolean;
  /** Filled in once per question by `prepare`: where in the passages this alternative occurs. */
  counts?: AltCounts;
};

/** Where one alternative occurs: how often in each passage's body, heading and title, and in how many passages. */
type AltCounts = { body: Uint16Array; head: Uint16Array; title: Uint16Array; topic: Uint16Array; df: number; idf: number };
type Concept = {
  alts: Alt[];
  idf: number;
  /** The site mentions the word in a few places only (a real, specific topic such as "filling"). */
  rare?: boolean;
  /** Rarity counts the best of all alternatives, not only the words the visitor typed. */
  anyAlt?: boolean;
  /** A modifier such as "how long": it counts for little next to a real subject. */
  weak?: boolean;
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
    const typedHan: string[] = [];
    g.terms.forEach((term, i) => {
      const parts = g.tokens[i];
      // Chinese terms are matched in the raw question; word terms need all their words.
      const han = HAN.test(term);
      const hit = han ? squashed.includes(term) : parts.length > 0 && parts.every((t) => have.has(t));
      if (hit) typed.push(...(han ? [term] : parts));
      if (hit && han) typedHan.push(term);
    });
    // The longest term goes first, so "多长时间" is taken out whole and does not leave "时间" behind.
    for (const term of typedHan.sort((a, b) => b.length - a.length)) residual = residual.split(term).join(' ');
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
      // A word the search ignores in questions ("mesin", "where") is still a way the
      // site words the idea, so it is looked for in the passages.
      if (parts.length === 1) alts.set(parts[0], { term: parts[0], weight: 0.65, infix: false });
      else if (parts.length === 0 && /^[\p{Script=Latin}\p{N}]+$/u.test(term)) alts.set(term, { term: term.toLowerCase(), weight: 0.65, infix: false });
      else if (parts.length > 1) alts.set(term, { term: term.toLowerCase(), weight: 0.65, infix: false, phrase: true });
    });
    for (const t of typed) alts.set(t, { term: t, weight: 1, infix: false });
    concepts.push({ alts: [...alts.values()], weak: WEAK_FIRST_TERMS.has(g.terms[0]) });
  }
  // Chinese: each piece between filler words is one idea; a long one also matches by its pairs.
  for (const m of residual.toLowerCase().normalize('NFKC').matchAll(/\p{Script=Han}+/gu)) {
    const pieces = m[0].replace(HAN_FILLER, ' ').split(/\s+/).filter(Boolean);
    for (const piece of pieces) {
      // A lone character beside real words is a leftover particle, not an idea.
      if (piece.length === 1 && (concepts.length > 0 || pieces.some((p) => p.length > 1))) continue;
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

/** One field of a passage (body, heading or title) as the search sees it. */
type Field = {
  /** Latin words, lower case, with how often each occurs. */
  tf: Map<string, number>;
  /** The words joined by spaces (with a space at each end), for phrase matching. */
  line: string;
  /** All the Chinese text, for substring matching. */
  han: string;
  /** Number of Latin words. */
  n: number;
};

type Indexed = {
  p: Passage;
  /** The page's topic words (see `topicOf`), shared by all passages of the page. */
  topic: Field | null;
  /** The text itself. */
  body: Field;
  /** Words of the FAQ question or section heading: a match there says what the passage is about. */
  head: Field;
  /** Words of the page title. */
  title: Field;
  len: number;
  /** Position in `indexed`. */
  i: number;
  /** The words of the title before any "?", "|" or ":" (machines, guides and news posts are matched by title). */
  titleTokens?: Set<string>;
};

type Index = {
  indexed: Indexed[];
  avgLen: number;
  locale: string;
  /** Every Latin word of the passages, once, for matching a question's word against them. */
  words: string[];
  /** The passage words each alternative matches, filled in as questions need them. */
  matches: Map<string, string[]>;
  /**
   * Occurrences and rarity (idf) of each alternative, filled in as questions need
   * them and kept: the same words are asked again and again, and nothing is
   * recounted for them.
   */
  alts: Map<string, AltCounts>;
  /** Every Latin word of the site (and of the synonym list) with how often it occurs, for misspellings. */
  vocab: Map<string, number> | null;
  /** What each unknown word was read as (itself when nothing is close), so a typo is looked up once. */
  typos: Map<string, string>;
};

function field(text: string): Field {
  const lower = text.toLowerCase().normalize('NFKC');
  const words = [...lower.matchAll(/[\p{Script=Latin}\p{N}]+/gu)].map((m) => m[0]);
  const tf = new Map<string, number>();
  for (const w of words) tf.set(w, (tf.get(w) ?? 0) + 1);
  return {
    tf,
    line: ` ${words.join(' ')} `,
    han: [...lower.matchAll(/\p{Script=Han}+/gu)].map((m) => m[0]).join(' '),
    n: words.length,
  };
}

const INDEXES = new WeakMap<Passage[], Index>();

/** The word index of a passages array, built once. Arrays are treated as read-only: a changed site is a new array. */
function indexFor(passages: Passage[]): Index {
  const cached = INDEXES.get(passages);
  if (cached) return cached;
  const all = new Set<string>();
  const indexed: Indexed[] = passages.map((p, i) => {
    const body = field(p.text);
    const head = field(p.heading ?? '');
    const title = field(p.title);
    for (const f of [body, head, title]) for (const w of f.tf.keys()) all.add(w);
    return { p, i, topic: null, body, head, title, len: body.n + body.han.length / 2 };
  });
  attachTopics(indexed, all);
  const index: Index = {
    indexed,
    avgLen: indexed.reduce((n, x) => n + x.len, 0) / (indexed.length || 1) || 1,
    locale: passages[0]?.locale ?? 'en',
    words: [...all],
    matches: new Map(),
    alts: new Map(),
    vocab: null,
    typos: new Map(),
  };
  INDEXES.set(passages, index);
  return index;
}

/**
 * What a page is about. The words of a page's title that most of its passages
 * also use ("Internship — Auraplex": "internship") are its topic. A FAQ entry such
 * as "How long is the program?" never says the word itself, yet it is plainly
 * about the internship: without this, "How long is the internship?" would find
 * "What happens after the internship?" instead.
 */
const TOPIC_SHARE = 0.4;
const MIN_PASSAGES_FOR_TOPIC = 3;

function attachTopics(indexed: Indexed[], vocab: Set<string>): void {
  const byDoc = new Map<string, Indexed[]>();
  for (const x of indexed) {
    if (SUBJECT_TITLE.has(x.p.kind)) continue; // a machine, guide or news post is matched by its title already
    (byDoc.get(x.p.docId) ?? byDoc.set(x.p.docId, []).get(x.p.docId)!).push(x);
  }
  for (const group of byDoc.values()) {
    if (group.length < MIN_PASSAGES_FOR_TOPIC) continue;
    const title = group[0].p.title.split(/[|–—:：｜]/)[0];
    const terms = tokens(title);
    const words: string[] = [];
    const hans: string[] = [];
    for (const t of terms) {
      const isHan = HAN.test(t);
      let n = 0;
      for (const x of group) {
        const said = isHan
          ? x.body.han.includes(t) || x.head.han.includes(t)
          : [...x.body.tf.keys(), ...x.head.tf.keys()].some((w) => wordMatches(w, t, false));
        if (said) n++;
      }
      if (n / group.length < TOPIC_SHARE) continue;
      if (isHan) hans.push(t);
      else {
        words.push(t);
        vocab.add(t);
      }
    }
    if (words.length === 0 && hans.length === 0) continue;
    const topic: Field = { tf: new Map(words.map((w) => [w, 1])), line: ` ${words.join(' ')} `, han: hans.join(' '), n: words.length };
    for (const x of group) x.topic = topic;
  }
}

/**
 * The part of a title that names its subject: "What is a labelling machine and how
 * does it work?" is about "a labelling machine"; the rest is a second question.
 */
function titleHead(title: string): string {
  return title.split(/[?？|｜–—:：]/)[0].split(/\s+(?:and|dan)\s+|和|及/i)[0];
}

/** The same word in another form: "labeller" and "labelling", "machine" and "machines". */
function sameWord(a: string, b: string): boolean {
  return a === b || (a.length >= 6 && b.length >= 6 && a.slice(0, 5) === b.slice(0, 5));
}

/** Does a word of the text match the term? Prefixes match both ways ("label" ~ "labelling", "installation" ~ "install"). */
function wordMatches(w: string, t: string, infix: boolean): boolean {
  if (infix) return w.includes(t);
  if (t.length <= 3 || w.length <= 3) return w === t;
  if (w.startsWith(t)) return true;
  // The question's word may be longer than the text's only by a real suffix
  // ("installation" ~ "install"), not "printer" ~ "print".
  return t.startsWith(w) && /^(s|es|ed|ing|ation|ations|ion|ions|ment|ments|al)$/.test(t.slice(w.length));
}

/** The words of the passages that an alternative matches. Worked out once per alternative, then reused by every question. */
function matchingWords(index: Index, a: Alt): string[] {
  const key = `${a.infix ? '~' : ''}${a.term}`;
  let m = index.matches.get(key);
  if (!m) {
    m = index.words.filter((w) => wordMatches(w, a.term, a.infix));
    index.matches.set(key, m);
  }
  return m;
}

/** How often `needle` occurs in `hay` (not overlapping). */
function countSub(hay: string, needle: string): number {
  if (!hay || !needle) return 0;
  let n = 0;
  for (let i = hay.indexOf(needle); i >= 0; i = hay.indexOf(needle, i + needle.length)) n++;
  return n;
}

/** How often an alternative occurs in one field of a passage. */
function countIn(index: Index, f: Field, a: Alt): number {
  if (a.phrase) return countSub(f.line, ` ${a.term} `);
  if (HAN.test(a.term)) return countSub(f.han, a.term);
  let n = 0;
  for (const w of matchingWords(index, a)) n += f.tf.get(w) ?? 0;
  return n;
}

/** Rarity stops mattering past this: one rare word must not outweigh everything else asked. */
const MAX_IDF = 3;
/** The most alternatives remembered; visitors can type any word, so the memory is bounded. */
const MAX_REMEMBERED_ALTS = 3000;

/** Count an alternative in every passage once, and remember it. */
function prepare(index: Index, a: Alt): Alt {
  const key = `${a.phrase ? '"' : ''}${a.infix ? '~' : ''}${a.term}`;
  let c = index.alts.get(key);
  if (!c) {
    const n = index.indexed.length;
    c = { body: new Uint16Array(n), head: new Uint16Array(n), title: new Uint16Array(n), topic: new Uint16Array(n), df: 0, idf: 0 };
    index.indexed.forEach((x, i) => {
      c!.body[i] = countIn(index, x.body, a);
      c!.head[i] = countIn(index, x.head, a);
      c!.title[i] = countIn(index, x.title, a);
      c!.topic[i] = x.topic ? countIn(index, x.topic, a) : 0;
      if (c!.body[i] + c!.head[i] + c!.title[i] > 0) c!.df++;
    });
    c.idf = Math.min(MAX_IDF, Math.log(1 + (n - c.df + 0.5) / (c.df + 0.5)));
    if (index.alts.size >= MAX_REMEMBERED_ALTS) index.alts.clear();
    index.alts.set(key, c);
  }
  a.counts = c;
  return a;
}

// ── misspellings ────────────────────────────────────────────────────────────

/** Edit distance with swaps counting as one edit ("tary" → "tray"); gives up above `max`. */
function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const dp: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
    }
  }
  return dp[a.length][b.length];
}

function vocabOf(index: Index): Map<string, number> {
  if (index.vocab) return index.vocab;
  const vocab = new Map<string, number>();
  for (const x of index.indexed) for (const f of [x.body, x.head, x.title]) for (const [w, n] of f.tf) vocab.set(w, (vocab.get(w) ?? 0) + n);
  for (const g of SYNONYM_GROUPS) for (const t of g) for (const w of tokens(t)) vocab.set(w, (vocab.get(w) ?? 0) + 1);
  index.vocab = vocab;
  return vocab;
}

/**
 * A word the site never uses but that is within one edit (two for long words) of
 * one it does is replaced by it: "warrenty" → "warranty", "instalation" → "installation".
 * A word with no near neighbour is left alone ("coffee" stays "coffee": the site
 * really has nothing on it, and the search should know that).
 */
function fixTypos(query: string, index: Index): string {
  const vocab = vocabOf(index);
  return query.replace(/[\p{Script=Latin}]{4,}/gu, (w) => {
    const lw = w.toLowerCase();
    if (vocab.has(lw) || STOP.has(lw) || vocab.has(lw.replace(/s$/, ''))) return w;
    const known = index.typos.get(lw);
    if (known !== undefined) return known === lw ? w : known;
    const max = lw.length >= 8 ? 2 : 1;
    let best: string | null = null;
    let bestD = max + 1;
    let bestN = 0;
    for (const [v, n] of vocab) {
      if (v.length < 4) continue;
      const d = editDistance(lw, v, max);
      if (d < bestD || (d === bestD && n > bestN)) {
        best = v;
        bestD = d;
        bestN = n;
      }
    }
    const fixed = best && bestD <= max ? best : lw;
    index.typos.set(lw, fixed);
    return fixed === lw ? w : fixed;
  });
}

// ── intent ──────────────────────────────────────────────────────────────────

const PRODUCT_RE = /\b(which|what)\s+(\w+\s+)?(machine|labeller|labeler|printer|model)s?\b|\bmachines?\s+(for|that|to)\b|\bmesin\s+mana\b|哪(台|种|个|款)?(机|贴标|打印)/i;
const QUESTION_RE =
  /\b(can|could|do|does|did|is|are|will|would|how|what|where|when|why|who)\b|\?|^\s*(boleh|adakah|apakah|bagaimana|berapa|bila|mengapa|siapa)\b|吗|么|呢|能否|是否|多久|多少|怎么|如何|哪/i;

/** The visitor wants the company's own details (phone, address, hours, visiting). */
const CONTACT_RE =
  /\b(phone|call|contact|e-?mail|whatsapp|reach|address|located|location|where|hours|open|visit|directions)\b|telefon|hubungi|menghubungi|alamat|lokasi|di\s?mana|buka|lawat|电话|联系|邮箱|地址|位置|在哪|营业|参观/i;

/** "What is…?" questions are answered by a guide, not by the page that merely mentions the thing. */
const DEFINE_RE = /\bwhat (is|are)\b|apakah itu|apa itu|什么是|是什么|\bdifference between\b|perbezaan|区别/i;

/** "What do you sell?" asks for the range: it should reach the pages that list the types. */
const OVERVIEW_RE =
  /\bwhat\b.*\b(do you|does auraplex)\b.*\b(sell|make|offer|produce|supply)\b|\bwhat (do|does) (you|auraplex) do\b|apa(kah)?\b.*\b(auraplex|anda)\b.*\b(buat|jual|lakukan)\b|\b(dibuat|dijual)\b.*\bauraplex\b|\bwhat (products|machines|labelling machines|equipment)\b|\b(list|show)\b.*\b(all|your)\b.*\b(machines|products)\b|\b(product|machine) range\b|apa(kah)?\b.*\b(jual|buat|tawar|ada)\b.*\b(mesin|produk)|apa(kah)? (produk|mesin)|semua mesin|senarai|卖(什么|哪些)|做(什么|哪些)|有(什么|哪些)(机|产品|贴标)|生产(什么|哪些)|产品有哪些|所有(机器|产品)|你们有哪些/i;

/** A noun phrase about a machine with no question in it ("egg tray labeller"): the visitor wants the machine. */
const PRODUCT_NOUN_RE = /\b(?:labell?ers?|labelers?|applicators?|printers?|sealers?|pelabel)\b/i;
const OFFER_RE = new RegExp(
  [
    '\\b(?:do|does|can|will) you (?:sell|make|have|offer|stock|supply|produce)\\b[^?]{0,40}\\b(?:labell?ers?|labelers?|applicators?|printers?|sealers?)\\b',
    // "Can you label metal cans?": which machine does that is the question
    '\\b(?:can|could|do|does) (?:you|your (?:machines?|labell?ers?)) (?:label|print|seal|apply labels?)\\b',
    '\\bboleh (?:anda |awak )?(?:melabel|menampal|mencetak|mengedap)\\b',
    '[可能]给.{1,8}贴标|可以贴标|能贴标',
  ].join('|'),
  'iu',
);

function priors(query: string) {
  const product = PRODUCT_RE.test(query) || OFFER_RE.test(query) || (!QUESTION_RE.test(query) && PRODUCT_NOUN_RE.test(query));
  const question = !product && QUESTION_RE.test(query);
  return { faq: product ? 1 : question ? 1.7 : 1.3, machine: product ? 1.3 : 1, company: CONTACT_RE.test(query) ? 2 : question ? 1.2 : 1, news: 0.9 };
}

/**
 * "Do you sell…?", "Adakah anda menjual…?", "你们卖…吗？": the visitor asks what the
 * company offers. A guide or a news post that merely mentions the thing ("label
 * rolls") is not the company saying it sells it, so they cannot answer such a
 * question with confidence. A visitor who asks for a guide or news by name is exempt.
 */
const PRODUCT_INTENT_RE = new RegExp(
  [
    '\\b(?:do|does|can|could|will|would) (?:you|auraplex|your company)\\b[^?]{0,20}\\b(?:sell|make|have|offer|stock|supply|produce|provide|carry|manufacture)\\b',
    '\\bwhat (?:\\w+ ){0,3}(?:do|does) (?:you|auraplex) (?:sell|make|offer|stock|supply|produce|have)\\b',
    '\\b(?:adakah|ada)\\s+(?:anda|awak|kamu|auraplex)\\b[^?]{0,20}\\b(?:jual|menjual|membuat|buat|menawarkan|bekalkan|membekalkan|menyediakan|ada)\\b',
    '(?:你们|贵公司|auraplex)(?:有|卖|生产|做|提供|销售|出售)',
  ].join('|'),
  'iu',
);
const ASKS_FOR_ARTICLE_RE = /\b(?:guides?|articles?|blogs?|news|posts?|read)\b|panduan|berita|指南|新闻/iu;

// ── what the site does not state ────────────────────────────────────────────

/**
 * Some questions ask for a figure or a document the site does not publish: a
 * price, a speed per minute, an ISO certificate, a discount. The words of such a
 * question ("flat labelling machine") match a machine page perfectly while the
 * point of the question ("how much") is nowhere in it, which would look like a
 * confident match. For these topics a passage that does not actually state the
 * thing asked can match at most `UNSTATED_COVERAGE` of the question, so it falls
 * below any confidence bar and the visitor is handed to the team.
 */
const UNSTATED_COVERAGE = 0.2;
/** A word found in this few passages or fewer is a specific topic, not a general word like "machine". */
const RARE_DF = 3;
const UNSTATED_SCORE_FACTOR = 0.5;

type FigureTopic = {
  /** The question asks for it. */
  asks: (q: string) => boolean;
  /** The passage states it. */
  states: (text: string, q: string) => boolean;
};

const QUOTE_PROCESS =
  /(?:how (?:do|can) i|where (?:do|can) i) (?:get|request|ask for) (?:a )?(?:price )?quot\w*|request a quote|(?:cara|bagaimana).{0,15}sebut harga|minta sebut harga|(?:怎么|如何|怎样).{0,6}(?:报价|询价)|获取报价/iu;
const wordsRe = (src: string) => new RegExp(src, 'iu');

const FIGURE_TOPICS: Record<string, FigureTopic> = {
  price: {
    asks: (q) =>
      !QUOTE_PROCESS.test(q) &&
      wordsRe(
        '\\b(?:prices?|pricing|costs?|expensive|how much(?! (?:time|space|training|power|longer|does (?:the )?(?:install\\w*|deliver\\w*))))\\b|\\bharga\\b|\\bkos\\b|berapa (?:ringgit|rm)\\b|价格|价钱|多少钱|费用|售价',
      ).test(q),
    states: (t) => /(?:\b(?:rm|myr|usd|sgd)\s?|[$€£¥]\s?)\d|\d\s?(?:ringgit|dollars?|rm\b|令吉|马币|元)/iu.test(t),
  },
  speed: {
    asks: (q) =>
      wordsRe(
        '\\b(?:per (?:minute|hour|min|hr)|bpm|speeds?|throughputs?|how fast|capacity|output rate|production output|how many [^?]{0,30}? (?:per|a|each|every) (?:min(?:ute)?|hour|sec(?:ond)?))\\b|seminit|sejam|kelajuan|berapa laju|kapasiti|kadar output|每分钟|每小时|速度|产能|多快',
      ).test(q),
    states: (t) => /\d[\d.,\s–-]*(?:[a-z]+\s+){0,2}(?:\/|per |an? )\s*(?:min|hour|hr|sec)|\b(?:bpm|ppm)\b|每分钟\s*\d|\d\s*(?:个|瓶|件)?\s*每分钟|seminit/iu.test(t),
  },
  certification: {
    asks: (q) => /\b(?:CE|UL)\b/u.test(q) || wordsRe('\\b(?:iso(?:[\\s-]?\\d{3,5})?|sirim|fda|halal|haccp|c?gmp|rohs|t[üu]v)\\b|certif(?:y|ied|icates?|ications?)|accredit\\w*|sijil|persijilan|diperakui|认证|证书|清真').test(q),
    states: (t, q) => {
      // A named standard must be named in the passage; a plain "certificate?" only needs the passage to say something about certificates.
      const named = [...q.matchAll(/\b(?:CE|UL)\b|\b(?:iso(?:[\s-]?\d{3,5})?|sirim|fda|halal|haccp|c?gmp|rohs|t[üu]v)\b/giu)]
        .map((m) => m[0])
        .filter((w) => /^(?:CE|UL)$/.test(w) || !/^(?:ce|ul)$/i.test(w));
      if (named.length > 0) return named.every((w) => new RegExp(`\\b${w.replace(/[\s-]+/g, '[\\s-]?')}\\b`, /^(?:CE|UL)$/.test(w) ? 'u' : 'iu').test(t));
      return /certif|accredit|sijil|认证|证书/iu.test(t);
    },
  },
  discount: {
    asks: (q) => wordsRe('\\b(?:discounts?|promo(?:tion)?s?|cheaper|bulk (?:price|order))\\b|diskaun|potongan|折扣|打折|优惠').test(q),
    states: (t) => wordsRe('\\b(?:discounts?|promo(?:tion)?s?)\\b|diskaun|potongan|折扣|打折|优惠').test(t),
  },
  power: {
    asks: (q) => wordsRe('\\b(?:voltages?|kw|kilowatts?|amps?|watts?|power (?:consumption|supply|requirements?|rating|needed)|electric(?:ity|al)?)\\b|voltan|elektrik|电压|功率|耗电|用电').test(q),
    states: (t) => /\d\s*(?:v|vac|kw|w|hz|amps?)\b|\d\s*(?:伏|瓦|千瓦)/iu.test(t),
  },
  dimensions: {
    asks: (q) =>
      wordsRe('\\b(?:weigh(?:s|t)?|how (?:heavy|big|large) is (?:the|your|a|an) machines?|dimensions? of (?:the|your) machines?|machine (?:size|dimensions?))\\b|\\bberat\\b|dimensi mesin|saiz mesin|重量|多重|机器尺寸|机器大小').test(q),
    states: (t) => /\d[\d.,]*\s*(?:kg|公斤|千克)|\d+\s*[x×]\s*\d+/iu.test(t),
  },
  // Figures about the company itself, which the site does not publish.
  size: {
    asks: (q) =>
      wordsRe(
        '\\bhow many (?:employees|staff|workers|people work|customers|clients|offices|branches|countries)\\b|\\b(?:annual (?:revenue|sales)|revenue|turnover|headcount|company size)\\b|\\bhow (?:big|large) is (?:the |your )?company\\b|\\bwhen (?:was|were) (?:the company |auraplex )?(?:founded|established)\\b|berapa ramai (?:pekerja|kakitangan|staf|pelanggan)|berapa banyak (?:cawangan|pelanggan|pekerja)|hasil tahunan|jumlah (?:pekerja|kakitangan)|pusing ganti|有多少(?:员工|职员|客户|分公司|分店|国家)|员工(?:人数|数量)|营业额|年收入|营收|成立于|哪年成立|什么时候成立',
      ).test(q),
    states: (t) => wordsRe('\\d[\\d,]*\\+?\\s*(?:employees|staff|workers|customers|clients|branches|offices|countries)\\b|(?:founded|established|since|ditubuhkan|成立于)\\D{0,12}(?:19|20)\\d\\d|\\d\\s*(?:名员工|位员工|家客户|个国家)').test(t),
  },
  // Everyday topics no page of a machine maker can answer, whatever words they share with the site ("Selangor").
  elsewhere: {
    asks: (q) => wordsRe('\\b(?:weather|rainfall|raining|football|soccer|recipes?|lottery|horoscope|bitcoin)\\b|cuaca|hujan|bola sepak|resipi|天气|下雨|足球|食谱|彩票').test(q),
    states: () => false,
  },
  payment: {
    asks: (q) => wordsRe('\\b(?:instal+ments?|financ(?:e|ing)|leas(?:e|ing)|payment terms?|deposit|loan)\\b|ansuran|pembiayaan|bayaran|pinjaman|分期|付款|融资|定金|贷款').test(q),
    states: (t) => wordsRe('\\b(?:instal+ments?|financ(?:e|ing)|leas(?:e|ing)|payment terms?|deposit|loan)\\b|ansuran|pembiayaan|bayaran|pinjaman|分期|付款|融资|定金|贷款').test(t),
  },
};

// ── search ──────────────────────────────────────────────────────────────────

const HEADING_BONUS = 2.5;
/** A FAQ question is the topic of its entry, more than a section heading is of a page chunk. */
const FAQ_HEADING_BONUS = 3.5;
/** A machine, guide or news post is named by its title; a page title is generic wording. */
const SUBJECT_TITLE = new Set(['machine', 'guide', 'news']);
const SUBJECT_BONUS = 2;
const PAGE_TITLE_BONUS = 0.5;
/** A question that is, word for word, a title ("What is a wrap-around labelling machine?") gets that page. */
const TITLE_MATCH_BONUS = 12;
const EXACT_TITLE_BONUS = 4;
const K1 = 1.2;
const B = 0.5;
/** A modifier ("how long") is worth this share of its rarity when a real subject is also asked. */
const WEAK_SHARE = 0.3;
/** …but a heading that is itself the modifier ("How long is lead time?") is about it: worth more. */
const WEAK_HEAD_SHARE = 0.6;
/** A "how long" question answered by a passage that says nothing about time or duration loses a little. */
const WEAK_MISSED_FACTOR = 0.85;

/** The passages that best answer the question, best first. */
export function searchPassages(passages: Passage[], query: string, limit = 8, opts: SearchOptions = {}): PassageHit[] {
  if (passages.length === 0) return [];
  const index = indexFor(passages);
  const { indexed } = index;
  const locale = index.locale;

  const asked = t2s(query).normalize('NFKC');
  let q = asked;
  if (OVERVIEW_RE.test(q)) q += HAN.test(q) ? ' 类型' : locale === 'ms' ? ' jenis' : ' types';
  q = fixTypos(q, index);
  const raw = buildConcepts(q, locale);
  if (raw.length === 0) return [];
  for (const c of raw) for (const a of c.alts) prepare(index, a);

  // Rarity of each alternative across all passages (title, heading and body).
  // A Chinese run that appears nowhere is probably a particle, not a topic: it counts for little.
  const idf = (a: Alt) => (a.counts!.df === 0 && a.noise ? 0.5 : a.counts!.idf);
  const concepts: Concept[] = raw.map((c) => ({ ...c, idf: Math.max(0.05, ...c.alts.filter((a) => c.anyAlt || a.weight === 1).map(idf)) }));
  const hasSubject = concepts.some((c) => !c.weak);
  if (hasSubject) for (const c of concepts) if (c.weak) c.idf *= WEAK_SHARE;
  for (const c of concepts) {
    const typed = c.alts.filter((a) => a.weight === 1 && !a.noise);
    c.rare = !c.weak && typed.length > 0 && typed.every((a) => a.counts!.df >= 1 && a.counts!.df <= RARE_DF);
  }
  const totalIdf = concepts.reduce((n, c) => n + c.idf, 0);
  const qTokens = new Set(tokens(q));
  const pr = priors(q);
  const defines = DEFINE_RE.test(q);
  const unstated = Object.values(FIGURE_TOPICS).filter((t) => t.asks(asked));
  const offers = PRODUCT_INTENT_RE.test(asked) && !ASKS_FOR_ARTICLE_RE.test(asked);

  const hits: PassageHit[] = [];
  for (const x of indexed) {
    if (opts.kinds && !opts.kinds.includes(x.p.kind)) continue;
    if (opts.docPrefixes && !opts.docPrefixes.some((d) => x.p.docId.startsWith(d))) continue;
    const i = x.i;
    let score = 0;
    let matchedIdf = 0;
    let rareMissed = false;
    let weakMissed = false;
    const subject = SUBJECT_TITLE.has(x.p.kind);
    for (const c of concepts) {
      const parts: number[] = [];
      let said = false;
      let bigramMatches = 0;
      let wholeMatched = false;
      let weakInHead = false;
      for (const a of c.alts) {
        const body = a.counts!.body[i];
        const inHead = a.counts!.head[i] > 0;
        const inTitle = a.counts!.title[i] > 0;
        const inTopic = a.counts!.topic[i] > 0;
        if (inHead) weakInHead = true;
        if (body === 0 && !inHead && !inTitle && !inTopic) continue;
        // For a FAQ entry only its own question and answer say something; the generic page title does not
        // (but the page's topic does: see attachTopics).
        if (body > 0 || inHead || (inTitle && subject) || inTopic) {
          said = true;
          if (c.anyAlt) {
            if (a.weight === 1) wholeMatched = true;
            else bigramMatches++;
          }
        }
        let sat = body > 0 ? (body * (K1 + 1)) / (body + K1 * (1 - B + (B * x.len) / index.avgLen)) : 0;
        // A word in the page title or the FAQ question says what the passage is about.
        let bonus = Math.max(inHead ? (x.p.kind === 'faq' ? FAQ_HEADING_BONUS : HEADING_BONUS) : 0, inTitle ? (subject ? SUBJECT_BONUS : PAGE_TITLE_BONUS) : 0);
        if (inTopic) {
          // The page's topic counts as if the passage said it once in its heading, so a passage
          // that repeats the word does not beat one that is about the same thing in other words.
          sat = Math.max(sat, 1);
          bonus = Math.max(bonus, x.p.kind === 'faq' ? FAQ_HEADING_BONUS : HEADING_BONUS);
        }
        parts.push(a.weight * idf(a) * (sat + bonus));
      }
      if (parts.length === 0) {
        if (c.rare) rareMissed = true;
        if (c.weak && hasSubject) weakMissed = true;
        continue;
      }
      parts.sort((a, b) => b - a);
      // The best wording counts in full; each further one adds a little. A modifier
      // ("how long") counts for a fraction of that when a real subject is asked as well.
      score += (c.weak && hasSubject ? (weakInHead ? WEAK_HEAD_SHARE : WEAK_SHARE) : 1) * (parts[0] + 0.25 * parts.slice(1).reduce((n, v) => n + v, 0));
      if (!said && c.rare) rareMissed = true;
      if (said) {
        // A long Chinese phrase counts only for the share of its pairs the passage contains.
        const pairs = c.alts.length - 1;
        const frac = c.anyAlt && pairs > 0 && !wholeMatched ? Math.min(1, bigramMatches / pairs) : 1;
        matchedIdf += c.idf * frac;
      }
    }
    if (score <= 0) continue;
    let coverage = totalIdf > 0 ? matchedIdf / totalIdf : 0;
    score *= 0.4 + 0.6 * coverage;
    if (weakMissed) score *= WEAK_MISSED_FACTOR;
    if (subject && qTokens.size >= 1) {
      const tt = (x.titleTokens ??= new Set(tokens(titleHead(x.p.title))));
      const inter = [...qTokens].filter((t) => [...tt].some((w) => sameWord(w, t))).length;
      if (tt.size > 0 && inter / qTokens.size >= 0.99 && tt.size <= qTokens.size + 1 && (x.p.kind === 'guide' ? defines : !defines)) {
        // Several titles can contain every word asked ("What is a top labelling machine?" and
        // "What is a labelling machine?" both contain "labelling machine"); the title with
        // nothing extra is the one asked for.
        score += TITLE_MATCH_BONUS + (tt.size === qTokens.size ? EXACT_TITLE_BONUS : 0);
      }
    }
    const k = x.p.kind;
    if (defines && k === 'guide') score *= 1.6;
    score *= k === 'faq' ? pr.faq : k === 'machine' ? pr.machine : k === 'company' ? pr.company : k === 'news' ? pr.news : 1;
    // "Do you make bottle filling machines?": a passage about bottles and machines that
    // never says "filling" is not an answer, however well the other words match.
    if (offers && rareMissed) {
      coverage = Math.min(coverage, UNSTATED_COVERAGE);
      score *= UNSTATED_SCORE_FACTOR;
    }
    if (offers && (k === 'guide' || k === 'news')) {
      coverage = Math.min(coverage, UNSTATED_COVERAGE);
      score *= UNSTATED_SCORE_FACTOR;
    }
    if (unstated.length > 0) {
      const said = `${x.p.heading ?? ''}\n${x.p.text}`;
      if (unstated.some((t) => !t.states(said, asked))) {
        coverage = Math.min(coverage, UNSTATED_COVERAGE);
        score *= UNSTATED_SCORE_FACTOR;
      }
    }
    hits.push({ passage: x.p, score, coverage });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** The start of a passage, cut at a word boundary. */
function snippet(text: string, max = 180): string {
  // A machine's "Tags:" line is for the search, not for the reader.
  const flat = text.replace(/^Tags:.*$/gm, '').replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max);
  const end = cut.lastIndexOf(' ');
  return `${cut.slice(0, end > 60 ? end : max).trim()}…`;
}

/**
 * The pages to show a visitor under an answer: the best passage of each page
 * (each FAQ entry and each contact fact is its own card, since they answer
 * different questions), at most two of one kind (three near-identical machine
 * pages is not three answers), and nothing far behind the best result.
 */
export function cardsFromHits(hits: PassageHit[], limit = 3): SiteHit[] {
  const top = hits[0]?.score ?? 0;
  const seen = new Set<string>();
  const perKind = new Map<string, number>();
  const cards: SiteHit[] = [];
  for (const h of hits) {
    if (h.score < top * 0.45) break;
    const p = h.passage;
    const key = p.kind === 'faq' || p.kind === 'company' ? p.id : p.docId;
    if (seen.has(key)) continue;
    const n = perKind.get(p.kind) ?? 0;
    if (n >= 2) continue;
    seen.add(key);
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
 * The FAQ entry (or company fact) that answers the question outright, when there
 * is one: the best passage is one of those, the search is confident in it, and it
 * accounts for most of what was asked. Anything the site does not actually say (a
 * price, a speed, a certificate) leaves some of the question unmatched and falls
 * below the bar.
 */
export const DIRECT_ANSWER_COVERAGE = 0.7;
export function directAnswer(hits: PassageHit[]): PassageHit | null {
  const top = hits[0];
  if (!top || (top.passage.kind !== 'faq' && top.passage.kind !== 'company')) return null;
  return hitConfidence(top) === 'high' && top.coverage >= DIRECT_ANSWER_COVERAGE ? top : null;
}
