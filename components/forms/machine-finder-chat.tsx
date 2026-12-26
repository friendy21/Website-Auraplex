'use client';

import { useEffect, useRef, useState } from 'react';
import { PlainLink as Link } from '@/lib/navigation';
import { ArrowRight, RotateCcw, Send, Sparkles } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import {
  machineFinderRecommend,
  recordMachineFinderLead,
} from '@/actions/machine-finder';
import { Button } from '@/components/primitives/button';
import { WhatsAppGlyph } from '@/components/forms/whatsapp-cta';
import { ChatText } from '@/components/forms/chat-text';
import { finderStrings, type FinderStrings } from '@/components/forms/machine-finder-chat-strings';
import { cutText, whatsappLink } from '@/lib/utils';

type Msg = {
  role: 'user' | 'assistant';
  content: string;
  /** A failure notice shown as an assistant bubble: never sent back to the AI, and offers a retry. */
  error?: boolean;
  /** Language of an assistant reply (the visitor's own, which can differ from the page's). */
  lang?: string;
  /** The machine this reply recommended, so its WhatsApp message can name it. */
  machine?: string;
};
type Confidence = 'high' | 'medium' | 'low';
type Recommendation = {
  slug: string;
  name: string;
  reasons: string[];
  confidence?: Confidence;
  /** Who wrote the reply: the language model or the site's own rules. */
  source?: 'model' | 'rules';
};

/** What the input accepts (the server screens the same length). */
const MAX_CHARS = 500;
/** The counter appears once the visitor is close to the limit. */
const COUNTER_FROM = 400;
/**
 * A Server Action cannot be cancelled from the browser, so the page stops
 * waiting after this long and offers a retry. The server's own limit is 25 s
 * for the model plus a moment for the rules.
 */
const CLIENT_TIMEOUT_MS = 35_000;
/** After this long the thinking indicator says it is still working. */
const SLOW_AFTER_MS = 8_000;

/**
 * Chat UI for the Machine Finder.
 *
 *   - Assistant bubble enters with clip-path mask wipe (top → bottom)
 *   - User bubble slides in from the right (springy)
 *   - While waiting, three signal dots bounce in stagger above the bubble
 *   - Input has cerulean focus underline + glow halo on focus
 *   - Enter to send · Shift+Enter for newline (never while an IME is composing)
 *
 * The reply comes from the server action, which uses the self-hosted
 * /recommend model when it behaves and the site's own rules when it does not,
 * so a failure here is rare: it shows a retry and a WhatsApp button, never an
 * empty bubble. The textarea is never disabled while waiting (that would close
 * a phone's keyboard); sending is blocked by a ref instead.
 */
/** Machines the recommender may point to, already in the page language. */
export type FinderMachine = { slug: string; name: string };

export function MachineFinderChat({ machines }: { machines: FinderMachine[] }) {
  const t = useTranslations('forms');
  const locale = useLocale() as 'en' | 'ms' | 'zh';
  const strings = finderStrings(locale);
  const starters = t.raw('machineFinderStarters') as string[];

  const welcome: Msg = { role: 'assistant', content: t('machineFinderWelcome') };
  const [messages, setMessages] = useState<Msg[]>([welcome]);
  const [input, setInput] = useState('');
  const [pending, setPending] = useState(false);
  const [slow, setSlow] = useState(false);
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  /** True from send to answer: stops a double send without disabling the textarea. */
  const busy = useRef(false);
  /** Bumped by every request and by Start over, so a late answer to an old request is ignored. */
  const requestId = useRef(0);
  /** The textarea had focus when the question was sent: give it back afterwards. */
  const refocus = useRef(false);

  const [seedCount] = useState(() => messages.length);

  useEffect(() => {
    const box = scrollRef.current;
    if (!box) return;
    // A new answer is read from its first line (the recommendation card sits right below it);
    // the visitor's own message and the thinking dots stay pinned to the bottom.
    const last = box.querySelector<HTMLElement>('[data-last-bubble="true"]');
    if (last && last.dataset.role === 'assistant' && last.dataset.pending !== 'true') {
      box.scrollTop = Math.max(0, last.offsetTop - 8);
    } else {
      box.scrollTop = box.scrollHeight;
    }
  }, [messages, recommendation, pending, slow]);

  // The textarea grows with what is typed, up to a limit, and shrinks back after sending.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  // After an answer the cursor goes back to the textarea if it was there, so the phone keyboard stays open.
  useEffect(() => {
    if (!pending && refocus.current) {
      refocus.current = false;
      inputRef.current?.focus({ preventScroll: true });
    }
  }, [pending]);

  useEffect(() => {
    if (!pending) return;
    const id = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(id);
  }, [pending]);

  function send(override?: string) {
    const text = (override ?? input).trim();
    if (!text || busy.current) return;
    refocus.current = typeof document !== 'undefined' && document.activeElement === inputRef.current;
    setInput('');
    void run([...messages, { role: 'user', content: text.slice(0, MAX_CHARS) }]);
  }

  /** Re-send the last question after a failure, without retyping it. */
  function retry() {
    if (busy.current) return;
    const last = messages[messages.length - 1];
    if (!last?.error) return;
    refocus.current = false;
    void run(messages.slice(0, -1));
  }

  /** A new conversation: forgets the answer in flight, the recommendation and the draft. */
  function startOver() {
    requestId.current += 1;
    busy.current = false;
    refocus.current = false;
    setPending(false);
    setSlow(false);
    setRecommendation(null);
    setInput('');
    setMessages([welcome]);
    inputRef.current?.focus({ preventScroll: true });
  }

  /** Ask the AI about `history` (which ends with the visitor's latest message). */
  async function run(history: Msg[]) {
    const id = ++requestId.current;
    busy.current = true;
    const fail = (text: string) => setMessages([...history, { role: 'assistant', content: text, error: true }]);

    // Add an empty assistant bubble immediately so the ThinkingDots render
    // in place of the incoming reply (matches the old streaming UX).
    setMessages([...history, { role: 'assistant', content: '' }]);
    setPending(true);

    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<'timeout'>((resolve) => {
        timer = setTimeout(() => resolve('timeout'), CLIENT_TIMEOUT_MS);
      });
      const result = await Promise.race([
        machineFinderRecommend(
          // Only real turns go to the backend: not the seeded welcome, and not
          // our own error notices.
          history.filter((m, i) => !m.error && (i > 0 || m.role === 'user')).map(({ role, content }) => ({ role, content })),
          locale,
        ),
        timeout,
      ]);
      if (id !== requestId.current) return; // Start over, or a newer question, took its place.

      if (result === 'timeout') {
        fail(strings.timeout);
        return;
      }
      if (!result.ok) {
        fail(t(result.reason === 'rate_limited' ? 'machineFinderRateLimited' : 'machineFinderError'));
        return;
      }

      // If the model produced only a recommendation (empty reply), synthesize
      // a short intro line so the transcript reads naturally. The server fills
      // the reply in every case; this is the client-side safety net.
      const replyText = result.reply.trim() || (result.recommendation ? t('machineFinderRecommendationIntro') : '');
      if (!replyText) {
        fail(t('machineFinderError'));
        return;
      }

      const machine = result.recommendation
        ? (machines.find((m) => m.slug === result.recommendation?.recommendedSlug) ?? null)
        : null;
      setMessages([...history, { role: 'assistant', content: replyText, lang: result.lang, machine: machine?.name }]);

      // The latest answer says nothing in the catalogue fits: an earlier
      // recommendation card under it would contradict that.
      if (result.noMatch && !machine) setRecommendation(null);

      if (machine && result.recommendation) {
        setRecommendation({
          slug: machine.slug,
          name: machine.name,
          reasons: result.recommendation.reasons,
          confidence: result.recommendation.confidence,
          source: result.source,
        });
        void recordMachineFinderLead({
          recommendedSlug: machine.slug,
          locale,
          transcript: [
            ...history.filter((m) => !m.error).map(({ role, content }) => ({ role, content })),
            { role: 'assistant', content: replyText },
          ],
        });
      }
    } catch {
      if (id === requestId.current) fail(t('machineFinderError'));
    } finally {
      if (timer) clearTimeout(timer);
      if (id === requestId.current) {
        busy.current = false;
        setPending(false);
        setSlow(false);
      }
    }
  }

  const lastMessage = messages[messages.length - 1];

  return (
    <div className="flex flex-col h-[70svh] border border-[color:var(--color-neutral-700)] bg-[color:var(--color-neutral-800)]/40 relative overflow-hidden">
      <div
        className="absolute inset-0 opacity-[0.04] pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(color-mix(in oklab, var(--color-signal) 30%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in oklab, var(--color-signal) 30%, transparent) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }}
        aria-hidden
      />
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 md:p-8 space-y-6 relative" data-lenis-prevent
      >
        {/* Only the conversation is announced; the buttons below are not part of the live region. */}
        <div
          role="log"
          aria-live="polite"
          aria-atomic="false"
          aria-label={t('machineFinderAiLabel')}
          className="space-y-6"
        >
          {messages.map((m, i) => (
            <MessageBubble
              key={i}
              role={m.role}
              content={m.content}
              lang={m.lang}
              isLast={i === messages.length - 1}
              pending={pending && i === messages.length - 1}
              slow={slow}
              strings={strings}
              animateIn={i >= seedCount}
              error={m.error}
              onRetry={m.error && i === messages.length - 1 ? retry : undefined}
              summary={requirements(messages.slice(0, i))}
              machine={m.machine}
            />
          ))}
        </div>

        {/* After a question from the AI: a way out of an endless interview.
            "Not sure" asks it to suggest the closest machine from what it knows. */}
        {!pending &&
          !recommendation &&
          messages.length > 2 &&
          lastMessage.role === 'assistant' &&
          !lastMessage.error && (
            <div>
              <button
                type="button"
                onClick={() => send(t('machineFinderNotSureMessage'))}
                className="border border-[color:var(--color-signal)]/40 bg-[color:var(--color-signal)]/5 px-3.5 py-2 pointer-coarse:py-3 text-left text-xs leading-snug text-[color:var(--color-paper)] transition-colors hover:border-[color:var(--color-signal)] hover:bg-[color:var(--color-signal)]/15"
              >
                {t('machineFinderNotSure')}
              </button>
            </div>
          )}

        {messages.length === 1 && !pending && starters.length > 0 && (
          <div className="pt-2">
            <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-steel)] mb-3">
              {t('machineFinderStarterLabel')}
            </div>
            <div className="flex flex-col gap-2">
              {starters.map((s, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => send(s)}
                  className="group text-left border border-[color:var(--color-neutral-700)] bg-[color:var(--color-neutral-800)]/60 hover:border-[color:var(--color-signal)] hover:bg-[color:var(--color-signal)]/5 transition-colors px-4 py-3 text-sm text-[color:var(--color-steel-soft)] flex items-center justify-between gap-3"
                >
                  <span>{s}</span>
                  <Send className="h-3.5 w-3.5 shrink-0 text-[color:var(--color-steel)] group-hover:text-[color:var(--color-signal)] transition-colors" />
                </button>
              ))}
            </div>
          </div>
        )}

        {recommendation && !pending && (
          <div className="chat-rec border border-[color:var(--color-signal)]/40 bg-[color:var(--color-signal)]/5 p-5">
            <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-2">
              {t('machineFinderRecommendation')}
            </div>
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="font-display text-xl tracking-[-0.01em]">
                {recommendation.name}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <FinderWhatsApp strings={strings} summary={requirements(messages)} machine={recommendation.name} />
                <Button asChild size="sm">
                  <Link href={`/${locale}/products/${recommendation.slug}`}>
                    {t('machineFinderViewMachine')}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>
            {recommendation.reasons.length > 0 && (
              <ul className="mt-4 space-y-1.5 border-t border-[color:var(--color-signal)]/20 pt-4">
                {recommendation.reasons.map((r, i) => (
                  <li
                    key={i}
                    className="flex gap-2.5 text-sm text-[color:var(--color-steel-soft)] leading-relaxed"
                  >
                    <span className="text-[color:var(--color-signal)] mt-0.5 shrink-0" aria-hidden>
                      →
                    </span>
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            )}
            {/* A suggestion from the site's own rules says plainly that the team makes the final call. */}
            {(recommendation.source === 'rules' || recommendation.confidence === 'low') && (
              <p className="mt-4 text-xs leading-relaxed text-[color:var(--color-steel)]">{strings.confirmNote}</p>
            )}
          </div>
        )}
      </div>

      <div className="relative flex items-center justify-between gap-3 border-t border-[color:var(--color-neutral-700)] bg-[color:var(--color-ink)] px-4 py-1.5 text-xs">
        <button
          type="button"
          onClick={startOver}
          disabled={messages.length <= 1 && !pending && !input}
          className="inline-flex items-center gap-1.5 py-1.5 pointer-coarse:min-h-11 text-[color:var(--color-steel-soft)] transition-colors hover:text-[color:var(--color-paper)] disabled:opacity-40 disabled:hover:text-[color:var(--color-steel-soft)]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          {strings.startOver}
        </button>
        <Link
          href={`/${locale}/products`}
          className="inline-flex items-center gap-1.5 py-1.5 pointer-coarse:min-h-11 text-[color:var(--color-steel-soft)] transition-colors hover:text-[color:var(--color-paper)]"
        >
          {strings.browseAll}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="relative border-t border-[color:var(--color-neutral-700)] p-4 flex items-end gap-3 bg-[color:var(--color-ink)]">
        <ComposerInput
          value={input}
          onChange={setInput}
          onSubmit={() => send()}
          inputRef={inputRef}
          strings={strings}
        />
        <Button
          onClick={() => send()}
          // Pressing Send must not take the cursor out of the textarea: on a phone that would close the keyboard.
          // (preventDefault on mousedown, which touch taps also produce, keeps the focus where it is.)
          onMouseDown={(e) => e.preventDefault()}
          disabled={pending || !input.trim()}
          size="sm"
          className="pointer-coarse:h-11 pointer-coarse:min-w-11"
          aria-label={t('send')}
        >
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

/** What the visitor has asked for so far, as one line (for the WhatsApp message). */
function requirements(messages: Msg[]): string {
  return cutText(
    messages
      .filter((m) => m.role === 'user')
      .map((m) => m.content.trim())
      .filter(Boolean)
      .join('; '),
    300,
  );
}

/** "Talk to our team on WhatsApp", with the visitor's requirements (and the machine shown) in the message. */
function FinderWhatsApp({
  strings,
  summary,
  machine,
}: {
  strings: FinderStrings;
  summary: string;
  machine?: string;
}) {
  const t = useTranslations('faqChat');
  const href = whatsappLink(summary ? strings.whatsappMessage(summary, machine) : t('whatsappMessageGeneric'));
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 rounded-full bg-[#25D366] px-3.5 py-2 pointer-coarse:py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--color-ink)] transition-colors hover:bg-[#3ee27b]"
    >
      <WhatsAppGlyph className="h-4 w-4 shrink-0" />
      {t('whatsappCta')}
    </a>
  );
}

function MessageBubble({
  role,
  content,
  lang,
  isLast,
  pending,
  slow,
  strings,
  animateIn,
  summary,
  machine,
  error,
  onRetry,
}: {
  role: 'user' | 'assistant';
  content: string;
  lang?: string;
  isLast: boolean;
  pending: boolean;
  slow: boolean;
  strings: FinderStrings;
  animateIn: boolean;
  summary: string;
  machine?: string;
  error?: boolean;
  onRetry?: () => void;
}) {
  const t = useTranslations('forms');
  const isUser = role === 'user';
  const empty = content === '';

  const enter = animateIn
    ? isUser
      ? 'chat-msg--enter-user'
      : 'chat-msg--enter-ai'
    : '';

  return (
    <div
      className={`${isUser ? 'text-right ' : ''}${enter}`.trim()}
      data-last-bubble={isLast ? 'true' : undefined}
      data-role={role}
      data-pending={pending ? 'true' : undefined}
    >
      <RoleLabel isUser={isUser} />
      <div
        className={`inline-block max-w-[92%] sm:max-w-[85%] p-4 border ${
          isUser
            ? 'bg-[color:var(--color-signal)]/10 border-[color:var(--color-signal)]/30 text-left'
            : 'bg-[color:var(--color-neutral-800)] border-[color:var(--color-neutral-700)]'
        }`}
      >
        {empty && isLast && pending ? (
          <ThinkingDots slow={slow} stillWorking={strings.stillWorking} />
        ) : (
          <div className="prose-editorial text-sm leading-relaxed break-words" lang={isUser ? undefined : lang}>
            {isUser ? <span className="whitespace-pre-wrap">{content}</span> : <ChatText text={content} />}
          </div>
        )}
        {error && onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 inline-flex items-center border border-[color:var(--color-signal)] px-3.5 py-2 pointer-coarse:py-3 font-mono text-[11px] uppercase tracking-[0.12em] text-[color:var(--color-signal-bright)] transition-colors hover:bg-[color:var(--color-signal)] hover:text-[color:var(--color-ink)]"
          >
            {t('machineFinderRetry')}
          </button>
        )}
        {/* Every assistant reply offers a person on WhatsApp, with what the visitor asked for. */}
        {!isUser && !empty && (
          <div className="mt-3 border-t border-[color:var(--color-neutral-700)] pt-3">
            <FinderWhatsApp strings={strings} summary={summary} machine={machine} />
          </div>
        )}
      </div>
    </div>
  );
}

function RoleLabel({ isUser }: { isUser: boolean }) {
  const t = useTranslations('forms');
  return (
    <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-steel)] mb-2 flex items-center gap-2 justify-start">
      {isUser ? (
        <span className="ml-auto flex items-center gap-2">
          — {t('machineFinderUserLabel')}
          <span className="h-1 w-1 bg-[color:var(--color-signal)] rounded-full" />
        </span>
      ) : (
        <span className="flex items-center gap-2">
          <Sparkles className="h-3 w-3 text-[color:var(--color-signal)]" aria-hidden="true" />
          {t('machineFinderAiLabel')}
        </span>
      )}
    </div>
  );
}

function ThinkingDots({ slow, stillWorking }: { slow: boolean; stillWorking: string }) {
  const t = useTranslations('common');
  return (
    <div role="status" className="flex items-center gap-1.5 py-1">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          aria-hidden="true"
          className="chat-dot inline-block h-1.5 w-1.5 rounded-full bg-[color:var(--color-signal)]"
        />
      ))}
      <span className="sr-only">{slow ? stillWorking : t('thinking')}</span>
      {slow && (
        <span aria-hidden="true" className="ml-2 text-xs text-[color:var(--color-steel)]">
          {stillWorking}
        </span>
      )}
    </div>
  );
}

function ComposerInput({
  value,
  onChange,
  onSubmit,
  inputRef,
  strings,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  strings: FinderStrings;
}) {
  const t = useTranslations('forms');
  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== 'Enter' || e.shiftKey) return;
    // Enter that confirms an IME candidate (Chinese pinyin, Japanese…) is not a send.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    onSubmit();
  }
  const used = value.length;
  return (
    <div className="chat-composer relative flex-1">
      {used >= COUNTER_FROM && (
        <div
          id="finder-counter"
          className={`mb-0.5 text-right font-mono text-[11px] ${used >= MAX_CHARS ? 'text-[color:var(--color-signal-bright)]' : 'text-[color:var(--color-steel)]'}`}
        >
          <span aria-hidden="true">
            {used}/{MAX_CHARS}
          </span>
          <span className="sr-only">{strings.counterLabel(used, MAX_CHARS)}</span>
        </div>
      )}
      <textarea
        ref={inputRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        rows={1}
        maxLength={MAX_CHARS}
        enterKeyHint="send"
        autoComplete="off"
        autoCapitalize="sentences"
        placeholder={t('machineFinderPlaceholder')}
        aria-label={t('machineFinderPlaceholder')}
        aria-keyshortcuts="Enter"
        aria-describedby={used >= COUNTER_FROM ? 'finder-counter' : undefined}
        className="chat-composer__field w-full bg-transparent outline-none py-2 pr-2 font-body text-base text-[color:var(--color-paper)] resize-none overflow-y-auto placeholder:text-[color:var(--color-neutral-400)]"
      />
      <div className="absolute left-0 right-0 bottom-0 h-px bg-[color:var(--color-neutral-700)]" />
      <div
        className="chat-composer__rule absolute left-0 right-0 bottom-0 h-px bg-[color:var(--color-signal)]"
        aria-hidden
      />
      <div
        className="chat-composer__glow absolute inset-x-0 -bottom-2 h-3 bg-[color:var(--color-signal)] blur-md pointer-events-none"
        aria-hidden
      />
    </div>
  );
}
