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
 * them (scripts/check-ai-guardrails.ts, scripts/eval-ai-retrieval.ts).
 */
import type { KnowledgeDoc, KnowledgeLocale } from '@/lib/knowledge';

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
/** A heading only starts a new piece once the current one is this long. */
const MIN_BEFORE_HEADING = 160;

const isHeading = (line: string) => line.length <= 80 && !/[.!?。！？:：;,，、]$/.test(line);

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
      if (buf.length) out.push(make({ id: `${d.id}#${piece++}`, kind: d.type, heading, text: buf.join('\n') }));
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
      if (d.type === 'company') {
        flush();
        buf = [line];
        flush();
        continue;
      }
      const size = buf.reduce((n, l) => n + l.length + 1, 0);
      if (buf.length && (size + line.length > MAX || (isHeading(line) && size >= MIN_BEFORE_HEADING))) flush();
      if (!buf.length && isHeading(line)) heading = line;
      buf.push(line);
    }
    flush();
  }
  return out;
}
