/**
 * The site's text cut into small passages, so a question can be matched to the
 * one paragraph that answers it instead of to a whole page.
 *
 * lib/knowledge.ts builds one long document per page. Searching those finds the
 * right *page* at best; the FAQ answer "Yes — every machine can be tailored…"
 * is a few lines inside the home page, so it never ranked. Here each FAQ
 * question and answer becomes a passage of its own, long pages are cut into
 * ~500-character pieces, and the contact details become one passage per fact.
 *
 * Pure functions over KnowledgeDoc[]: no framework, so scripts and tests can use
 * them (scripts/check-ai-search.ts, scripts/eval-ai-retrieval.ts). The only
 * framework-bound part, getPassages, loads lib/knowledge.ts lazily so importing
 * this file from a script never pulls in `next/*`.
 */
import type { KnowledgeDoc, KnowledgeLocale } from '@/lib/knowledge-build';
import { createPassageStore } from '@/lib/passage-store';

export type PassageKind = 'faq' | KnowledgeDoc['type'];

export type Passage = {
  /** Stable: "<document id>#faq-<n>" for a FAQ entry, else "<document id>#<n>". */
  id: string;
  docId: string;
  kind: PassageKind;
  locale: KnowledgeLocale;
  /** The page's own title (SEO wording; cards clean it). */
  title: string;
  /** The FAQ question, or the section heading the passage sits under. */
  heading?: string;
  /** Site-relative link to the passage; FAQ entries point at the page's #faq section. */
  path: string;
  /** Absolute link, for the AI service. */
  url: string;
  /** The passage itself. For a FAQ entry this is the answer only. */
  text: string;
  image?: string;
};

/** Target size of a piece of a long page, in characters. */
const MAX = 480;
/** A machine's name and summary stay in one passage up to this many characters (its tags follow them). */
const MAX_MACHINE_INTRO = 1000;
/** A heading only starts a new piece once the current one is this long. */
const MIN_BEFORE_HEADING = 160;

const isHeading = (line: string) => line.length <= 80 && !/[.!?。！？:：;,，、]$/.test(line);

/**
 * Button and link labels of a page ("View all machines", "Play the video", "Go to /careers", "查看机器"): page chrome,
 * not text. Left out of page passages, so a question never matches a button ("boleh tak you all supply machine…" found
 * "View all machines … Play the video").
 */
const CHROME_LINE =
  /^(?:view (?:all )?machines?|view all|play the video|watch the video|read more|learn more|see more|see the \d{4} review|back to [\p{L} ]{3,30}|go to \/\S*|.{3,80} — youtube video|lihat (?:semua )?mesin|lihat semua|main video|tonton video|baca lagi|lihat ulasan \d{4}|kembali ke [\p{L} ]{3,30}|pergi ke \/\S*|查看(?:全部)?机器|查看全部|播放视频|观看视频|了解更多|查看\s*\d{4}\s*年回顾|返回\p{Script=Han}{2,10}|前往\s*\/\S*)$/iu;
/** A page passage of one short heading and nothing else ("Soalan lazim") says nothing a visitor could be answered with. */
const isLoneHeading = (lines: string[]) => lines.length === 1 && isHeading(lines[0]) && lines[0].split(/\s+/).length <= 3 && !/\p{Script=Han}{6}/u.test(lines[0]);

/**
 * Each company fact line starts with one of these English labels (lib/knowledge-build.ts),
 * even in Malay and Chinese; the answers find a fact by its label.
 */
export const COMPANY_LABEL = /^(Address|Phone|WhatsApp|Opening hours|Areas served|Social)\s*:/i;
const EMAIL_LINE = /^Email\s*:/i;

/**
 * The words a visitor uses when asking for each fact. They go in the passage's
 * heading, which the search weighs above the body, so "what's your phone number?"
 * finds the Phone fact without a keyword-only passage to match instead.
 */
const COMPANY_HEADINGS: Record<KnowledgeLocale, Record<string, string>> = {
  en: {
    address: 'Address, location, where is the factory or office, directions, how to find us, where are you located',
    phone: 'Phone number, telephone, call us, email address, e-mail, contact us, get in touch',
    whatsapp: 'WhatsApp, chat with sales, message us, talk to sales, sales contacts',
    'opening hours': 'Opening hours, business hours, office hours, when are you open, open on Saturday',
    'areas served': 'Areas served, service areas, which states do you serve, coverage',
    social: 'Social media, Facebook, Instagram, LinkedIn, YouTube, TikTok',
  },
  ms: {
    address: 'Alamat, lokasi, di mana kilang atau pejabat, arah, cara ke sini, di mana anda',
    phone: 'Nombor telefon, telefon, hubungi kami, alamat e-mel, emel, hubungan',
    whatsapp: 'WhatsApp, sembang dengan jualan, hubungi jualan, wakil jualan',
    'opening hours': 'Waktu operasi, jam operasi, waktu buka, bila anda buka, buka pada hari Sabtu',
    'areas served': 'Kawasan perkhidmatan, negeri yang dilayani, liputan',
    social: 'Media sosial, Facebook, Instagram, LinkedIn, YouTube, TikTok',
  },
  zh: {
    address: '地址, 位置, 工厂在哪里, 办公室在哪里, 怎么去, 在哪',
    phone: '电话号码, 电话, 致电, 邮箱, 电子邮件, 联系我们',
    whatsapp: 'WhatsApp, 联系销售, 发消息, 销售联系方式',
    'opening hours': '营业时间, 开门时间, 几点开门, 星期六营业',
    'areas served': '服务地区, 服务范围, 服务哪些州',
    social: '社交媒体, 脸书, Instagram, 领英, YouTube, TikTok',
  },
};

export function toPassages(docs: KnowledgeDoc[]): Passage[] {
  const out: Passage[] = [];
  for (const d of docs) {
    const lines = d.text
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    let piece = 0;
    let faq = 0;
    let buf: string[] = [];
    let heading: string | undefined;

    const make = (p: { id: string; kind: PassageKind; heading?: string; text: string; anchor?: string }): Passage => ({
      id: p.id,
      docId: d.id,
      kind: p.kind,
      locale: d.locale,
      title: d.title,
      heading: p.heading,
      path: d.path + (p.anchor ?? ''),
      url: d.url + (p.anchor ?? ''),
      text: p.text,
      image: d.image,
    });
    const flush = () => {
      // Page chrome is taken out when the piece is made, not before, so the pieces (and their ids) are cut where they
      // always were. A piece left with nothing to say is not indexed, but keeps its number.
      const kept = d.type === 'page' ? buf.filter((l) => !CHROME_LINE.test(l)) : buf;
      if (heading && d.type === 'page' && CHROME_LINE.test(heading)) heading = kept[0] && isHeading(kept[0]) ? kept[0] : undefined;
      const empty = d.type === 'page' && (kept.length === 0 || isLoneHeading(kept));
      if (buf.length && empty) piece++;
      else if (buf.length) out.push(make({ id: `${d.id}#${piece++}`, kind: d.type, heading, text: kept.join('\n') }));
      buf = [];
      heading = undefined;
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const q = /^Q:\s*(.+)$/.exec(line);
      if (q && /^A:\s*/.test(lines[i + 1] ?? '')) {
        flush();
        out.push(make({ id: `${d.id}#faq-${faq++}`, kind: 'faq', heading: q[1], text: lines[i + 1].replace(/^A:\s*/, ''), anchor: '#faq' }));
        i++;
        continue;
      }
      // Each contact fact (address, phone, hours…) answers a different question.
      // A line without a fact label (an old keyword line from a site that has not
      // been redeployed yet) would only attract unrelated questions: leave it out.
      if (d.type === 'company') {
        const label = COMPANY_LABEL.exec(line)?.[1].toLowerCase() ?? (EMAIL_LINE.test(line) ? 'phone' : null);
        if (!label) continue;
        flush();
        buf = [line];
        heading = COMPANY_HEADINGS[d.locale]?.[label] ?? COMPANY_HEADINGS.en[label];
        flush();
        continue;
      }
      const size = buf.reduce((n, l) => n + l.length + 1, 0);
      // A machine's name, summary and "Tags:" line stay together in passage #0, however
      // long the summary is (up to a limit): the tags are what let a question about
      // square jars find a machine whose name says "three side", and the name tells
      // the visitor which machine it is.
      const keepTogether = d.type === 'machine' && (line.startsWith('Tags:') || (piece === 0 && buf.length === 1 && size + line.length <= MAX_MACHINE_INTRO));
      if (!keepTogether && buf.length && (size + line.length > MAX || (isHeading(line) && size >= MIN_BEFORE_HEADING))) flush();
      if (!buf.length && isHeading(line)) heading = line;
      buf.push(line);
    }
    flush();
  }
  return out;
}

// One store for the whole process: the same locale gives the same array while the
// site text is unchanged, so lib/site-search.ts's index cache is actually reused.
const store = createPassageStore({
  // Loaded on first use so scripts that only want toPassages never import next/cache.
  getKnowledge: async (l) => (await import('@/lib/knowledge')).getKnowledge(l),
  toPassages,
});

/** The searchable passages of the site in one language (memoised, see lib/passage-store.ts). */
export function getPassages(locale: KnowledgeLocale): Promise<Passage[]> {
  return store.getPassages(locale);
}
