/**
 * A per-language memo of the site's passages.
 *
 * lib/site-search.ts caches its search index per `passages` array (a WeakMap),
 * so it only helps if every request is handed the *same* array. getKnowledge is
 * cached by Next, but a cached function may hand back a fresh copy each call, so
 * the old code rebuilt the passages (and thereby the index) on every question.
 * This store keeps one array per language, rebuilt only when the site text
 * changes or the entry gets old.
 *
 * Pure: the data source and the clock are injected, so scripts can test it.
 */
import type { KnowledgeDoc, KnowledgeLocale } from '@/lib/knowledge-build';
import type { Passage } from '@/lib/passages';

type Entry = { docs: KnowledgeDoc[]; signature: string | null; at: number; passages: Passage[] };

/** A short fingerprint of the documents' text: equal text, equal fingerprint. */
function signatureOf(docs: KnowledgeDoc[]): string {
  let h = 0x811c9dc5;
  let n = 0;
  for (const d of docs) {
    for (const s of [d.id, d.path, d.title, d.text]) {
      for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
      }
      h ^= 0x1f;
      h = Math.imul(h, 0x01000193);
      n += s.length;
    }
  }
  return `${docs.length}:${n}:${(h >>> 0).toString(36)}`;
}

export function createPassageStore(deps: {
  getKnowledge: (l: KnowledgeLocale) => Promise<KnowledgeDoc[]>;
  toPassages: (docs: KnowledgeDoc[]) => Passage[];
  now?: () => number;
  /** How long a built array is reused, in ms. Default one minute. */
  ttlMs?: number;
}): { getPassages(l: KnowledgeLocale): Promise<Passage[]> } {
  const now = deps.now ?? Date.now;
  const ttl = deps.ttlMs ?? 60_000;
  const entries = new Map<KnowledgeLocale, Entry>();

  return {
    async getPassages(l) {
      const docs = await deps.getKnowledge(l);
      const e = entries.get(l);
      const t = now();
      if (e && t - e.at < ttl) {
        if (e.docs === docs) return e.passages;
        // Not the same object: a cache that serialises its values returns a new copy
        // on every call. Same text is still the same site, so keep the array.
        e.signature ??= signatureOf(e.docs);
        if (e.signature === signatureOf(docs)) return e.passages;
      }
      const passages = deps.toPassages(docs);
      entries.set(l, { docs, signature: null, at: t, passages });
      return passages;
    },
  };
}
