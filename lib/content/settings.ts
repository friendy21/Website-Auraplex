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
