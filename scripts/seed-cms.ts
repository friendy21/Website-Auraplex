/**
 * Copies the website's built-in content into the content admin
 * (friendy21/auraplex-cms): machines, news, guides, business details and
 * every photo they use. Documents are matched by page address (slug) and
 * photos by file name, so nothing is ever duplicated.
 *
 * By default it only ADDS what the admin doesn't have yet: a machine, post or
 * guide that already exists there is left exactly as the editors left it, and
 * so are the business details once they are filled in. That makes it safe to
 * run again after the team has started editing in the admin.
 *
 *   CMS_URL=https://admin.auraplex.info CMS_API_KEY=<key> npm run seed:cms
 *   ... npm run seed:cms -- --dry-run      # only report what would be sent
 *   ... npm run seed:cms -- --overwrite    # also replace existing documents
 *                                          # with this code's copy (undoes
 *                                          # edits made in the admin)
 *   ... npm run seed:cms -- --no-go-live   # fill the admin but leave the
 *                                          # website on its built-in content
 *
 * The API key comes from the admin: your account page → "Enable API key".
 *
 * Go-live: the website keeps showing its built-in machines, news and guides
 * until "Show admin content on the website" is ticked in the admin's Business
 * details. As its very last step, and only when everything before it worked,
 * this script ticks it, so the site switches to the admin's content in one go
 * rather than one document at a time while the seed runs. A failed run stops
 * before that step and the site stays as it was.
 *
 * After that, the admin is the source of truth; edits made here in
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
import { labellingTypeOf } from '../lib/labelling-groups';
import { VIDEO_META } from '../lib/video-meta';
import { youtubeId } from '../lib/youtube';

const DRY = process.argv.includes('--dry-run');
const OVERWRITE = process.argv.includes('--overwrite');
const GO_LIVE = !process.argv.includes('--no-go-live');
const BASE = process.env.CMS_URL?.replace(/\/$/, '');
const KEY = process.env.CMS_API_KEY;
const PUBLIC_DIR = join(process.cwd(), 'public');

if (!BASE || (!KEY && !DRY)) {
  console.error('Set CMS_URL and CMS_API_KEY (see the header of scripts/seed-cms.ts).');
  process.exit(1);
}

type Loc = 'en' | 'ms' | 'zh';
type Id = number | string;
/** A photo's alt text: English, plus Malay/Chinese where they differ. */
type Alt = { en: string } & Partial<Record<'ms' | 'zh', string>>;

// ── HTTP ────────────────────────────────────────────────────────────────────

/** locale 'all': localized fields are sent and returned as { en, ms, zh } objects. */
async function api<T>(method: string, path: string, body?: unknown, locale: Loc | 'all' = 'en'): Promise<T> {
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
  if (existing !== null && !OVERWRITE) {
    console.log(`  kept ${collection}/${slug} (already in the admin)`);
    return existing;
  }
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
/** Photos the admin has a record for but doesn't serve. */
const missingFiles: string[] = [];

/** Upload /public<path> once; returns the media id (reused across documents). */
async function media(path: string | null | undefined, alt: Alt): Promise<Id | null> {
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
  const bytes = readFileSync(file);
  const form = () => {
    const f = new FormData();
    const type = MIME[extname(filename).toLowerCase()] ?? 'application/octet-stream';
    f.append('file', new Blob([bytes], { type }), filename);
    // The alt text is translated per language in the admin, like the documents.
    // All languages go in this one create (locale=all) instead of a PATCH per
    // language: every photo update makes the admin refresh the whole website
    // cache, which would happen hundreds of times during a seed.
    const altAll: Partial<Record<Loc, string>> = { en: alt.en };
    for (const loc of ['ms', 'zh'] as const) {
      const text = alt[loc];
      if (text && text !== alt.en) altAll[loc] = text;
    }
    f.append('_payload', JSON.stringify({ alt: altAll }));
    return f;
  };
  const q = new URLSearchParams({ 'where[filename][equals]': filename, limit: '1' });
  const found = await api<{ docs: { id: Id }[] }>('GET', `media?${q}`);
  const existing = found.docs[0];
  let id = existing?.id;
  if (!existing || id === undefined) {
    id = (await api<{ doc: { id: Id } }>('POST', 'media', form(), 'all')).doc.id;
    console.log(`  uploaded ${filename}`);
  } else if (!(await fileServed(filename))) {
    // The record is there but the admin doesn't serve its file (a lost or
    // half-restored photo volume). Reported, not "fixed": re-uploading next to
    // leftover files makes the admin rename the upload by bumping a trailing
    // number (mimf-2022.jpg becomes mimf-2023.jpg), crossing the photos.
    missingFiles.push(filename);
  }
  mediaIds.set(path, id);
  return id;
}

/** Does the admin actually serve this photo? Its database record alone doesn't prove the file is on disk. */
async function fileServed(filename: string): Promise<boolean> {
  try {
    // GET, not HEAD: the admin's file route answers HEAD with 404 even for a file it has.
    const res = await fetch(`${BASE}/api/media/file/${encodeURIComponent(filename)}`, {
      signal: AbortSignal.timeout(30000),
    });
    await res.body?.cancel();
    return res.ok;
  } catch {
    return false;
  }
}

async function mediaList(paths: string[] | undefined, alt: (i: number) => Alt): Promise<Id[]> {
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
    const local: Record<'ms' | 'zh', Machine> = { ms: localizeMachine(m, 'ms'), zh: localizeMachine(m, 'zh') };
    const nth = (name: string, n: number) => (n === 0 ? name : `${name} (${n + 1})`);
    const gallery = await mediaList(m.gallery, (n) => ({
      en: nth(m.name, n),
      ms: nth(local.ms.name, n),
      zh: nth(local.zh.name, n),
    }));
    const translations: Partial<Record<'ms' | 'zh', Record<string, unknown>>> = {};
    for (const loc of ['ms', 'zh'] as const) {
      const l = local[loc];
      // Required fields must be present in every language the admin saves.
      const t: Record<string, unknown> = { name: l.name, summary: l.summary };
      if (l.specs.length && !same(l.specs, m.specs)) t.specs = l.specs;
      if (m.seo?.title?.[loc]) t.metaTitle = m.seo.title[loc];
      if (m.seo?.description?.[loc]) t.metaDescription = m.seo.description[loc];
      translations[loc] = t;
    }
    const id = await upsert(
      'machines',
      m.slug,
      {
        name: m.name,
        category: m.category,
        // The hub's group, so the admin shows it and a copied machine keeps it.
        labellingType: m.category === 'labelling' ? labellingTypeOf(m) : null,
        featured: m.featured,
        sortOrder: (i + 1) * 10,
        summary: m.summary,
        cover: gallery[0] ?? null,
        gallery: gallery.slice(1),
        specs: m.specs,
        speed: m.speed,
        monthlyPrice: m.monthlyPrice,
        metaTitle: m.seo?.title?.en ?? null,
        metaDescription: m.seo?.description?.en ?? null,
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
    const local: Record<'ms' | 'zh', NewsPost> = { ms: localizeNewsPost(p, 'ms'), zh: localizeNewsPost(p, 'zh') };
    const alt: Alt = {
      en: p.imageAlt ?? p.title,
      ms: local.ms.imageAlt ?? local.ms.title,
      zh: local.zh.imageAlt ?? local.zh.title,
    };
    const cover = await media(p.image, alt);
    const gallery = await mediaList(p.gallery, (n) => ({
      en: `${alt.en} (${n + 2})`,
      ms: `${alt.ms} (${n + 2})`,
      zh: `${alt.zh} (${n + 2})`,
    }));
    const translations: Partial<Record<'ms' | 'zh', Record<string, unknown>>> = {};
    for (const loc of ['ms', 'zh'] as const) {
      const l = local[loc];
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
    const alt: Alt = { en: g.text.en.imageAlt, ms: g.text.ms.imageAlt, zh: g.text.zh.imageAlt };
    const cover = await media(g.image, alt);
    const gallery = await mediaList(g.gallery, (n) => ({
      en: `${alt.en} (${n + 2})`,
      ms: `${alt.ms} (${n + 2})`,
      zh: `${alt.zh} (${n + 2})`,
    }));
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
  const current = await api<{ phone?: string | null }>('GET', 'globals/site-settings');
  if (current.phone && !OVERWRITE) return console.log('  kept business details (already filled in)');
  await api('POST', 'globals/site-settings', body);
  console.log('  updated business details');
}

/**
 * Documents in the admin that the website code no longer has. Never deleted
 * here (an editor may have added them on purpose); listed so a removed
 * machine or post isn't left live by accident.
 */
async function reportExtras() {
  if (DRY) return;
  const wanted: Record<string, Set<string>> = {
    machines: new Set(MACHINES.map((m) => m.slug)),
    news: new Set(NEWS.map((p) => p.slug)),
    guides: new Set(GUIDES.map((g) => g.slug)),
  };
  for (const [collection, slugs] of Object.entries(wanted)) {
    const res = await api<{ docs: { slug: string; _status?: string }[] }>('GET', `${collection}?limit=500&draft=true`);
    const extra = res.docs.filter((d) => !slugs.has(d.slug));
    for (const d of extra) console.warn(`  ! ${collection}/${d.slug} is in the admin (${d._status ?? 'unknown'}) but not in the website code`);
  }
}

/**
 * Built-in machines, posts and guides with no published copy in the admin.
 * Without --overwrite the seed keeps whatever it finds by slug, including a
 * draft an editor started and never published; once live, the website shows
 * only published documents, so that page would vanish (404, gone from lists,
 * sitemap and search).
 */
async function unpublishedBuiltIns(): Promise<string[]> {
  const wanted: Record<string, string[]> = {
    machines: MACHINES.map((m) => m.slug),
    news: NEWS.map((p) => p.slug),
    guides: GUIDES.map((g) => g.slug),
  };
  const missing: string[] = [];
  for (const [collection, slugs] of Object.entries(wanted)) {
    // No draft=true: this reads the live rows, as the website does.
    const q = new URLSearchParams({ 'where[_status][equals]': 'published', limit: '500' });
    const res = await api<{ docs: { slug: string }[] }>('GET', `${collection}?${q}`);
    const live = new Set(res.docs.map((d) => d.slug));
    for (const s of slugs) if (!live.has(s)) missing.push(`${collection}/${s}`);
  }
  return missing;
}

/**
 * The very last step: tick "Show admin content on the website", so the site
 * moves from its built-in content to the admin's in one go. Only reached when
 * every step above worked (a failed request ends the run first).
 */
async function goLive(): Promise<string> {
  console.log('Go-live switch');
  if (!GO_LIVE) {
    console.log('  left as it is (--no-go-live). Tick "Show admin content on the website" in Business details when ready.');
    return 'go-live skipped';
  }
  if (DRY) {
    console.log('  [dry] would tick "Show admin content on the website" unless it already is');
    return 'go-live not checked (dry run)';
  }
  const current = await api<{ contentLive?: boolean | null }>('GET', 'globals/site-settings');
  if (current.contentLive === true) {
    console.log('  already on: the website shows the admin content');
    return 'admin content already live';
  }
  if (missingFiles.length) {
    console.warn('  ! left off: some photos have no file in the admin (see above). Fix that and run this again.');
    return 'go-live held back';
  }
  const unpublished = await unpublishedBuiltIns();
  if (unpublished.length) {
    console.warn(
      `  ! left off: ${unpublished.length} page(s) have no published copy in the admin (an editor's unpublished draft was kept): ${unpublished.join(', ')}.\n` +
        '    They would disappear from the website. Publish them in the admin (or run with --overwrite), then run this again.',
    );
    return 'go-live held back';
  }
  const res = await api<{ result?: { contentLive?: boolean | null } }>('POST', 'globals/site-settings', {
    contentLive: true,
  });
  // An admin without the field silently drops it; say so rather than claim success.
  if (res.result?.contentLive !== true) {
    throw new Error(
      'The admin did not save "Show admin content on the website" (contentLive). Deploy the admin version ' +
        'that has this field, then run this again.',
    );
  }
  console.log('  turned on: the website now shows the admin content');
  return 'admin content now live';
}

async function main() {
  const started = Date.now();
  const machineIds = await seedMachines();
  await seedNews();
  await seedGuides(machineIds);
  await seedSettings();
  await reportExtras();
  if (missingFiles.length) {
    console.warn(
      `  ! ${missingFiles.length} photo(s) have a record in the admin but no file on its disk: ${missingFiles.join(', ')}.\n` +
        '    Restore the media volume from a backup (see the admin README), then run this again.',
    );
  }
  const live = await goLive();
  console.log(
    `Done in ${Math.round((Date.now() - started) / 1000)}s — ${mediaIds.size} photos, ` +
      `${MACHINES.length} machines, ${NEWS.length} news posts, ${GUIDES.length} guides, ${live}.`,
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
