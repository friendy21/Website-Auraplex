/**
 * Live search over the pages the content admin drives: machines, news posts
 * and guides. The header search (components/search/search-dialog.tsx) asks
 * /api/search for these and keeps Pagefind for everything else, because the
 * Pagefind index is built once from the built-in content at `next build` and
 * never sees what editors publish, rename or remove.
 *
 * The list is built from the same cached loaders the pages use (lib/content/*),
 * so it follows the admin and is refreshed by the same revalidate tags.
 * Scoring is deliberately simple: each query word found in the title counts 3,
 * in the summary or body 1. Chinese has no spaces, so Chinese text is matched
 * by two-character pairs (bigrams); English and Malay by words, where a query
 * word also matches the start of a longer word ("label" finds "labelling"),
 * which suits search-as-you-type.
 */
import { cacheTag } from 'next/cache';
import { localizeMachine } from '@/lib/catalog-i18n';
import { localizeNewsPost } from '@/lib/news-i18n';
import { localizeGuide } from '@/lib/guides';
import { getMachines } from '@/lib/content/machines';
import { getNewsByDate } from '@/lib/content/news';
import { getGuides } from '@/lib/content/guides';
import { LOCALES, type Locale } from '@/lib/content/cms';
import { richTextToPlain } from '@/lib/content/rich-text';
import { guideBlocksToText } from '@/lib/knowledge-build';
import { t2s } from '@/lib/search-synonyms';

export type SearchHitType = 'machine' | 'news' | 'guide';

export type SearchHit = {
  title: string;
  /** Locale-prefixed path, e.g. /ms/products/<slug>. */
  url: string;
  /** Plain text (not HTML). */
  excerpt: string;
  type: SearchHitType;
};

type IndexedDoc = {
  type: SearchHitType;
  url: string;
  title: string;
  summary: string;
  /** Body text for scoring and for a snippet when the summary has no match. */
  body: string;
  /** Normalized once when the index is built, so a query only compares tokens. */
  titleField: Field;
  restField: Field;
};

export const SEARCH_MAX_QUERY = 100;
const MAX_RESULTS = 8;
const MAX_TOKENS = 12;
// Keeps each cached entry small; the opening of a page is what people search for.
const MAX_BODY = 4000;
const EXCERPT = 160;

export function searchLocale(raw: string | null | undefined): Locale {
  return (LOCALES as string[]).includes(raw ?? '') ? (raw as Locale) : 'en';
}

const stripMarkup = (s: string) => s.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1');

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n) : s);

/** The searchable list for one language, cached until the content changes. */
async function getSearchIndex(locale: Locale): Promise<IndexedDoc[]> {
  'use cache';
  cacheTag('cms', 'machines', 'news', 'guides');
  // No explicit cacheLife on purpose (same reason as getKnowledge in
  // lib/knowledge.ts): an explicit outer lifetime would override the loaders'
  // own, so when one falls back to built-in content for a few minutes because
  // the admin is down, search would keep that fallback, and its stale links,
  // for an hour. Without it the default profile applies, shortened by any
  // shorter loader lifetime; publishing still refreshes it through the tags.
  const [machines, news, guides] = await Promise.all([getMachines(), getNewsByDate(), getGuides()]);

  const docs: Omit<IndexedDoc, 'titleField' | 'restField'>[] = [];
  for (const raw of machines) {
    const m = localizeMachine(raw, locale);
    docs.push({
      type: 'machine',
      url: `/${locale}/products/${m.slug}`,
      title: m.name,
      summary: m.summary,
      body: clip(m.specs.map((s) => `${s.label} ${s.value}${s.unit ? ` ${s.unit}` : ''}`).join('\n'), MAX_BODY),
    });
  }
  for (const raw of news) {
    const p = localizeNewsPost(raw, locale);
    docs.push({
      type: 'news',
      url: `/${locale}/news/${p.slug}`,
      title: p.title,
      summary: p.summary,
      body: clip(p.rich ? richTextToPlain(p.rich) : p.body.map(stripMarkup).join('\n'), MAX_BODY),
    });
  }
  for (const raw of guides) {
    const g = localizeGuide(raw, locale);
    docs.push({
      type: 'guide',
      url: `/${locale}/guides/${g.slug}`,
      title: g.title,
      summary: g.summary,
      body: clip(g.rich ? richTextToPlain(g.rich) : guideBlocksToText(g.body), MAX_BODY),
    });
  }
  return docs.map((d) => ({ ...d, titleField: field(d.title), restField: field(`${d.summary}\n${d.body}`) }));
}

/** Lower case, Traditional Chinese folded to Simplified, so both spellings match. */
function normalize(s: string): string {
  return t2s(s.normalize('NFKC').toLowerCase());
}

const HAN = /\p{Script=Han}/u;

type Tokens = { words: string[]; han: string[] };

/** Query words (English/Malay) and Chinese bigrams (a lone character stays as is). */
function tokenize(query: string): Tokens {
  const words = new Set<string>();
  const han = new Set<string>();
  for (const run of normalize(query).match(/[\p{L}\p{N}]+/gu) ?? []) {
    // Split each run into Chinese and non-Chinese stretches ("PET瓶" -> "pet", "瓶").
    for (const part of run.match(/\p{Script=Han}+|[^\p{Script=Han}]+/gu) ?? []) {
      if (HAN.test(part)) {
        const chars = [...part];
        if (chars.length === 1) han.add(part);
        for (let i = 0; i + 1 < chars.length; i++) han.add(chars[i] + chars[i + 1]);
      } else if (part.length >= 2 || /\d/.test(part)) {
        words.add(part);
      }
    }
  }
  return { words: [...words].slice(0, MAX_TOKENS), han: [...han].slice(0, MAX_TOKENS) };
}

type Field = { text: string; words: string[] };

function field(s: string): Field {
  const text = normalize(s);
  return { text, words: text.match(/[\p{L}\p{N}]+/gu) ?? [] };
}

function wordIn(f: Field, w: string): boolean {
  return f.words.some((x) => x.startsWith(w));
}

/** A short plain-text excerpt: the summary, or the body around the first match. */
function excerptFor(doc: IndexedDoc, tokens: string[]): string {
  const summary = normalize(doc.summary);
  const lead = doc.summary || doc.body;
  // A machine's body is its spec list, which reads badly as an excerpt.
  if (doc.type === 'machine' || !doc.body || tokens.some((t) => summary.includes(t))) return shorten(lead, 0);
  const body = normalize(doc.body);
  // Index positions only carry over when normalizing kept the length.
  if (body.length !== doc.body.length) return shorten(lead, 0);
  const at = tokens.map((t) => body.indexOf(t)).filter((i) => i >= 0);
  if (!at.length) return shorten(lead, 0);
  return shorten(doc.body, Math.max(0, Math.min(...at) - 40));
}

function shorten(s: string, from: number): string {
  let text = s.slice(from).replace(/\s+/g, ' ').trim();
  if (from > 0) text = `…${text.replace(/^\S*\s/, '')}`;
  return text.length > EXCERPT ? `${text.slice(0, EXCERPT).replace(/\s+\S*$/, '')}…` : text;
}

/**
 * Up to 8 machines, news posts and guides matching `query`, best first.
 * Every English/Malay word must match somewhere; for Chinese at least half
 * the bigrams must, since a phrase is rarely written exactly as typed.
 */
export async function searchContent(query: string, locale: Locale): Promise<SearchHit[]> {
  const { words, han } = tokenize(query.slice(0, SEARCH_MAX_QUERY));
  if (!words.length && !han.length) return [];
  const needHan = Math.ceil(han.length / 2);

  const scored: { doc: IndexedDoc; score: number; matched: number }[] = [];
  for (const doc of await getSearchIndex(locale)) {
    const title = doc.titleField;
    const rest = doc.restField;
    let score = 0;
    let wordsMatched = 0;
    let hanMatched = 0;
    for (const w of words) {
      const t = wordIn(title, w);
      const r = wordIn(rest, w);
      if (t || r) wordsMatched++;
      score += (t ? 3 : 0) + (r ? 1 : 0);
    }
    for (const h of han) {
      const t = title.text.includes(h);
      const r = rest.text.includes(h);
      if (t || r) hanMatched++;
      score += (t ? 3 : 0) + (r ? 1 : 0);
    }
    if (wordsMatched < words.length || hanMatched < needHan || score === 0) continue;
    scored.push({ doc, score, matched: wordsMatched + hanMatched });
  }

  scored.sort((a, b) => b.matched - a.matched || b.score - a.score);
  const tokens = [...words, ...han];
  return scored.slice(0, MAX_RESULTS).map(({ doc }) => ({
    title: doc.title,
    url: doc.url,
    excerpt: excerptFor(doc, tokens),
    type: doc.type,
  }));
}
