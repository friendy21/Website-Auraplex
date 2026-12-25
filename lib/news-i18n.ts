/**
 * Localized (ms/zh) overlay for the static news posts.
 *
 * Mirrors the pattern in catalog-i18n.ts: lib/news.ts stays English (source of
 * truth for slugs/dates/images), and this module translates the display fields
 * (title, summary, body paragraphs, ctaLabel, imageAlt) at render time. The
 * `category` enum value is unchanged; use `localizedNewsCategory` for its chip.
 *
 * Proper event names (e.g. "Malaysia International Machinery Fair 2023") are
 * intentionally left as-is where a post's title is purely that name.
 */
import type { NewsPost } from './news';

type NewsI18n = {
  title?: string;
  summary?: string;
  body?: string[];
  ctaLabel?: string;
  imageAlt?: string;
};

const CATEGORY_CHIP_I18N: Record<string, Record<NewsPost['category'], string>> = {
  ms: {
    Cohort: 'Kohort',
    Exhibition: 'Pameran',
    Build: 'Pembinaan',
    Review: 'Pengiktirafan',
    Service: 'Servis',
    Careers: 'Kerjaya',
    Award: 'Anugerah',
  },
  zh: {
    Cohort: '实习期',
    Exhibition: '展会',
    Build: '研发',
    Review: '荣誉',
    Service: '服务',
    Careers: '招聘',
    Award: '奖项',
  },
};

const MS: Record<string, NewsI18n> = {
  'upm-career-fair-2026': {
    title: 'Karnival Kerjaya UPM 2026',
    summary:
      'Auraplex menyertai karnival kerjaya di Universiti Putra Malaysia (UPM) pada 26 November 2026, bertemu pelajar dan memperkukuh kumpulan bakat kami.',
    body: [
      'Kami menyertainya untuk mencari individu berbakat, memahami pemikiran mereka dan, yang paling penting, memperkaya kumpulan bakat kami supaya kami dapat terus menambah baik cara kami beroperasi.',
      'Di gerai kami, kami menerangkan kepada semua pengunjung nilai yang kami cipta untuk pelanggan serta operasi harian kami.',
      'Terima kasih kepada semua pelajar yang menyokong kami sepanjang karnival kerjaya ini!',
    ],
    ctaLabel: 'Lihat latihan industri',
    imageAlt: 'Pasukan Auraplex berbual dengan pelajar di Karnival Kerjaya UPM 2026',
  },
  'poultry-asia-2026': {
    title: 'Poultry Asia 2026 — World Trade Centre',
    summary:
      'Auraplex Sdn Bhd berpameran di Poultry Asia 2026 di World Trade Centre (WTC), 22–24 September 2026.',
    body: [
      'Pameran ini memberi kami peluang untuk bertemu orang daripada pelbagai industri, yang membantu kami mengikuti trend industri semasa. Ia juga mengukuhkan pendedahan kami kepada orang ramai, membolehkan kami mempamerkan kepakaran kami dan memberikan pengalaman yang baik kepada pengunjung.',
      'Kami mengutamakan pemahaman terhadap keperluan pelanggan dan menyediakan penyelesaian yang sesuai untuk mereka. Terima kasih atas sokongan anda!',
    ],
    ctaLabel: 'Lihat mesin pelabel kami',
    imageAlt: 'Pasukan Auraplex di gerai Poultry Asia 2026, World Trade Centre',
  },
  'malaysia-international-machinery-fair-2026': {
    summary:
      'Auraplex Sdn Bhd menyertai Malaysia International Machinery Fair (MIMF) ke-37 di MITEC, Kuala Lumpur, dari 16 hingga 18 Julai 2026.',
    body: [
      'Kami merebut peluang berharga ini untuk meningkatkan pendedahan jenama kami kepada orang ramai, menunjukkan daya saing kami, membina hubungan yang kukuh dengan pelanggan dan menawarkan penyelesaian kepada pelanggan kami. Terima kasih atas sokongan anda!',
    ],
    ctaLabel: 'Lihat mesin pelabel kami',
    imageAlt: 'Pasukan Auraplex di gerai mereka di Malaysia International Machinery Fair 2026, MITEC',
  },
  'mimf-best-company-for-innovation': {
    title: 'Diiktiraf sebagai syarikat terbaik untuk inovasi di MIMF',
    summary:
      'Auraplex Sdn Bhd telah diiktiraf sebagai syarikat terbaik untuk inovasi di Malaysia International Machinery Fair (MIMF), MITEC, Kuala Lumpur.',
    body: [
      'Auraplex pakar dalam pembuatan mesin pelabel, mesin pembungkusan, pencetak 3D dan mesin tersuai, serta komited menyampaikan penyelesaian automasi berkualiti tinggi yang disesuaikan dengan keperluan anda.',
    ],
    ctaLabel: 'Lihat mesin',
    imageAlt: 'Auraplex di Malaysia International Machinery Fair, MITEC Kuala Lumpur',
  },
  'metaltech-hybrid-exhibition-2024': {
    title: 'Pameran Hibrid Metaltech 2024 — MITEC',
    summary:
      'Auraplex menyertai salah satu pameran peralatan terbesar di MITEC, Kuala Lumpur, dari 13 hingga 15 Julai 2024, memperkenalkan syarikat kami kepada orang ramai.',
    body: [
      'Pameran ini memberi kami peluang yang baik untuk memasarkan dan memperkenalkan syarikat kami kepada orang ramai. Jika anda tidak sempat melawat kami di sana, sila hubungi kami.',
    ],
    ctaLabel: 'Hubungi kami',
    imageAlt: 'Gerai Auraplex di Pameran Hibrid Metaltech 2024, MITEC',
  },
  'malaysia-international-machinery-fair-2023': {
    summary:
      'Auraplex Sdn Bhd menyertai MIMF 2023 di MITEC, Kuala Lumpur, 13–15 Julai 2023, memperkenalkan syarikat kami kepada orang ramai.',
    body: [
      'Ia merupakan peluang yang sangat baik untuk kami memasarkan dan memperkenalkan syarikat kami kepada orang ramai. Jika anda tidak dapat melawat kami di sana, sila hubungi kami.',
    ],
    ctaLabel: 'Lihat mesin',
    imageAlt: 'Auraplex di Malaysia International Machinery Fair 2023, MITEC',
  },
  'malaysia-international-machinery-fair-2022': {
    summary:
      'Auraplex Sdn Bhd menyertai Malaysia International Machinery Fair 2022 di MITEC, Kuala Lumpur, dari 1 hingga 3 Disember 2022.',
    body: [
      'Ia merupakan pendedahan yang bagus untuk kami mempromosikan dan memperkenalkan syarikat kami kepada dunia luar. Jika anda terlepas melawat kami di sana, hubungi kami sekarang.',
    ],
    ctaLabel: 'Lihat mesin',
    imageAlt: 'Auraplex di Malaysia International Machinery Fair 2022',
  },
  'metaltech-hybrid-exhibition-2022': {
    title: 'Pameran Hibrid Metaltech 2022 — MITEC',
    summary: 'Auraplex Sdn Bhd menyertai Pameran Hibrid Metaltech 2022 di MITEC, Kuala Lumpur, pada 22–25 Jun 2022.',
    body: [
      'Kami berpeluang bertemu beribu-ribu pempamer tempatan dan antarabangsa daripada pelbagai sektor industri, dengan profil khusus dalam alat mesin dan teknologi kepingan logam, perkakasan dan bekalan industri, robotik dan automasi, serta metrologi ketepatan, yang disusun dalam dewan pameran berbeza.',
    ],
    ctaLabel: 'Hubungi kami',
    imageAlt: 'Auraplex di Pameran Hibrid Metaltech 2022, MITEC',
  },
  'agro-job-fair-maha-2022': {
    title: 'Karnival Kerjaya Agro di Pameran MAHA 2022',
    summary:
      'Auraplex mengambil bahagian dalam Karnival Kerjaya Agro yang diadakan bersempena MAHA 2022 (4–14 Ogos 2022, Serdang).',
    body: [
      'Auraplex Sdn Bhd menyertai Karnival Kerjaya Agro yang diadakan bersempena Pameran Pertanian, Hortikultur dan Agropelancongan Malaysia (MAHA) 2022. Ia merupakan peluang yang hebat untuk kami dan membantu mengubah persepsi anak muda terhadap kerjaya mereka.',
    ],
    imageAlt: 'Auraplex di Karnival Kerjaya Agro, Pameran MAHA 2022',
  },
};

const ZH: Record<string, NewsI18n> = {
  'upm-career-fair-2026': {
    title: '2026 年 UPM 招聘会',
    summary:
      'Auraplex 于 2026 年 11 月 26 日参加了马来西亚博特拉大学（UPM）招聘会，与学生交流并充实我们的人才库。',
    body: [
      '我们参加招聘会是为了寻找优秀人才、了解他们的想法，更重要的是充实我们的人才库，以持续优化我们的运营。',
      '在展位上，我们向每一位驻足的来访者详细介绍了我们为客户创造的价值以及我们的日常运营。',
      '衷心感谢所有在招聘会期间支持我们的同学！',
    ],
    ctaLabel: '查看实习机会',
    imageAlt: 'Auraplex 团队在 2026 年 UPM 招聘会上与学生交流',
  },
  'poultry-asia-2026': {
    title: '2026 年 Poultry Asia 亚洲家禽展 — 世界贸易中心',
    summary: 'Auraplex Sdn Bhd 于 2026 年 9 月 22 日至 24 日参展了在世界贸易中心（WTC）举办的 Poultry Asia 2026。',
    body: [
      '通过此次展会，我们有机会结识来自各行各业的朋友，帮助我们紧跟当前的行业趋势。同时，展会也提升了我们的公众曝光度，让我们得以展示专业能力，并为来访者带来良好的体验。',
      '我们始终把了解客户需求、为客户提供合适的解决方案放在首位。感谢您的支持！',
    ],
    ctaLabel: '查看我们的贴标机',
    imageAlt: 'Auraplex 团队于 Poultry Asia 2026 展位，世界贸易中心',
  },
  'malaysia-international-machinery-fair-2026': {
    title: '2026 年马来西亚国际机械展',
    summary:
      'Auraplex Sdn Bhd 于 2026 年 7 月 16 日至 18 日参加了在吉隆坡 MITEC 举办的第 37 届马来西亚国际机械展（MIMF）。',
    body: [
      '我们把握这一宝贵机会，提升品牌的公众曝光度、展现我们的竞争力、与客户建立稳固的关系，并为客户提供解决方案。感谢您的支持！',
    ],
    ctaLabel: '查看我们的贴标机',
    imageAlt: 'Auraplex 团队于 2026 年马来西亚国际机械展展位，MITEC',
  },
  'mimf-best-company-for-innovation': {
    title: '在 MIMF 荣获最佳创新企业认可',
    summary:
      'Auraplex Sdn Bhd 在马来西亚国际机械展（MIMF，吉隆坡 MITEC）荣获最佳创新企业认可。',
    body: [
      'Auraplex 专注于制造贴标机、包装机、3D 打印机及定制机器，致力于提供量身定制的高质量自动化解决方案。',
    ],
    ctaLabel: '浏览机器',
    imageAlt: 'Auraplex 于吉隆坡 MITEC 马来西亚国际机械展',
  },
  'metaltech-hybrid-exhibition-2024': {
    title: '2024 年 Metaltech 混合展 — MITEC',
    summary:
      'Auraplex 于 2024 年 7 月 13 日至 15 日参加了在吉隆坡 MITEC 举办的大型设备展之一，向公众介绍我们的公司。',
    body: [
      '此次展会让我们有机会向公众推广并介绍公司。如果您当时未能前来参观，欢迎随时联系我们。',
    ],
    ctaLabel: '联系我们',
    imageAlt: 'Auraplex 于 2024 年 Metaltech 混合展的展位，MITEC',
  },
  'malaysia-international-machinery-fair-2023': {
    title: '2023 年马来西亚国际机械展',
    summary:
      'Auraplex Sdn Bhd 于 2023 年 7 月 13 至 15 日参加了在吉隆坡 MITEC 举办的 MIMF 2023，向公众介绍我们的公司。',
    body: [
      '这是我们向公众推广和介绍公司的绝佳机会。如果您未能到场参观，请联系我们。',
    ],
    ctaLabel: '浏览机器',
    imageAlt: 'Auraplex 于马来西亚国际机械展 2023，MITEC',
  },
  'malaysia-international-machinery-fair-2022': {
    title: '2022 年马来西亚国际机械展',
    summary: 'Auraplex Sdn Bhd 于 2022 年 12 月 1 日至 3 日参加了在吉隆坡 MITEC 举办的马来西亚国际机械展 2022。',
    body: [
      '这让我们有很好的机会向外界宣传并介绍我们的公司。如果您错过了现场参观，现在就联系我们。',
    ],
    ctaLabel: '浏览机器',
    imageAlt: 'Auraplex 于马来西亚国际机械展 2022',
  },
  'metaltech-hybrid-exhibition-2022': {
    title: '2022 年 Metaltech 混合展 — MITEC',
    summary: 'Auraplex Sdn Bhd 于 2022 年 6 月 22 日至 25 日参加了在吉隆坡 MITEC 举办的 2022 年 Metaltech 混合展。',
    body: [
      '我们有机会结识数以千计来自本地和国际的参展商，涵盖机床与钣金技术、工业五金与用品、机器人与自动化以及精密计量等行业领域，并按不同展馆布置。',
    ],
    ctaLabel: '联系我们',
    imageAlt: 'Auraplex 于 2022 年 Metaltech 混合展，MITEC',
  },
  'agro-job-fair-maha-2022': {
    title: '2022 年 MAHA 展农业招聘会',
    summary:
      'Auraplex 参加了与 MAHA 2022（2022 年 8 月 4 日至 14 日，雪兰莪 Serdang）同期举办的农业招聘会。',
    body: [
      'Auraplex Sdn Bhd 参加了与 2022 年马来西亚农业、园艺与农业旅游展（MAHA）同期举办的农业招聘会。这对我们来说是一次很好的机会，也帮助年轻人改变了对职业的看法。',
    ],
    imageAlt: 'Auraplex 于 2022 年 MAHA 展农业招聘会',
  },
};

const OVERLAYS: Record<string, Record<string, NewsI18n>> = { ms: MS, zh: ZH };

/** Locale-aware category chip label ("Exhibition" / "Pameran" / "展会"). */
export function localizedNewsCategory(category: NewsPost['category'], locale: string): string {
  return CATEGORY_CHIP_I18N[locale]?.[category] ?? category;
}

/** Return a news post with its display fields translated for `locale`. */
export function localizeNewsPost(post: NewsPost, locale: string): NewsPost {
  // Posts from the content admin carry their own translations (English
  // fallback for empty fields, as the admin promises editors).
  if (post.i18n) {
    const t = locale === 'ms' || locale === 'zh' ? post.i18n[locale] : undefined;
    return {
      ...post,
      title: t?.title || post.title,
      summary: t?.summary || post.summary,
      imageAlt: t?.imageAlt || post.imageAlt,
      ctaLabel: t?.ctaLabel || post.ctaLabel,
      rich: t?.rich ?? post.rich,
    };
  }
  const overlay = OVERLAYS[locale]?.[post.slug];
  if (!overlay) return post;
  return {
    ...post,
    title: overlay.title ?? post.title,
    summary: overlay.summary ?? post.summary,
    body: overlay.body ?? post.body,
    ctaLabel: overlay.ctaLabel ?? post.ctaLabel,
    imageAlt: overlay.imageAlt ?? post.imageAlt,
  };
}

/** Localize a list of news posts. */
export function localizeNewsPosts(list: NewsPost[], locale: string): NewsPost[] {
  return list.map((p) => localizeNewsPost(p, locale));
}
