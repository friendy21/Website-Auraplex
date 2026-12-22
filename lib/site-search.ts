/**
 * Keyword search over the site's own content (lib/knowledge.ts): given a
 * visitor's question, return the pages that best answer it. No external
 * service and no index to build — the corpus is ~70 short documents, so
 * scoring every request is cheap, and results always reflect what is
 * currently published.
 */
import type { KnowledgeDoc } from '@/lib/knowledge';

// Words that carry no search meaning, in English and Malay.
const STOP = new Set(
  (
    'a an the and or of to for with in on at by is are was be do does can could would should how what which who why when where ' +
    'i you we it this that these those my your our me us there any some about from as if not no yes please tell want need like ' +
    'ada apa itu ini yang dan atau di ke dari untuk dengan pada adalah boleh bagaimana berapa mana siapa kenapa bila saya anda kami kita ' +
    'tolong nak mahu mesin'
  ).split(' '),
);

/** Lower-case words; Chinese runs become overlapping character pairs (no spaces to split on). */
export function tokens(query: string): string[] {
  const out: string[] = [];
  for (const m of query.toLowerCase().normalize('NFKC').matchAll(/[\p{Script=Han}]+|[\p{L}\p{N}]+/gu)) {
    const w = m[0];
    if (/\p{Script=Han}/u.test(w)) {
      if (w.length === 1) out.push(w);
      else for (let i = 0; i < w.length - 1; i++) out.push(w.slice(i, i + 2));
    } else if (w.length > 1 && !STOP.has(w)) {
      // "machines" and "machine" should match each other.
      out.push(w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w);
    }
  }
  return [...new Set(out)].slice(0, 12);
}

export type SiteHit = {
  title: string;
  path: string;
  type: KnowledgeDoc['type'];
  snippet: string;
  score: number;
  image?: string;
};

function snippet(text: string, hit: string | undefined): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  const at = hit ? flat.toLowerCase().indexOf(hit) : -1;
  const start = at > 80 ? flat.lastIndexOf(' ', at - 40) + 1 : 0;
  const cut = flat.slice(start, start + 170);
  const end = cut.length === 170 ? cut.lastIndexOf(' ') : cut.length;
  return `${start > 0 ? '…' : ''}${cut.slice(0, end > 60 ? end : cut.length).trim()}${start + end < flat.length ? '…' : ''}`;
}

export function searchDocs(docs: KnowledgeDoc[], query: string, limit = 3): SiteHit[] {
  const qt = tokens(query);
  if (qt.length === 0) return [];
  const lower = docs.map((d) => ({ d, title: d.title.toLowerCase(), text: d.text.toLowerCase() }));
  // Rarer words count for more: "labelling" is everywhere, "egg" is not.
  const idf = new Map(
    qt.map((t) => [t, Math.log(1 + lower.length / (1 + lower.filter((x) => x.title.includes(t) || x.text.includes(t)).length))]),
  );
  const scored = lower
    .map(({ d, title, text }) => {
      let score = 0;
      let matched = 0;
      let first: string | undefined;
      for (const t of qt) {
        const inTitle = title.includes(t);
        const count = text.split(t).length - 1;
        if (!inTitle && count === 0) continue;
        matched++;
        first ??= t;
        score += (idf.get(t) ?? 1) * ((inTitle ? 4 : 0) + Math.min(count, 3));
      }
      // A question touching more of its words beats one that hits a single word often.
      score *= 0.5 + matched / qt.length;
      return { d, score, first };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  const top = scored[0]?.score ?? 0;
  // At most two results of one kind (three near-identical machine pages is not
  // three answers), so a guide or a service page can appear beside them.
  const perType = new Map<string, number>();
  const picked = scored
    .filter((x) => x.score >= top * 0.45)
    .filter((x) => {
      const n = perType.get(x.d.type) ?? 0;
      if (n >= 2) return false;
      perType.set(x.d.type, n + 1);
      return true;
    })
    .slice(0, limit);
  return picked.map(({ d, score, first }) => ({ title: d.title, path: d.path, type: d.type, image: d.image, snippet: snippet(d.text, first), score: Math.round(score * 10) / 10 }));
}
