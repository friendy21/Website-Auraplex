/**
 * Business details shape, built-in values and display helpers. Plain module
 * (no server APIs) so lib/seo.ts and client components can import it; the
 * cached fetch from the content admin lives in lib/content/settings.ts.
 */
export type Weekday = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';

export type BusinessDetails = {
  /** Office line, as displayed, e.g. +60-3-8940-7709. */
  phone: string;
  /** Sales hotline, as displayed, e.g. 1700-82-6502. */
  salesHotline?: string;
  email: string;
  address: {
    street: string;
    postalCode: string;
    city: string;
    state: string;
    latitude?: number;
    longitude?: number;
  };
  openingHours: { days: Weekday[]; opens: string; closes: string }[];
  social: { platform: string; url: string }[];
};

export const BUILT_IN_BUSINESS: BusinessDetails = {
  phone: '+60-3-8940-7709',
  salesHotline: '1700-82-6502',
  email: 'sales.auraplex@gmail.com',
  address: {
    street: 'No 5, Jalan BS9/7B, Taman Bukit Serdang, Seksyen 9',
    postalCode: '43300',
    city: 'Seri Kembangan',
    state: 'Selangor',
  },
  openingHours: [
    { days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '09:00', closes: '18:00' },
    { days: ['Saturday'], opens: '09:00', closes: '15:00' },
  ],
  social: [
    { platform: 'Facebook', url: 'https://www.facebook.com/p/Auraplex-100068561114645' },
    { platform: 'Instagram', url: 'https://www.instagram.com/auraplex_/' },
    { platform: 'YouTube', url: 'https://www.youtube.com/@auraplex5219' },
    { platform: 'TikTok', url: 'https://www.tiktok.com/@auraplex_' },
    { platform: 'LinkedIn', url: 'https://www.linkedin.com/company/auraplex/' },
    { platform: 'Shopee', url: 'https://shopee.com.my/auraplex' },
  ],
};

/**
 * The salespeople customers can WhatsApp directly. One list, used by the contact
 * page and by the AI assistants (which may quote only these numbers).
 */
export const SALES_CONTACTS = [
  { name: 'Mr. Kan', phone: '012-667 5762', wa: '60126675762' },
  { name: 'Mr. Khor', phone: '016-201 0251', wa: '60162010251' },
  { name: 'Mr. Chan', phone: '010-392 5767', wa: '60103925767' },
] as const;

/**
 * Digits of a Malaysian 1-300, 1-700 or 1-800 number in local form, also when
 * it was typed with the country code (+60-1700-82-6502), else null. The +60
 * form is only stripped from a 10-digit 1x00 number, so a mobile such as
 * +60 13-001 2345 is not mistaken for one.
 */
function specialNumber(display: string): string | null {
  const digits = display.replace(/\D/g, '').replace(/^60(?=1[378]00\d{6}$)/, '');
  return /^1[378]00/.test(digits) ? digits : null;
}

/**
 * tel: link target. Ordinary numbers go out in international form, so they also
 * dial from a foreign SIM: 03-8940 7709 → tel:+60389407709. Malaysian 1-300,
 * 1-700 and 1-800 numbers must keep their local form (tel:1700826502): +60 1700…
 * starts like a 017 mobile number, so it may not connect or reach a stranger.
 */
export function telHref(display: string): string {
  const special = specialNumber(display);
  if (special) return `tel:${special}`;
  const digits = display.replace(/\D/g, '');
  const international = display.trim().startsWith('+') || digits.startsWith('60');
  return `tel:+${international ? digits : `60${digits.replace(/^0/, '')}`}`;
}

/**
 * schema.org telephone: international form for ordinary numbers. 1-300, 1-700
 * and 1-800 numbers keep their local form, as in telHref: +60-1700… reads as a
 * 017 mobile number, so a +60 typed in front of one is dropped.
 */
export function intlPhone(display: string): string {
  if (specialNumber(display)) return display.trim().replace(/^\+?[\s(]*60[\s)-]*(?=1)/, '');
  if (display.startsWith('+')) return display;
  return `+60-${display.replace(/^0/, '')}`;
}

export function oneLineAddress(b: BusinessDetails): string {
  const a = b.address;
  return `${a.street}, ${a.postalCode} ${a.city}, ${a.state}`;
}

/** "Auraplex SDN BHD · No 5, Jalan …, Selangor, Malaysia": footer and About. */
export function companyAddressLine(b: BusinessDetails): string {
  return `Auraplex SDN BHD · ${oneLineAddress(b)}, Malaysia`;
}

/** Name, address and phones on one line (the labelling hub's NAP block). */
export function napLine(b: BusinessDetails): string {
  return [`Auraplex SDN BHD · ${oneLineAddress(b)}`, b.salesHotline, b.phone].filter(Boolean).join(' · ');
}

const DAY_INDEX: Record<Weekday, number> = {
  Monday: 0, Tuesday: 1, Wednesday: 2, Thursday: 3, Friday: 4, Saturday: 5, Sunday: 6,
};

/**
 * "Mon–Fri · 09:00–18:00 MYT" in the page's language. Consecutive days collapse into
 * a range; weekday names come from Intl so Malay and Chinese read naturally.
 */
export function formatOpeningHours(b: BusinessDetails, locale: string): string[] {
  const fmt = new Intl.DateTimeFormat(`${locale}-MY`, { weekday: 'short', timeZone: 'UTC' });
  // 2024-01-01 was a Monday.
  const dayName = (i: number) => fmt.format(new Date(Date.UTC(2024, 0, 1 + i)));
  const sep = locale === 'zh' ? '至' : '–';
  return b.openingHours.map((h) => {
    const idx = [...new Set(h.days.map((d) => DAY_INDEX[d]))].sort((x, y) => x - y);
    const ranges: string[] = [];
    let start = idx[0];
    for (let i = 1; i <= idx.length; i++) {
      if (idx[i] !== idx[i - 1] + 1) {
        const end = idx[i - 1];
        ranges.push(end === start ? dayName(start) : `${dayName(start)}${sep}${dayName(end)}`);
        start = idx[i];
      }
    }
    return `${ranges.join(', ')} · ${h.opens}–${h.closes} MYT`;
  });
}
