import Image from 'next/image';
import type { ReactNode } from 'react';
import { PlainLink as Link } from '@/lib/navigation';
import type { RichInline, RichText as RichTextDoc } from '@/lib/content/rich-text';

/**
 * Renders formatted text written in the content admin (news posts, guides).
 * Matches the look of the built-in guide blocks: same heading, list and bold
 * styles. Links to our own pages are written without a language in the admin
 * (/products/…) and get the current one here.
 */
export function href(raw: string, locale: string): string {
  if (raw.startsWith('/') && !/^\/(en|ms|zh)(\/|$)/.test(raw)) return `/${locale}${raw}`;
  // The admin's link check accepts "www.example.com" without a scheme; as a
  // relative link it would open a 404 under the current page.
  if (/^www\./i.test(raw)) return `https://${raw}`;
  return raw;
}

// http:, https:, mailto:, tel: … — anything next/link should not handle.
const SCHEME = /^[a-z][a-z\d+.-]*:/i;

/**
 * What the renderer accepts inside a paragraph or list item. Wider than
 * RichInline so it keeps working if the parser starts passing a nested list
 * inside an item, or a Lexical tab node, through as is.
 */
type InlineNode =
  | RichInline
  | { type: 'list'; ordered: boolean; items: InlineNode[][] }
  | { type: 'tab' };

const LIST_CLASS = 'pl-6 space-y-3 marker:text-[color:var(--color-signal)]';

function List({ ordered, items, locale, nested }: { ordered: boolean; items: InlineNode[][]; locale: string; nested?: boolean }) {
  const Tag = ordered ? 'ol' : 'ul';
  return (
    <Tag className={`${ordered ? 'list-decimal' : 'list-disc'} ${LIST_CLASS}${nested ? ' mt-3' : ''}`}>
      {items.map((item, j) => (
        <li key={j}>
          <Inline nodes={item} locale={locale} />
        </li>
      ))}
    </Tag>
  );
}

function Inline({ nodes, locale }: { nodes: readonly InlineNode[]; locale: string }): ReactNode {
  return nodes.map((n, i) => {
    if (n.type === 'break') return <br key={i} />;
    // A tab pasted from a spreadsheet separates words; the paragraph doesn't
    // keep whitespace, so a space is what shows.
    if (n.type === 'tab') return ' ';
    if (n.type === 'list') return <List key={i} ordered={n.ordered} items={n.items} locale={locale} nested />;
    if (n.type === 'link') {
      const target = href(n.href, locale);
      const newTab = n.newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {};
      return SCHEME.test(target) ? (
        <a key={i} href={target} {...newTab}>
          <Inline nodes={n.children} locale={locale} />
        </a>
      ) : (
        <Link key={i} href={target} {...newTab}>
          <Inline nodes={n.children} locale={locale} />
        </Link>
      );
    }
    let out: ReactNode = n.text.replace(/\t/g, ' ');
    if (n.italic) out = <em>{out}</em>;
    if (n.bold) out = <strong className="text-[color:var(--color-paper)] font-medium">{out}</strong>;
    return <span key={i}>{out}</span>;
  });
}

export function RichText({ doc, locale }: { doc: RichTextDoc; locale: string }) {
  return (
    <>
      {doc.map((node, i) => {
        switch (node.type) {
          case 'heading':
            return node.tag === 'h3' ? (
              <h3 key={i} className="font-display text-xl md:text-2xl tracking-[-0.01em] leading-[1.2] text-[color:var(--color-paper)] pt-4">
                <Inline nodes={node.children} locale={locale} />
              </h3>
            ) : (
              <h2 key={i} className="font-display text-2xl md:text-3xl tracking-[-0.02em] leading-[1.15] text-[color:var(--color-paper)] pt-6">
                <Inline nodes={node.children} locale={locale} />
              </h2>
            );
          case 'list':
            return <List key={i} ordered={node.ordered} items={node.items} locale={locale} />;
          case 'image':
            return (
              <figure key={i} className="relative aspect-[16/10] overflow-hidden border border-[color:var(--color-neutral-700)] bg-white">
                <Image
                  src={node.src}
                  alt={node.alt}
                  fill
                  sizes="(max-width: 768px) 100vw, 768px"
                  className="object-contain p-4"
                />
              </figure>
            );
          default:
            return (
              <p key={i}>
                <Inline nodes={node.children} locale={locale} />
              </p>
            );
        }
      })}
    </>
  );
}
