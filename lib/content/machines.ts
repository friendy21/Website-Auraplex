/**
 * Machines, from the content admin when it's configured, else the built-in
 * catalogue (lib/catalog.ts). Same names and return types as the built-in
 * helpers, but async — import from here in pages, not from lib/catalog.
 *
 * Go-live: the admin's machines replace the built-in catalogue only once
 * "Show admin content on the website" is ticked (isContentLive). From then on
 * the admin's published list is the catalogue, even if it is empty.
 *
 * Caching: one cached entry holds the whole catalogue (≈30 small records),
 * tagged 'cms' + 'settings' + 'machines'. Publishing in the admin calls
 * /api/revalidate with those tags; cacheLife('hours') is the safety net if
 * that call is lost. If the admin can't be reached, the last content it
 * returned (or, right after a restart, the built-in catalogue) is served and
 * the admin is retried within minutes.
 */
import { cacheLife, cacheTag } from 'next/cache';
import {
  MACHINES as BUILT_IN,
  type Category,
  type LabellingType,
  type Machine,
  type MachineSpec,
} from '@/lib/catalog';
import { LABELLING_TYPES } from '@/lib/labelling-groups';
import { youtubeId } from '@/lib/youtube';
import {
  cmsList,
  cmsUrl,
  logFallback,
  mediaPath,
  own,
  photoAlts,
  pick,
  type CmsMedia,
  type Localized,
} from './cms';
import { isContentLive } from './settings';

type CmsVideo = {
  url: string;
  title?: string | null;
  description?: string | null;
  uploadDate?: string | null;
  duration?: string | null;
};

type CmsSpec = { label: string; value: string; unit?: string | null };

type CmsMachine = {
  id: number | string;
  slug: string;
  name: Localized<string>;
  category: Category;
  labellingType?: LabellingType | null;
  featured?: boolean | null;
  sortOrder?: number | null;
  summary: Localized<string>;
  cover?: CmsMedia | number | null;
  gallery?: (CmsMedia | number)[] | null;
  videos?: CmsVideo[] | null;
  specs?: Localized<CmsSpec[]>;
  speed?: number | null;
  monthlyPrice?: number | null;
  metaTitle?: Localized<string>;
  metaDescription?: Localized<string>;
  updatedAt?: string;
};

function specs(list: CmsSpec[] | undefined): MachineSpec[] | undefined {
  return list?.map((s) => ({ label: s.label, value: s.value, ...(s.unit ? { unit: s.unit } : {}) }));
}

function fromCms(d: CmsMachine): Machine {
  const cover = mediaPath(d.cover);
  const gallery = (d.gallery ?? []).map(mediaPath).filter((p): p is string => Boolean(p));
  const name = pick(d.name, 'en') ?? d.slug;
  const videos = (d.videos ?? []).filter((v) => youtubeId(v.url));
  const videoMeta: NonNullable<Machine['videoMeta']> = {};
  for (const v of videos) {
    const id = youtubeId(v.url);
    if (id && v.title && v.uploadDate) {
      videoMeta[id] = {
        title: v.title,
        description: v.description ?? '',
        uploadDate: v.uploadDate,
        duration: v.duration ?? '',
      };
    }
  }
  const translation = (loc: 'ms' | 'zh') => ({
    name: own(d.name, loc),
    summary: own(d.summary, loc),
    specs: specs(own(d.specs, loc)),
  });
  return {
    id: String(d.id),
    slug: d.slug,
    name,
    rawName: name,
    category: d.category,
    image: cover ?? gallery[0] ?? null,
    gallery: cover ? [cover, ...gallery.filter((g) => g !== cover)] : gallery,
    featured: Boolean(d.featured),
    summary: pick(d.summary, 'en') ?? '',
    speed: d.speed ?? null,
    monthlyPrice: d.monthlyPrice ?? null,
    specs: specs(pick(d.specs, 'en')) ?? [],
    videos: videos.map((v) => v.url),
    videoMeta,
    i18n: { ms: translation('ms'), zh: translation('zh') },
    seo: {
      title: { en: own(d.metaTitle, 'en'), ms: own(d.metaTitle, 'ms'), zh: own(d.metaTitle, 'zh') },
      description: {
        en: own(d.metaDescription, 'en'),
        ms: own(d.metaDescription, 'ms'),
        zh: own(d.metaDescription, 'zh'),
      },
    },
    updatedAt: d.updatedAt,
    ...(d.category === 'labelling' && d.labellingType && LABELLING_TYPES.includes(d.labellingType)
      ? { labellingType: d.labellingType }
      : {}),
    photoAlt: photoAlts([d.cover, ...(d.gallery ?? [])]),
  };
}

// Last successful answer from the admin, kept for this server process: an
// outage then serves the latest published content, not the built-in copy.
let lastGood: Machine[] | null = null;

async function loadMachines(): Promise<Machine[]> {
  'use cache';
  cacheTag('cms', 'settings', 'machines');
  if (!cmsUrl()) {
    cacheLife('hours');
    return BUILT_IN;
  }
  try {
    const live = await isContentLive();
    if (live === null) throw new Error('the go-live switch could not be read');
    if (!live) {
      cacheLife('hours');
      return BUILT_IN;
    }
    const docs = await cmsList<CmsMachine>('machines', {
      locale: 'all',
      depth: '1',
      limit: '500',
      sort: 'sortOrder',
    });
    cacheLife('hours');
    lastGood = docs.map(fromCms);
    return lastGood;
  } catch (err) {
    logFallback('machines', err);
    cacheLife('minutes');
    return lastGood ?? BUILT_IN;
  }
}

/** Every machine, canonical English text (localize with lib/catalog-i18n). */
export async function getMachines(): Promise<Machine[]> {
  return loadMachines();
}

export async function getMachine(slug: string): Promise<Machine | null> {
  return (await loadMachines()).find((m) => m.slug === slug) ?? null;
}

export async function getMachinesByCategory(category?: Category): Promise<Machine[]> {
  const all = await loadMachines();
  return category ? all.filter((m) => m.category === category) : all;
}

/** Machines with a cover photo — surfaced first in grids. */
export async function getMachinesWithCover(): Promise<Machine[]> {
  return (await loadMachines()).filter((m) => m.image !== null);
}

export async function getFeaturedMachines(): Promise<Machine[]> {
  return (await loadMachines()).filter((m) => m.featured && m.image !== null);
}

export async function getCategoryCounts(): Promise<{
  all: number;
  labelling: number;
  packaging: number;
  automation: number;
}> {
  const all = await loadMachines();
  return {
    all: all.length,
    labelling: all.filter((m) => m.category === 'labelling').length,
    packaging: all.filter((m) => m.category === 'packaging').length,
    automation: all.filter((m) => m.category === 'automation').length,
  };
}
