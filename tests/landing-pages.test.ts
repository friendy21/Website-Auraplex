/**
 * The landing pages per type of labelling machine (lib/landing-pages.ts).
 * Run: npx tsx --test tests/landing-pages.test.ts
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { MACHINES } from '../lib/catalog';
import { localizeMachine } from '../lib/catalog-i18n';
import { GUIDES } from '../lib/guides';
import {
  getLandingPage,
  getLandingPages,
  LANDING_CARD_IMAGE,
  LANDING_PAGES,
  LANDING_TEXT,
  landingPath,
  type LandingLocale,
  type LandingPageText,
} from '../lib/landing-pages';
import { localizedMeta, productTitle } from '../lib/seo';

const LOCALES: LandingLocale[] = ['en', 'ms', 'zh'];
const machineSlugs = new Set(MACHINES.map((m) => m.slug));
const guideSlugs = new Set(GUIDES.map((g) => g.slug));
/** A language that still shows the English text until its translation is in. */
const isCopy = (l: LandingLocale) => l !== 'en' && LANDING_TEXT[l].pages === LANDING_TEXT.en.pages;

/** Every string in a value, with its path. */
function strings(value: unknown, path = ''): [string, string][] {
  if (typeof value === 'string') return [[path, value]];
  if (value === null || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, v]) => strings(v, `${path}.${key}`));
}

/** The <title> a product page really has: the override in the catalogue, or the one made from its name. */
const machineTitle = (m: (typeof MACHINES)[number], l: LandingLocale) =>
  m.seo?.title?.[l] ?? productTitle(localizeMachine(m, l).name, l);

/** What a title is about: no country, brand, bracketed extras or punctuation, so near-copies match. */
function titleTopic(title: string, l: LandingLocale): string {
  return title
    .toLowerCase()
    .replace(/\|\s*auraplex/g, '')
    .replace(/[(（][^)）]*[)）]/g, '')
    .replace(/malaysia|马来西亚/g, '')
    .replace(/&/g, { en: ' and ', ms: ' dan ', zh: '与' }[l])
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** The body text of a page, without titles and labels for other pages. */
function wordCount(page: LandingPageText): number {
  const { h1, intro, sections, faq } = page;
  const text = strings({ h1, intro, sections, faq })
    .filter(([path]) => !/\.(type|slug)$/.test(path))
    .map(([, s]) => s.replace(/\]\([^)]*\)/g, ']'))
    .join(' ');
  return text.split(/\s+/).length;
}

test('card photos belong to the machine they are shown for', () => {
  for (const [slug, photo] of Object.entries(LANDING_CARD_IMAGE)) {
    assert.ok(MACHINES.find((m) => m.slug === slug)?.gallery.includes(photo), slug);
  }
});

test('page slugs are unique, and every machine and guide exists', () => {
  const slugs = LANDING_PAGES.map((p) => p.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const page of LANDING_PAGES) {
    assert.match(page.slug, /^[a-z]+(-[a-z]+)*$/);
    assert.ok(page.machines.length >= 3, `${page.slug}: a type page needs several machines to compare`);
    assert.equal(new Set(page.machines).size, page.machines.length, page.slug);
    for (const m of page.machines) assert.ok(machineSlugs.has(m), `${page.slug}: no machine "${m}"`);
    for (const g of page.guides) assert.ok(guideSlugs.has(g), `${page.slug}: no guide "${g}"`);
  }
  assert.equal(getLandingPage('not-a-type', 'en'), undefined);
});

for (const locale of LOCALES) {
  const pages = getLandingPages(locale);

  test(`${locale}: titles, descriptions and headings are unique and not those of another page`, () => {
    for (const field of ['metaTitle', 'metaDescription', 'h1', 'name', 'whatsappMsg'] as const) {
      const values = pages.map((p) => p[field].trim().toLowerCase());
      assert.equal(new Set(values).size, values.length, `duplicate ${field}`);
    }
    const taken = [
      ...MACHINES.map((m) => machineTitle(m, locale)),
      ...['home', 'products', 'labelling', 'services', 'guides'].map((p) => localizedMeta(p, locale).title),
      ...GUIDES.map((g) => g.text[locale].metaTitle),
    ];
    const topics = new Map(taken.map((title) => [titleTopic(title, locale), title]));
    for (const p of pages) {
      const same = topics.get(titleTopic(p.metaTitle, locale));
      assert.equal(same, undefined, `${p.slug}: title says the same as "${same}"`);
    }
  });

  test(`${locale}: titles and descriptions fit in Google's results`, () => {
    const [title, description] = locale === 'zh' && !isCopy('zh') ? [30, 75] : [60, 155];
    for (const m of MACHINES) {
      const override = m.seo?.title?.[locale];
      assert.ok(!override || override.length <= title, `${m.slug}: title is ${override?.length} characters`);
    }
    for (const p of pages) {
      assert.ok(p.metaTitle.length <= title, `${p.slug}: title is ${p.metaTitle.length} characters`);
      assert.ok(p.metaDescription.length <= description, `${p.slug}: description is ${p.metaDescription.length}`);
    }
  });

  test(`${locale}: same structure as the English pages`, () => {
    const shape = (p: LandingPageText) => ({
      sections: p.sections.map((s) =>
        s.body.map((b) =>
          b.type === 'p' ? b.type : b.type === 'machines' ? b.items.map((i) => i.slug) : [b.type, b.items.length],
        ),
      ),
      faq: p.faq.length,
    });
    assert.deepEqual(Object.keys(LANDING_TEXT[locale].ui).sort(), Object.keys(LANDING_TEXT.en.ui).sort());
    for (const p of pages) {
      assert.deepEqual(shape(p), shape(LANDING_TEXT.en.pages[p.slug]), p.slug);
      assert.ok(p.sections.length >= 3 && p.sections.length <= 5, `${p.slug}: ${p.sections.length} sections`);
      assert.ok(p.faq.length >= 3 && p.faq.length <= 5, `${p.slug}: ${p.faq.length} questions`);
      // The comparison covers exactly the machines shown as cards.
      const compared = p.sections.flatMap((s) =>
        s.body.flatMap((b) => (b.type === 'machines' ? b.items.map((i) => i.slug) : [])),
      );
      assert.deepEqual([...compared].sort(), [...p.machines].sort(), p.slug);
    }
  });

  test(`${locale}: no empty text, and every link goes to a page that exists`, () => {
    const known = new Set([
      '/services',
      '/contact',
      '/machine-finder',
      '/products',
      '/products/labelling-machines',
      ...LANDING_PAGES.map((p) => landingPath(p.slug)),
      ...[...machineSlugs].map((s) => `/products/${s}`),
      ...[...guideSlugs].map((s) => `/guides/${s}`),
    ]);
    for (const [path, text] of strings(LANDING_TEXT[locale])) {
      assert.ok(text.trim().length > 0, `${path} is empty`);
      const links = [...text.matchAll(/\]\(([^)]*)\)/g)].map((m) => m[1]);
      for (const href of links) assert.ok(known.has(href), `${path}: no page at ${href}`);
      // Only section paragraphs and lists are parsed for links and bold.
      const formatted = /\.sections\.\d+\.body\.\d+\.(text$|items\.\d+$)/.test(path);
      if (!formatted) assert.doesNotMatch(text, /\*\*|\]\(/, `${path}: shown as plain text`);
    }
  });

  test(`${locale}: no claims the site cannot prove`, () => {
    const forbidden: RegExp[] = [
      /\bCE\b|SIRIM|\bISO\b|\bGMP\b|\bHACCP\b/,
      /\d+\s*(mm|cm|m\b|%|kg|pcs|bpm|units?|hours?|days?|weeks?|months?|years?|jam|hari|minggu|bulan|tahun|毫米|厘米|小时|天|周|个月|年|瓶|件)/i,
      /\bRM\s*\d/,
      /warranty|waranti|jaminan|保修|质保/i,
      /14 (states|negeri)|14\s*个?州/i,
      /export|eksport|出口|Kazakhstan|Australia/i,
      /photographed|difoto|实拍/i,
      /world-class|industry-leading|cutting-edge|state-of-the-art/i,
    ];
    for (const [path, text] of strings(LANDING_TEXT[locale])) {
      if (/\.slug$/.test(path)) continue;
      for (const claim of forbidden) assert.doesNotMatch(text, claim, path);
    }
  });
}

test('English pages have enough to read', () => {
  for (const p of getLandingPages('en')) {
    const words = wordCount(p);
    assert.ok(words >= 500 && words <= 950, `${p.slug}: ${words} words`);
  }
});

const copies = LOCALES.filter(isCopy);
test('Malay and Chinese have their own text', { todo: copies.length > 0 && 'waiting for the translations' }, () => {
  assert.deepEqual(copies, []);
});
