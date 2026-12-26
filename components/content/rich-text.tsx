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
  return raw;
}

function Inline({ nodes, locale }: { nodes: RichInline[]; locale: string }): ReactNode {
  return nodes.map((n, i) => {
    if (n.type === 'break') return <br key={i} />;
    if (n.type === 'link') {
      const target = href(n.href, locale);
      const external = /^https?:\/\//.test(target);
      return external ? (
        <a key={i} href={target} {...(n.newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
          <Inline nodes={n.children} locale={locale} />
        </a>
      ) : (
        <Link key={i} href={target}>
          <Inline nodes={n.children} locale={locale} />
        </Link>
      );
    }
    let out: ReactNode = n.text;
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
          case 'list': {
            const List = node.ordered ? 'ol' : 'ul';
            return (
              <List
                key={i}
                className={`${node.ordered ? 'list-decimal' : 'list-disc'} pl-6 space-y-3 marker:text-[color:var(--color-signal)]`}
              >
                {node.items.map((item, j) => (
                  <li key={j}>
                    <Inline nodes={item} locale={locale} />
                  </li>
                ))}
              </List>
            );
          }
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
