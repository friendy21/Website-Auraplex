import type { ReactNode } from 'react';

/**
 * Tidies an AI reply for display. The language model sometimes writes its
 * working into the answer — "**Reasoning**: …", "**Next question**: …" — and
 * Markdown such as **bold**, which a chat bubble shows as raw asterisks. This
 * drops those scaffolding labels (keeping what follows), turns **bold** into
 * bold, and keeps paragraphs and simple lists readable.
 */
const SCAFFOLD_LABEL =
  /^\s*[*_]{0,2}(?:reasoning|next question|follow-?up question|penaakulan|soalan seterusnya|推理|下一个问题|后续问题)[*_]{0,2}\s*[:：]\s*[*_]{0,2}\s*/i;

function bold(line: string): ReactNode[] {
  return line
    .split(/(\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((part, i) => {
      const m = part.match(/^\*\*([^*]+)\*\*$/);
      // Any stray single asterisks or underscores used as emphasis are dropped.
      return m ? <strong key={i}>{m[1]}</strong> : part.replace(/(^|\s)[*_]{1,2}(?=\S)|(?<=\S)[*_]{1,2}(?=\s|$)/g, '$1');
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
