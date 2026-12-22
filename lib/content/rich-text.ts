/**
 * Rich text from the content admin (Payload's Lexical editor), reduced to the
 * small node set the admin allows: paragraph, h2/h3, bullet/number lists,
 * links, bold/italic text, line breaks and photos. normalizeRichText() resolves
 * everything locale- or CMS-specific up front (photo URLs, internal links), so
 * the renderer (components/content/rich-text.tsx) only deals with plain data.
 */
import { mediaAlt, mediaPath, type CmsMedia, type Locale } from './cms';

export type RichNode =
  | { type: 'paragraph'; children: RichInline[] }
  | { type: 'heading'; tag: 'h2' | 'h3'; children: RichInline[] }
  | { type: 'list'; ordered: boolean; items: RichInline[][] }
  | { type: 'image'; src: string; alt: string };

export type RichInline =
  | { type: 'text'; text: string; bold?: boolean; italic?: boolean }
  | { type: 'break' }
  | { type: 'link'; href: string; newTab: boolean; children: RichInline[] };

export type RichText = RichNode[];

type LexNode = {
  type?: string;
  tag?: string;
  listType?: string;
  text?: string;
  format?: number | string;
  children?: LexNode[];
  relationTo?: string;
  value?: unknown;
  fields?: {
    linkType?: 'custom' | 'internal';
    url?: string;
    newTab?: boolean;
    doc?: { relationTo?: string; value?: unknown } | null;
  };
};

const IS_BOLD = 1;
const IS_ITALIC = 2;

const DOC_PATH: Record<string, string> = { machines: '/products', guides: '/guides', news: '/news' };

function linkHref(fields: LexNode['fields']): string | null {
  if (!fields) return null;
  if (fields.linkType === 'internal') {
    const rel = fields.doc?.relationTo;
    const slug = (fields.doc?.value as { slug?: string } | null | undefined)?.slug;
    return rel && slug && DOC_PATH[rel] ? `${DOC_PATH[rel]}/${slug}` : null;
  }
  return fields.url?.trim() || null;
}

function inline(nodes: LexNode[] | undefined): RichInline[] {
  const out: RichInline[] = [];
  for (const n of nodes ?? []) {
    if (n.type === 'text' && typeof n.text === 'string') {
      const f = typeof n.format === 'number' ? n.format : 0;
      out.push({
        type: 'text',
        text: n.text,
        ...(f & IS_BOLD ? { bold: true } : {}),
        ...(f & IS_ITALIC ? { italic: true } : {}),
      });
    } else if (n.type === 'linebreak') {
      out.push({ type: 'break' });
    } else if (n.type === 'link' || n.type === 'autolink') {
      const href = linkHref(n.fields);
      const children = inline(n.children);
      if (href) out.push({ type: 'link', href, newTab: Boolean(n.fields?.newTab), children });
      else out.push(...children);
    } else if (n.children) {
      out.push(...inline(n.children));
    }
  }
  return out;
}

function listItems(n: LexNode): RichInline[][] {
  return (n.children ?? [])
    .filter((c) => c.type === 'listitem')
    .map((li) =>
      // A nested list inside an item is flattened into the item's text: the
      // site styles one list level only.
      inline(li.children?.flatMap((c) => (c.type === 'list' ? (c.children ?? []) : [c]))),
    );
}

/** Convert a Lexical document (`{ root: … }`) into RichText for `locale`. */
export function normalizeRichText(doc: unknown, locale: Locale): RichText | undefined {
  const root = (doc as { root?: LexNode } | null | undefined)?.root;
  if (!root?.children?.length) return undefined;
  const out: RichText = [];
  for (const n of root.children) {
    switch (n.type) {
      case 'heading': {
        const tag = n.tag === 'h3' ? 'h3' : 'h2';
        out.push({ type: 'heading', tag, children: inline(n.children) });
        break;
      }
      case 'list':
        out.push({ type: 'list', ordered: n.listType === 'number', items: listItems(n) });
        break;
      case 'upload': {
        const media = n.value as CmsMedia | undefined;
        const src = mediaPath(media);
        if (src) out.push({ type: 'image', src, alt: mediaAlt(media, locale) ?? '' });
        break;
      }
      default: {
        const children = inline(n.children);
        // Drop the empty paragraphs Lexical leaves between blocks.
        if (children.some((c) => c.type !== 'text' || c.text.trim() !== '')) {
          out.push({ type: 'paragraph', children });
        }
      }
    }
  }
  return out.length ? out : undefined;
}

/** Plain text of the first paragraphs — for places that need a string. */
export function richTextToParagraphs(rich: RichText | undefined): string[] {
  const text = (xs: RichInline[]): string =>
    xs.map((x) => (x.type === 'text' ? x.text : x.type === 'link' ? text(x.children) : '\n')).join('');
  return (rich ?? [])
    .filter((n): n is Extract<RichNode, { type: 'paragraph' }> => n.type === 'paragraph')
    .map((n) => text(n.children).trim())
    .filter(Boolean);
}

/** All the text of a rich-text document as plain lines (headings, paragraphs, list items). */
export function richTextToPlain(rich: RichText | undefined): string {
  const inline = (xs: RichInline[]): string =>
    xs.map((x) => (x.type === 'text' ? x.text : x.type === 'link' ? inline(x.children) : ' ')).join('');
  return (rich ?? [])
    .map((n) => {
      if (n.type === 'list') return n.items.map((i) => `- ${inline(i).trim()}`).join('\n');
      if (n.type === 'image') return n.alt;
      return inline(n.children).trim();
    })
    .filter(Boolean)
    .join('\n');
}
