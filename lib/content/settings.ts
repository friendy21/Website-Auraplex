/**
 * Business details (phones, email, address, opening hours, social links) from
 * the content admin's "Business details" page, else the built-in values in
 * lib/content/business.ts. Used by the LocalBusiness schema (lib/seo.ts), the
 * contact page and the footer. Cached like lib/content/machines.ts, tagged
 * 'cms' + 'settings'.
 */
import { cacheLife, cacheTag } from 'next/cache';
import { cmsGet, cmsUrl, logFallback } from './cms';
import { BUILT_IN_BUSINESS, type BusinessDetails, type Weekday } from './business';

export * from './business';

type CmsSettings = {
  phone?: string | null;
  salesHotline?: string | null;
  email?: string | null;
  address?: {
    street?: string | null;
    postalCode?: string | null;
    city?: string | null;
    state?: string | null;
    latitude?: number | null;
    longitude?: number | null;
  } | null;
  openingHours?: { days?: Weekday[] | null; opens?: string | null; closes?: string | null }[] | null;
  social?: { platform?: string | null; url?: string | null }[] | null;
};

function fromCms(s: CmsSettings): BusinessDetails {
  const b = BUILT_IN_BUSINESS;
  const a = s.address ?? {};
  return {
    phone: s.phone || b.phone,
    salesHotline: s.salesHotline || undefined,
    email: s.email || b.email,
    address: {
      street: a.street || b.address.street,
      postalCode: a.postalCode || b.address.postalCode,
      city: a.city || b.address.city,
      state: a.state || b.address.state,
      ...(typeof a.latitude === 'number' && typeof a.longitude === 'number'
        ? { latitude: a.latitude, longitude: a.longitude }
        : {}),
    },
    openingHours: (s.openingHours ?? [])
      .filter((h) => h.days?.length && h.opens && h.closes)
      .map((h) => ({ days: h.days!, opens: h.opens!, closes: h.closes! })),
    social: (s.social ?? [])
      .filter((x) => x.platform && x.url)
      .map((x) => ({ platform: x.platform!, url: x.url! })),
  };
}

// Last successful answer from the admin, kept for this server process: an
// outage then serves the latest published content, not the built-in copy.
let lastGood: BusinessDetails | null = null;

export async function getBusinessDetails(): Promise<BusinessDetails> {
  'use cache';
  cacheTag('cms', 'settings');
  if (!cmsUrl()) {
    cacheLife('hours');
    return BUILT_IN_BUSINESS;
  }
  try {
    const s = await cmsGet<CmsSettings>('globals/site-settings', { depth: '0' });
    cacheLife('hours');
    // A never-saved settings page comes back empty: keep the built-in values.
    lastGood = s.phone ? fromCms(s) : BUILT_IN_BUSINESS;
    return lastGood;
  } catch (err) {
    logFallback('business details', err);
    cacheLife('minutes');
    return lastGood ?? BUILT_IN_BUSINESS;
  }
}

// Last answer for the go-live switch, kept like lastGood above.
let lastLive: boolean | null = null;

/**
 * The go-live switch: "Show admin content on the website" (contentLive) on the
 * admin's Business details page. Until it is ticked, machines, news and guides
 * come from the built-in content even when the admin has documents, so the
 * seed (or one early publish) can't swap the catalogue for a partial one. The
 * seed ticks it as its last step. Tagged 'settings' so ticking it refreshes
 * the loaders at once.
 *
 * null = unknown (the admin can't be read and hasn't answered since start-up);
 * callers treat that like any other failed read.
 */
export async function isContentLive(): Promise<boolean | null> {
  'use cache';
  cacheTag('cms', 'settings');
  if (!cmsUrl()) {
    cacheLife('hours');
    return false;
  }
  try {
    const s = await cmsGet<{ contentLive?: boolean | null }>('globals/site-settings', { depth: '0' });
    cacheLife('hours');
    lastLive = s.contentLive === true;
    return lastLive;
  } catch (err) {
    logFallback('go-live switch', err);
    cacheLife('minutes');
    return lastLive;
  }
}
