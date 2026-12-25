import type { MouseEvent, ReactNode } from 'react';
import { PlainLink } from '@/lib/navigation';
import { linkifyParts } from '@/lib/contact-patterns';
// The tiny pure module, not the whole guard: this file ships to the browser.
import { stripScaffolding } from '@/lib/ai-scaffolding';

/**
 * Tidies an AI reply for display. The language model sometimes writes its
 * working into the answer ("**Reasoning**: …", "**Next question**: …") and
 * Markdown such as **bold**, which a chat bubble shows as raw asterisks.
 * `stripScaffolding` drops those labels (keeping what follows); this turns
 * **bold** into bold, "#" headings into bold lines, and keeps paragraphs and
 * simple lists readable.
 */

const LINK_CLASS =
  'text-[color:var(--color-signal-bright)] underline decoration-[color:var(--color-signal)]/50 underline-offset-2 hover:text-[color:var(--color-paper)]';

/** Called when a link to one of our own pages is activated (the floating chat closes its panel on a phone). */
type OnNavigate = (e: MouseEvent<HTMLAnchorElement>) => void;

/** Emails, phone numbers and links to our own pages become tappable; nothing else does. */
function linked(text: string, key: number, onNavigate?: OnNavigate): ReactNode[] {
  return linkifyParts(text).map((p, i) => {
    if (p.kind === 'text' || !p.href) return p.text;
    // Our own pages go through the router, so the conversation is not lost.
    if (p.href.startsWith('/')) {
      return (
        <PlainLink key={`${key}-${i}`} href={p.href} className={LINK_CLASS} onClick={onNavigate}>
          {p.text}
        </PlainLink>
      );
    }
    const outside = /^https?:/.test(p.href);
    return (
      <a
        key={`${key}-${i}`}
        href={p.href}
        // A phone number must not break at its hyphens ("+60-" / "3-8940-7709").
        className={p.kind === 'phone' ? `${LINK_CLASS} whitespace-nowrap` : LINK_CLASS}
        {...(outside ? { target: '_blank', rel: 'noreferrer' } : {})}
      >
        {p.text}
      </a>
    );
  });
}

function bold(line: string, onNavigate?: OnNavigate): ReactNode[] {
  return line
    .split(/(\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((part, i) => {
      const m = part.match(/^\*\*([^*]+)\*\*$/);
      // Any stray single asterisks or underscores used as emphasis are dropped.
      return m ? <strong key={i}>{m[1]}</strong> : linked(part.replace(/(^|\s)[*_]{1,2}(?=\S)|(?<=\S)[*_]{1,2}(?=\s|$)/g, '$1'), i, onNavigate);
    });
}

/** One line of a paragraph: a "# heading" becomes bold, a "- item" becomes a bullet. */
function renderLine(line: string, onNavigate?: OnNavigate): ReactNode[] {
  const heading = line.match(/^\s*#{1,6}\s+(.+)$/);
  if (heading) return [<strong key="h">{heading[1].replace(/\*\*/g, '')}</strong>];
  return bold(line.replace(/^\s*[-*]\s+/, '• '), onNavigate);
}

export function ChatText({ text, onNavigate }: { text: string; onNavigate?: OnNavigate }) {
  // Defensive: a reply that is not a string must not take the page down.
  const source = typeof text === 'string' ? text : '';
  const paragraphs = stripScaffolding(source)
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="space-y-3">
      {paragraphs.map((p, i) => {
        const lines = p.split('\n');
        return (
          <p key={i}>
            {lines.map((line, j) => (
              <span key={j}>
                {j > 0 && <br />}
                {renderLine(line, onNavigate)}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}
