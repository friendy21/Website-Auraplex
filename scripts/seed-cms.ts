/**
 * Copies the website's built-in content into the content admin
 * (friendy21/auraplex-cms): machines, news, guides, business details and
 * every photo they use. Safe to re-run — documents are matched by page
 * address (slug) and updated, photos by file name, so nothing is duplicated.
 *
 *   CMS_URL=https://admin.auraplex.info CMS_API_KEY=<key> npm run seed:cms
 *   ... npm run seed:cms -- --dry-run      # only report what would be sent
 *
 * The API key comes from the admin: your account page → "Enable API key".
 *
 * After this, the admin is the source of truth; edits made here in
 * lib/catalog.ts, lib/news.ts or lib/guides.ts only change the fallback.
 */
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';

import { MACHINES, type Machine } from '../lib/catalog';
import { localizeMachine } from '../lib/catalog-i18n';
import { NEWS, type NewsPost } from '../lib/news';
import { localizeNewsPost } from '../lib/news-i18n';
import { GUIDES, type GuideBlock, type GuideLocale } from '../lib/guides';
import { BUILT_IN_BUSINESS } from '../lib/content/business';
import { VIDEO_META } from '../lib/video-meta';
import { youtubeId } from '../lib/youtube';

const DRY = process.argv.includes('--dry-run');
const BASE = process.env.CMS_URL?.replace(/\/$/, '');
const KEY = process.env.CMS_API_KEY;
const PUBLIC_DIR = join(process.cwd(), 'public');

if (!BASE || (!KEY && !DRY)) {
  console.error('Set CMS_URL and CMS_API_KEY (see the header of scripts/seed-cms.ts).');
  process.exit(1);
}

type Loc = 'en' | 'ms' | 'zh';
type Id = number | string;

// ── HTTP ────────────────────────────────────────────────────────────────────

async function api<T>(method: string, path: string, body?: unknown, locale: Loc = 'en'): Promise<T> {
  const sep = path.includes('?') ? '&' : '?';
  const res = await fetch(`${BASE}/api/${path}${sep}locale=${locale}&depth=0`, {
    method,
    headers: {
      authorization: `users API-Key ${KEY}`,
      ...(body instanceof FormData ? {} : { 'content-type': 'application/json' }),
    },
    body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(60000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} (${locale}) → ${res.status}: ${text.slice(0, 500)}`);
  return (text ? JSON.parse(text) : {}) as T;
}

async function findBySlug(collection: string, slug: string): Promise<Id | null> {
  const q = new URLSearchParams({ 'where[slug][equals]': slug, draft: 'true', limit: '1' });
  const res = await api<{ docs: { id: Id }[] }>('GET', `${collection}?${q}`);
  return res.docs[0]?.id ?? null;
}

/** Create or update by slug, English first, then each translation. */
async function upsert(
  collection: string,
  slug: string,
  en: Record<string, unknown>,
  translations: Partial<Record<'ms' | 'zh', Record<string, unknown>>>,
): Promise<Id> {
  const body = { ...en, slug, _status: 'published' };
  if (DRY) {
    console.log(`  [dry] ${collection}/${slug}: ${Object.keys(body).join(', ')}`);
    return slug;
  }
  const existing = await findBySlug(collection, slug);
  const doc = existing
    ? await api<{ doc: { id: Id } }>('PATCH', `${collection}/${existing}`, body)
    : await api<{ doc: { id: Id } }>('POST', collection, body);
  const id = doc.doc.id;
  for (const loc of ['ms', 'zh'] as const) {
    const t = translations[loc];
    if (t && Object.keys(t).length > 0) {
      await api('PATCH', `${collection}/${id}`, { ...t, _status: 'published' }, loc);
    }
  }
  console.log(`  ${existing ? 'updated' : 'created'} ${collection}/${slug}`);
  return id;
}

// ── Photos ──────────────────────────────────────────────────────────────────

const MIME: Record<string, string> = {
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
};
const mediaIds = new Map<string, Id>();

/** Upload /public<path> once; returns the media id (reused across documents). */
async function media(path: string | null | undefined, alt: string): Promise<Id | null> {
  if (!path) return null;
  if (mediaIds.has(path)) return mediaIds.get(path)!;
  const file = join(PUBLIC_DIR, path);
  if (!existsSync(file)) {
    console.warn(`  ! missing image ${path} — skipped`);
    return null;
  }
  const filename = path.split('/').pop()!;
  if (DRY) {
    mediaIds.set(path, filename);
    return filename;
  }
  const q = new URLSearchParams({ 'where[filename][equals]': filename, limit: '1' });
  const found = await api<{ docs: { id: Id }[] }>('GET', `media?${q}`);
  let id = found.docs[0]?.id;
  if (!id) {
    const form = new FormData();
    const type = MIME[extname(filename).toLowerCase()] ?? 'application/octet-stream';
    form.append('file', new Blob([readFileSync(file)], { type }), filename);
    form.append('_payload', JSON.stringify({ alt }));
    id = (await api<{ doc: { id: Id } }>('POST', 'media', form)).doc.id;
    console.log(`  uploaded ${filename}`);
  }
  mediaIds.set(path, id);
  return id;
}

async function mediaList(paths: string[] | undefined, alt: (i: number) => string): Promise<Id[]> {
  const ids: Id[] = [];
  for (const [i, p] of (paths ?? []).entries()) {
    const id = await media(p, alt(i));
    if (id !== null) ids.push(id);
  }
  return ids;
}

// ── Rich text (Lexical JSON) ───────────────────────────────────────────────

type LexNode = Record<string, unknown>;
const block = { format: '', indent: 0, version: 1, direction: 'ltr' as const };

function textNode(text: string, bold = false): LexNode {
  return { type: 'text', text, format: bold ? 1 : 0, detail: 0, mode: 'normal', style: '', version: 1 };
}

/** `**bold**` and `[label](/path)` — the inline markup used in lib/guides.ts. */
function inline(text: string): LexNode[] {
  const out: LexNode[] = [];
  for (const part of text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g)) {
    if (!part) continue;
    const bold = part.match(/^\*\*([^*]+)\*\*$/);
    const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (bold) out.push(textNode(bold[1], true));
    else if (link) {
      out.push({
        ...block,
        version: 3,
        type: 'link',
        id: randomBytes(12).toString('hex'),
        fields: { linkType: 'custom', url: link[2], newTab: false },
        children: [textNode(link[1])],
      });
    } else out.push(textNode(part));
  }
  return out;
}

const paragraph = (text: string): LexNode => ({
  ...block,
  type: 'paragraph',
  textFormat: 0,
  textStyle: '',
  children: inline(text),
});

function fromBlocks(blocks: GuideBlock[]): LexNode {
  const children = blocks.map((b): LexNode => {
    if (b.type === 'p') return paragraph(b.text);
    if (b.type === 'h2') return { ...block, type: 'heading', tag: 'h2', children: inline(b.text) };
    return {
      ...block,
      type: 'list',
      listType: b.type === 'ol' ? 'number' : 'bullet',
      tag: b.type,
      start: 1,
      children: b.items.map((item, i) => ({
        ...block,
        type: 'listitem',
        value: i + 1,
        children: inline(item),
      })),
    };
  });
  return { root: { ...block, type: 'root', children } };
}

const fromParagraphs = (paras: string[]): LexNode => ({
  root: { ...block, type: 'root', children: paras.map(paragraph) },
});

// ── Content ─────────────────────────────────────────────────────────────────

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

async function seedMachines(): Promise<Map<string, Id>> {
  console.log(`Machines (${MACHINES.length})`);
  const ids = new Map<string, Id>();
  for (const [i, m] of MACHINES.entries()) {
    const gallery = await mediaList(m.gallery, (n) => (n === 0 ? m.name : `${m.name} (${n + 1})`));
    const translations: Partial<Record<'ms' | 'zh', Record<string, unknown>>> = {};
    for (const loc of ['ms', 'zh'] as const) {
      const l: Machine = localizeMachine(m, loc);
      // Required fields must be present in every language the admin saves.
      const t: Record<string, unknown> = { name: l.name, summary: l.summary };
      if (l.specs.length && !same(l.specs, m.specs)) t.specs = l.specs;
      if (m.seo?.title?.[loc]) t.metaTitle = m.seo.title[loc];
      translations[loc] = t;
    }
    const id = await upsert(
      'machines',
      m.slug,
      {
        name: m.name,
        category: m.category,
        featured: m.featured,
        sortOrder: (i + 1) * 10,
        summary: m.summary,
        cover: gallery[0] ?? null,
        gallery: gallery.slice(1),
        specs: m.specs,
        speed: m.speed,
        monthlyPrice: m.monthlyPrice,
        metaTitle: m.seo?.title?.en ?? null,
        videos: m.videos.map((url) => {
          const v = VIDEO_META[youtubeId(url) ?? ''];
          return v
            ? { url, title: v.title, description: v.description, uploadDate: v.uploadDate, duration: v.duration }
            : { url };
        }),
      },
      translations,
    );
    ids.set(m.slug, id);
  }
  return ids;
}

async function seedNews() {
  console.log(`News (${NEWS.length})`);
  for (const p of NEWS) {
    const alt = p.imageAlt ?? p.title;
    const cover = await media(p.image, alt);
    const gallery = await mediaList(p.gallery, (n) => `${alt} (${n + 2})`);
    const translations: Partial<Record<'ms' | 'zh', Record<string, unknown>>> = {};
    for (const loc of ['ms', 'zh'] as const) {
      const l: NewsPost = localizeNewsPost(p, loc);
      // Required fields must be present in every language the admin saves.
      const t: Record<string, unknown> = {
        title: l.title,
        summary: l.summary,
        body: fromParagraphs(l.body),
      };
      if (l.imageAlt && l.imageAlt !== p.imageAlt) t.imageAlt = l.imageAlt;
      if (l.ctaLabel && l.ctaLabel !== p.ctaLabel) t.ctaLabel = l.ctaLabel;
      translations[loc] = t;
    }
    await upsert(
      'news',
      p.slug,
      {
        title: p.title,
        date: new Date(`${p.date}T00:00:00.000Z`).toISOString(),
        category: p.category,
        summary: p.summary,
        cover,
        imageAlt: p.imageAlt ?? null,
        body: fromParagraphs(p.body),
        gallery,
        ctaHref: p.ctaHref ?? null,
        ctaLabel: p.ctaLabel ?? null,
      },
      translations,
    );
  }
}

async function seedGuides(machineIds: Map<string, Id>) {
  console.log(`Guides (${GUIDES.length})`);
  for (const [i, g] of GUIDES.entries()) {
    const en = g.text.en;
    const cover = await media(g.image, en.imageAlt);
    const gallery = await mediaList(g.gallery, (n) => `${en.imageAlt} (${n + 2})`);
    const text = (loc: GuideLocale) => {
      const t = g.text[loc];
      return {
        title: t.title,
        metaTitle: t.metaTitle,
        metaDescription: t.metaDescription,
        summary: t.summary,
        imageAlt: t.imageAlt,
        body: fromBlocks(t.body),
      };
    };
    await upsert(
      'guides',
      g.slug,
      {
        ...text('en'),
        date: new Date(`${g.date}T00:00:00.000Z`).toISOString(),
        sortOrder: (i + 1) * 10,
        legacyNid: g.legacyNid || null,
        cover,
        gallery,
        machines: g.machines.map((s) => machineIds.get(s)).filter((id) => id !== undefined),
      },
      { ms: text('ms'), zh: text('zh') },
    );
  }
}

async function seedSettings() {
  console.log('Business details');
  const b = BUILT_IN_BUSINESS;
  const body = {
    phone: b.phone,
    salesHotline: b.salesHotline ?? null,
    email: b.email,
    address: b.address,
    openingHours: b.openingHours,
    social: b.social,
  };
  if (DRY) return console.log('  [dry] globals/site-settings');
  await api('POST', 'globals/site-settings', body);
  console.log('  updated business details');
}

async function main() {
  const started = Date.now();
  const machineIds = await seedMachines();
  await seedNews();
  await seedGuides(machineIds);
  await seedSettings();
  console.log(
    `Done in ${Math.round((Date.now() - started) / 1000)}s — ${mediaIds.size} photos, ` +
      `${MACHINES.length} machines, ${NEWS.length} news posts, ${GUIDES.length} guides.`,
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
