'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { BookOpen, Building2, CircleHelp, Cog, FileText, Newspaper, Send, Sparkles, X, type LucideIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { PlainLink as Link } from '@/lib/navigation';
import { WhatsAppCta } from '@/components/forms/whatsapp-cta';
import { ChatText } from '@/components/forms/chat-text';

/**
 * Auraplex FAQ Chat — floating support widget.
 *
 * Style contract:
 *   · Cerulean signal (--color-signal) as the ONE accent — same rule as Machine Finder.
 *   · Neutral-800/700 surfaces, paper text — same rule as the rest of the site.
 *   · Composer field carries the same focus underline + glow (chat-composer* classes
 *     already live in styles/motion/chat.css; if this widget is used on a page where
 *     that stylesheet isn't loaded, the fallback still reads correctly).
 *   · Entrance animation is a one-shot CSS keyframe on the panel — no motion lib.
 *
 * Placement:
 *   Mount ONCE in app/[locale]/layout.tsx after <StickyCta />.
 *   - Desktop (md+): the FAB sits at bottom-44 (lg:bottom-48) / right-6 — the
 *     THIRD tier of the bottom-right stack, above WhatsAppButton (bottom-6) and
 *     above StickyCta (bottom-24 / lg:bottom-28 lg:right-10). The original
 *     draft of this file placed the FAB at bottom-24 believing StickyCta sat
 *     lower; that put the cerulean FAB directly on top of the cerulean "Get a
 *     quote" pill. Keep this above StickyCta if either component moves.
 *   - From sm (640px) the WhatsApp button shows its label and is ~148px wide, so
 *     the FAB moves to right-[11.5rem] there; below sm WhatsApp is icon-only and
 *     the FAB sits at right-24.
 *   - Mobile (<md): StickyCta is hidden and the FAB stacks HORIZONTALLY with
 *     WhatsApp at bottom-6, sitting at right-24 (≈72px to the left of WhatsApp
 *     at right-6). Stacking vertically on a 375-wide viewport put the FAB in
 *     the mid-viewport region where it reliably overlapped the product-page
 *     heading. The open panel still docks at bottom-6 right-6 so it anchors to
 *     the bottom edge instead of floating in the middle.
 *
 * Backend:
 *   POSTs to this site's own /api/ai/chat, which screens the question, calls
 *   the AI service, and checks the answer against the website's text before
 *   returning it (guardrails: lib/ai-guardrails.ts). Auto-detects locale from
 *   next-intl (en | ms | zh). Session id persisted in localStorage.
 *
 * i18n:
 *   Reads strings from messages/{en,ms,zh}.json under the `faqChat` key.
 *   See the JSON patch below the component.
 */

/** A page on this site that matches the visitor's question (from /api/site-search). */
type Related = { title: string; path: string; type?: string; image?: string };

type Msg = {
  role: 'user' | 'bot' | 'error';
  content: string;
  /** Pages of this site that best match the question, shown under the answer. */
  related?: Related[];
  /** The visitor question this message answers — pre-fills the WhatsApp message. */
  question?: string;
  /** The AI had no answer: the pages shown are the closest the site has, not a match. */
  unknown?: boolean;
};

/** Pages without a picture get an icon for their kind, so every card has a thumbnail. */
const TYPE_ICON: Record<string, LucideIcon> = {
  faq: CircleHelp,
  machine: Cog,
  guide: BookOpen,
  news: Newspaper,
  company: Building2,
  page: FileText,
};

/**
 * The pages on this site that best match `question`. Never throws: if the search
 * is unavailable the answer simply has no links, and the WhatsApp button is
 * still there.
 */
async function findRelated(question: string, locale: string): Promise<Related[]> {
  try {
    const res = await fetch(`/api/site-search?q=${encodeURIComponent(question)}&locale=${locale}`);
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: Related[] };
    return (data.results ?? []).slice(0, 3);
  } catch {
    return [];
  }
}

export function AuraplexFaqChat() {
  const t = useTranslations('faqChat');
  const locale = useLocale(); // 'en' | 'ms' | 'zh'

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  /** The last question asked, so a failed request can be retried in one tap. */
  const lastQuestion = useRef('');
  // Lazy initialiser rather than a restore-in-useEffect: this repo's
  // react-hooks/set-state-in-effect rule (correctly) rejects the latter, and
  // sessionId is never rendered, so reading it during the first render cannot
  // cause a hydration mismatch.
  const [sessionId, setSessionId] = useState<string | null>(() =>
    typeof window === 'undefined'
      ? null
      : window.localStorage.getItem('auraplex-faq-session'),
  );
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Persist session
  useEffect(() => {
    if (sessionId) localStorage.setItem('auraplex-faq-session', sessionId);
  }, [sessionId]);

  // Autoscroll on new messages / typing state
  useEffect(() => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, busy]);

  // Focus input on open
  useEffect(() => {
    if (open) {
      // Slight delay for the panel entrance animation
      const t = setTimeout(() => inputRef.current?.focus(), 200);
      return () => clearTimeout(t);
    }
  }, [open]);

  /** Send the typed question, or `question` when a suggestion chip was tapped. */
  async function send(question?: string, opts: { again?: boolean } = {}) {
    const text = (question ?? input).trim();
    if (!text || busy) return;

    // A retry replaces the failure notice instead of repeating the question.
    setMessages((m) =>
      opts.again ? m.slice(0, -1) : [...m, { role: 'user', content: text }],
    );
    setInput('');
    setBusy(true);
    lastQuestion.current = text;

    // Look the question up in the site's own content at the same time, so
    // every reply — including an error — can carry links to the right pages.
    const relatedPromise = findRelated(text, locale);
    let reply: Pick<Msg, 'role' | 'content' | 'unknown'>;

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: text,
          session_id: sessionId,
          locale,
        }),
      });

      if (res.status === 429) {
        reply = { role: 'error', content: t('errorRateLimit') };
      } else if (!res.ok) {
        reply = { role: 'error', content: t('errorGeneric') };
      } else {
        const data = await res.json();
        if (data.session_id) setSessionId(data.session_id);
        reply = { role: 'bot', content: data.answer, unknown: data.unknown === true };
      }
    } catch {
      reply = { role: 'error', content: t('errorConnection') };
    }

    const related = await relatedPromise;
    setMessages((m) => [...m, { ...reply, related, question: text }]);
    setBusy(false);
    inputRef.current?.focus();
  }

  // Tappable questions: the starters before the first question, then follow-ups
  // not yet asked. They only ever offer things the site can answer.
  const asked = new Set(messages.filter((m) => m.role === 'user').map((m) => m.content.trim().toLowerCase()));
  const pool = (messages.length <= 1 ? t.raw('starters') : t.raw('followUps')) as string[];
  const suggestions = open && messages.length > 0
    ? pool.filter((q) => !asked.has(q.trim().toLowerCase())).slice(0, messages.length <= 1 ? 4 : 3)
    : [];

  // Open + seed the welcome message. Seeding here rather than in an effect
  // keeps the same behaviour (welcome appears on first open, and only once)
  // while satisfying react-hooks/set-state-in-effect.
  function openPanel() {
    setOpen(true);
    setMessages((m) => (m.length ? m : [{ role: 'bot', content: t('welcome') }]));
  }

  function onKey(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  return (
    <>
      {/* FAB.
          Mobile (<md): sits horizontally next to WhatsApp at bottom-6 right-24.
          Desktop (md+): third tier of the bottom-right stack, above
          WhatsAppButton (bottom-6) AND above StickyCta (bottom-24 / lg:bottom-28). */}
      {!open && (
        <button
          type="button"
          onClick={openPanel}
          aria-label={t('openAria')}
          className="fixed bottom-6 right-24 sm:right-[11.5rem] z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[color:var(--color-signal)] text-[color:var(--color-ink)] shadow-2xl transition-transform hover:scale-105 hover:bg-[color:var(--color-signal-bright)] md:bottom-44 md:right-6 lg:bottom-48"
        >
          {/* An AI sparkle with an "AI" tag — distinct from WhatsApp's speech bubble. */}
          <Sparkles className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-1 rounded-full bg-[color:var(--color-ink)] px-1.5 py-[3px] font-mono text-[9px] font-bold leading-none text-[color:var(--color-signal-bright)] ring-2 ring-[color:var(--color-signal)]"
          >
            AI
          </span>
        </button>
      )}

      {/* Panel — on mobile docks at bottom-6 so it grows upward from the FAB's
          mobile position; on md+ it opens at the FAB's desktop position. */}
      {open && (
        <div
          role="dialog"
          aria-label={t('title')}
          className="faq-chat-panel fixed bottom-6 right-6 z-40 flex h-[600px] max-h-[calc(100dvh-7rem)] w-[400px] max-w-[calc(100vw-48px)] flex-col overflow-hidden border border-[color:var(--color-neutral-700)] bg-[color:var(--color-neutral-800)] shadow-2xl md:bottom-44 md:max-h-[calc(100dvh-220px)] lg:bottom-48"
          style={
            {
              // subtle grid backdrop, echoing the machine-finder page
              backgroundImage: `linear-gradient(color-mix(in oklab, var(--color-signal) 20%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in oklab, var(--color-signal) 20%, transparent) 1px, transparent 1px)`,
              backgroundSize: '32px 32px',
              backgroundBlendMode: 'multiply',
            } as CSSProperties
          }
        >
          {/* Header */}
          <div className="relative flex items-center justify-between border-b border-[color:var(--color-neutral-700)] bg-[color:var(--color-ink)] px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[color:var(--color-signal)] text-[color:var(--color-ink)]"
                aria-hidden
              >
                <Sparkles className="h-4 w-4" strokeWidth={1.75} />
              </span>
              <div>
                <div className="font-mono text-[11px] uppercase tracking-[0.25em] text-[color:var(--color-paper)]">
                  {t('title')}
                </div>
                <div className="mt-0.5 font-mono text-[11px] uppercase tracking-[0.2em] text-[color:var(--color-steel)]">
                  {t('subtitle')}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t('closeAria')}
              className="p-1 text-[color:var(--color-steel)] transition-colors hover:text-[color:var(--color-signal)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            role="log"
            aria-live="polite"
            aria-atomic="false"
            className="relative flex-1 space-y-4 overflow-y-auto p-4" data-lenis-prevent
          >
            {messages.map((m, i) => (
              <MessageBubble
                key={i}
                msg={m}
                onRetry={
                  m.role === 'error' && i === messages.length - 1 && !busy
                    ? () => void send(lastQuestion.current, { again: true })
                    : undefined
                }
              />
            ))}
            {!busy && (
              <Suggestions
                questions={suggestions}
                onPick={(q) => void send(q)}
                label={t('suggested')}
              />
            )}
            {busy && (
              <div className="max-w-[85%]">
                <div className="mb-1.5 font-mono text-[11px] uppercase tracking-[0.25em] text-[color:var(--color-steel)]">
                  {t('assistantLabel')}
                </div>
                <div className="inline-block border border-[color:var(--color-neutral-700)] bg-[color:var(--color-neutral-800)] p-3">
                  <div className="flex items-center gap-1.5" aria-label={t('thinking')}>
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        className="chat-dot inline-block h-1.5 w-1.5 rounded-full bg-[color:var(--color-signal)]"
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Composer */}
          <div className="relative flex items-end gap-2 border-t border-[color:var(--color-neutral-700)] bg-[color:var(--color-ink)] p-3">
            <div className="chat-composer relative flex-1">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKey}
                rows={1}
                placeholder={t('placeholder')}
                aria-label={t('placeholder')}
                aria-keyshortcuts="Enter"
                disabled={busy}
                maxLength={500}
                className="chat-composer__field w-full resize-none bg-transparent py-2 pr-2 font-body text-sm text-[color:var(--color-paper)] outline-none placeholder:text-[color:var(--color-neutral-400)] disabled:opacity-50"
              />
              <div className="absolute inset-x-0 bottom-0 h-px bg-[color:var(--color-neutral-700)]" />
              <div
                className="chat-composer__rule absolute inset-x-0 bottom-0 h-px bg-[color:var(--color-signal)]"
                aria-hidden
              />
              <div
                className="chat-composer__glow pointer-events-none absolute inset-x-0 -bottom-2 h-3 bg-[color:var(--color-signal)] blur-md"
                aria-hidden
              />
            </div>
            <button
              type="button"
              onClick={() => void send()}
              disabled={busy || !input.trim()}
              aria-label={t('send')}
              className="flex h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 shrink-0 items-center justify-center border border-[color:var(--color-signal)] bg-[color:var(--color-signal)]/10 text-[color:var(--color-signal)] transition-colors hover:bg-[color:var(--color-signal)] hover:text-[color:var(--color-ink)] disabled:cursor-not-allowed disabled:opacity-30"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function TypeIcon({ type }: { type?: string }) {
  const Icon = TYPE_ICON[type ?? 'page'] ?? FileText;
  return (
    <span
      aria-hidden="true"
      className="flex h-11 w-11 shrink-0 items-center justify-center border border-[color:var(--color-neutral-700)] bg-[color:var(--color-ink)] text-[color:var(--color-signal)]"
    >
      <Icon className="h-5 w-5" strokeWidth={1.5} />
    </span>
  );
}

function Suggestions({
  questions,
  onPick,
  label,
}: {
  questions: string[];
  onPick: (q: string) => void;
  label: string;
}) {
  if (questions.length === 0) return null;
  return (
    <div>
      <div className="mb-2 font-mono text-[11px] uppercase tracking-[0.25em] text-[color:var(--color-steel)]">
        {label}
      </div>
      <div className="flex flex-wrap gap-2">
        {questions.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => onPick(q)}
            className="border border-[color:var(--color-signal)]/40 bg-[color:var(--color-signal)]/5 px-3 py-1.5 text-left text-xs leading-snug text-[color:var(--color-paper)] transition-colors hover:border-[color:var(--color-signal)] hover:bg-[color:var(--color-signal)]/15"
          >
            {q}
          </button>
        ))}
      </div>
    </div>
  );
}

function MessageBubble({ msg, onRetry }: { msg: Msg; onRetry?: () => void }) {
  const t = useTranslations('faqChat');
  const isUser = msg.role === 'user';
  const isError = msg.role === 'error';

  return (
    <div className={isUser ? 'text-right' : ''}>
      <div className="mb-1.5 font-mono text-[11px] uppercase tracking-[0.25em] text-[color:var(--color-steel)]">
        {isUser ? t('userLabel') : t('assistantLabel')}
      </div>
      <div
        className={`inline-block max-w-[85%] border p-3 text-left ${
          isUser
            ? 'border-[color:var(--color-signal)]/30 bg-[color:var(--color-signal)]/10'
            : isError
              ? 'border-red-500/40 bg-red-500/10 text-red-300'
              : 'border-[color:var(--color-neutral-700)] bg-[color:var(--color-neutral-800)]'
        }`}
      >
        <div className="text-sm leading-relaxed text-[color:var(--color-paper)]">
          {isUser ? <span className="whitespace-pre-wrap">{msg.content}</span> : <ChatText text={msg.content} />}
        </div>
        {!isUser && (
          <div className="mt-3 space-y-3 border-t border-[color:var(--color-neutral-700)] pt-3">
            {msg.related && msg.related.length > 0 && (
              <div>
                <div className="mb-1.5 font-mono text-[11px] uppercase tracking-[0.2em] text-[color:var(--color-steel)]">
                  {msg.unknown ? t('relatedClosest') : t('related')}
                </div>
                <ul className="space-y-2">
                  {msg.related.map((r) => (
                    <li key={r.path}>
                      <Link
                        href={r.path}
                        className="group flex items-center gap-3 text-sm text-[color:var(--color-signal-bright)]"
                      >
                        {r.image ? (
                          // A small picture makes a machine easy to recognise at a glance.
                          <span className="relative h-11 w-11 shrink-0 overflow-hidden border border-[color:var(--color-neutral-700)] bg-white">
                            <Image src={r.image} alt="" fill sizes="44px" className="object-contain p-0.5" />
                          </span>
                        ) : (
                          <TypeIcon type={r.type} />
                        )}
                        <span className="underline-offset-4 group-hover:underline">{r.title} →</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {isError && onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="mr-2 inline-flex items-center border border-[color:var(--color-signal)] px-3.5 py-2 pointer-coarse:py-3 font-mono text-[11px] uppercase tracking-[0.12em] text-[color:var(--color-signal-bright)] transition-colors hover:bg-[color:var(--color-signal)] hover:text-[color:var(--color-ink)]"
              >
                {t('retry')}
              </button>
            )}
            <WhatsAppCta question={msg.question} />
          </div>
        )}
      </div>
    </div>
  );
}
