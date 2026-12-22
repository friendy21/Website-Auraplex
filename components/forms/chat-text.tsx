import type { ReactNode } from 'react';
import { PlainLink } from '@/lib/navigation';
import { linkifyParts } from '@/lib/contact-patterns';

/**
 * Tidies an AI reply for display. The language model sometimes writes its
 * working into the answer — "**Reasoning**: …", "**Next question**: …" — and
 * Markdown such as **bold**, which a chat bubble shows as raw asterisks. This
 * drops those scaffolding labels (keeping what follows), turns **bold** into
 * bold, and keeps paragraphs and simple lists readable.
 */
const SCAFFOLD_LABEL =
  /^\s*[*_]{0,2}(?:reasoning|next question|follow-?up question|penaakulan|soalan seterusnya|推理|下一个问题|后续问题)[*_]{0,2}\s*[:：]\s*[*_]{0,2}\s*/i;

const LINK_CLASS =
  'text-[color:var(--color-signal-bright)] underline decoration-[color:var(--color-signal)]/50 underline-offset-2 hover:text-[color:var(--color-paper)]';

/** Emails, phone numbers and links to our own pages become tappable; nothing else does. */
function linked(text: string, key: number): ReactNode[] {
  return linkifyParts(text).map((p, i) => {
    if (p.kind === 'text' || !p.href) return p.text;
    // Our own pages go through the router, so the conversation is not lost.
    if (p.href.startsWith('/')) {
      return (
        <PlainLink key={`${key}-${i}`} href={p.href} className={LINK_CLASS}>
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

function bold(line: string): ReactNode[] {
  return line
    .split(/(\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((part, i) => {
      const m = part.match(/^\*\*([^*]+)\*\*$/);
      // Any stray single asterisks or underscores used as emphasis are dropped.
      return m ? <strong key={i}>{m[1]}</strong> : linked(part.replace(/(^|\s)[*_]{1,2}(?=\S)|(?<=\S)[*_]{1,2}(?=\s|$)/g, '$1'), i);
    });
}

export function ChatText({ text }: { text: string }) {
  const paragraphs = text
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((p) => p.replace(SCAFFOLD_LABEL, '').trim())
    .filter(Boolean);

  return (
    <div className="space-y-3">
      {paragraphs.map((p, i) => {
        const lines = p.split('\n').map((l) => l.replace(SCAFFOLD_LABEL, ''));
        return (
          <p key={i}>
            {lines.map((line, j) => (
              <span key={j}>
                {j > 0 && <br />}
                {bold(line.replace(/^\s*[-*]\s+/, '• '))}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}
