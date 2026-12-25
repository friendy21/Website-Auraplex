'use client';

import Image from 'next/image';
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import {
  BookOpen,
  Building2,
  CircleHelp,
  Cog,
  FileText,
  Newspaper,
  Send,
  Sparkles,
  SquarePen,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { PlainLink as Link } from '@/lib/navigation';
// The tiny pure module, not the whole guard: this file ships to the browser.
import { stripScaffolding } from '@/lib/ai-scaffolding';
import { WhatsAppCta } from '@/components/forms/whatsapp-cta';
import { ChatText } from '@/components/forms/chat-text';
import { chatStrings } from '@/components/forms/auraplex-faq-chat-strings';
import {
  CLIENT_TIMEOUT_MS,
  COUNTER_FROM_CHARS,
  MAX_QUESTION_CHARS,
  SLOW_AFTER_MS,
  buildChatBody,
  closesPanelOnNavigate,
  keyboardPanelMaxHeight,
  lookupRelated,
  requestChat,
  type ChatLang,
  type Outcome,
  type Related,
} from '@/components/forms/auraplex-faq-chat-client';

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
 *   POSTs to this site's own /api/ai/chat, which answers from the website's
 *   own text and only uses the language model to phrase what the site already
 *   says (see lib/ai-answer.ts and lib/ai-guardrails.ts). The request logic
 *   (what is sent, the one automatic retry, reading a reply defensively) is in
 *   auraplex-faq-chat-client.ts so it can be tested without React.
 *
 * What a visitor can rely on:
 *   · Every send ends in a visible bubble: an answer, or an error with Retry
 *     and the WhatsApp button. Never an empty bubble, never a crash on a
 *     strange body.
 *   · Waiting shows the dots, then after 6 s a "still working" line with Stop,
 *     and at 32 s a timeout message. The textarea is never disabled, so the
 *     soft keyboard stays open while waiting.
 *   · An answer that arrives while the panel is closed is kept; the button
 *     shows an unread dot and screen readers hear a short status message.
 *   · Chips and "Try asking" sit outside the live region (role="log"), so
 *     only the conversation itself is announced.
 *
 * i18n:
 *   Reads strings from messages/{en,ms,zh}.json under the `faqChat` key; the
 *   newer states (slow, timeout, stop, New chat, unread) come from
 *   auraplex-faq-chat-strings.ts.
 */

type Msg = {
  /** Stable key: messages are replaced on retry, so the index would not do. */
  id: number;
  role: 'user' | 'bot' | 'error';
  content: string;
  /** Pages of this site that best match the question, shown under the answer. */
  related?: Related[];
  /** The visitor question this message answers — pre-fills the WhatsApp message. */
  question?: string;
  /** The AI had no answer: the pages shown are the closest the site has, not a match. */
  unknown?: boolean;
  /** The question was refused by the guardrails. */
  blocked?: boolean;
  /** What kind of answer the server gave (faq, machines, handoff, ...). */
  kind?: string;
  /** Language of the answer, which may differ from the page language. */
  lang?: ChatLang;
  /** Next questions the server suggests; they replace the static chips. */
  suggestions?: string[];
  /** After a 429: seconds until Retry works again. */
  retryAfter?: number;
};

type StopReason = 'timeout' | 'user' | 'reset';

const SESSION_KEY = 'auraplex-faq-session';

/** localStorage can throw (blocked cookies, private mode): the chat must still work. */
const sessionStore = {
  get(): string | null {
    try {
      return window.localStorage.getItem(SESSION_KEY);
    } catch {
      return null;
    }
  },
  set(value: string) {
    try {
      window.localStorage.setItem(SESSION_KEY, value);
    } catch {
      // not persisted; the chat still works for this page view
    }
  },
  remove() {
    try {
      window.localStorage.removeItem(SESSION_KEY);
    } catch {
      // nothing to remove
    }
  },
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

function isCoarsePointer(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
}

/**
 * Space the on-screen keyboard takes from the bottom of the page, as
 * "bottomInset|visibleHeight", or '' when there is no keyboard. Phone browsers
 * resize only the VISUAL viewport when the keyboard opens, so a panel pinned to
 * the bottom would sit behind it. Read through useSyncExternalStore so it is
 * always current and needs no state or effect.
 */
function subscribeViewport(onChange: () => void) {
  const vv = window.visualViewport;
  if (!vv) return () => {};
  vv.addEventListener('resize', onChange);
  vv.addEventListener('scroll', onChange);
  return () => {
    vv.removeEventListener('resize', onChange);
    vv.removeEventListener('scroll', onChange);
  };
}
function viewportSnapshot(): string {
  const vv = window.visualViewport;
  // Pinch-zoom also shrinks the visual viewport; that is not a keyboard.
  if (!vv || vv.scale > 1.02) return '';
  const lost = window.innerHeight - vv.height;
  // Address-bar changes are well under this; keyboards are 250px and up.
  if (lost < 120) return '';
  return `${Math.round(Math.max(0, lost - vv.offsetTop))}|${Math.round(vv.height)}`;
}
const noSubscribe = () => () => {};
const noSnapshot = () => '';

export function AuraplexFaqChat() {
  const t = useTranslations('faqChat');
  const locale = useLocale(); // 'en' | 'ms' | 'zh'
  const s = chatStrings(locale);
  const titleId = useId();
  const counterId = useId();

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  /** Waiting longer than SLOW_AFTER_MS: show "still working" and Stop. */
  const [slow, setSlow] = useState(false);
  /** An answer arrived while the panel was closed. */
  const [unread, setUnread] = useState(false);
  // Lazy initialiser rather than a restore-in-useEffect: this repo's
  // react-hooks/set-state-in-effect rule (correctly) rejects the latter, and
  // sessionId is never rendered, so reading it during the first render cannot
  // cause a hydration mismatch.
  const [sessionId, setSessionId] = useState<string | null>(() =>
    typeof window === 'undefined' ? null : sessionStore.get(),
  );

  /** The last question asked, so a failed request can be retried in one tap. */
  const lastQuestion = useRef('');
  /** The visitor's previous question in this chat: lets "and the warranty?" follow on. */
  const prevQuestionRef = useRef('');
  /** True while a request is in flight. A ref so a double Enter cannot send twice. */
  const busyRef = useRef(false);
  /** The panel's open state for async code (an answer can land after it closes). */
  const openRef = useRef(false);
  /** Bumped by New chat and unmount: an answer for an older epoch is dropped. */
  const epochRef = useRef(0);
  const nextIdRef = useRef(1);
  /** Aborts the request in flight; null when idle. */
  const inflightRef = useRef<((why: StopReason) => void) | null>(null);
  const wantFocusRef = useRef(false);
  const focusFabRef = useRef(false);
  const composingRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const fabRef = useRef<HTMLButtonElement>(null);

  const keyboard = useSyncExternalStore(
    open ? subscribeViewport : noSubscribe,
    open ? viewportSnapshot : noSnapshot,
    noSnapshot,
  );

  // Persist session
  useEffect(() => {
    if (sessionId) sessionStore.set(sessionId);
  }, [sessionId]);

  // Scroll: the newest answer is scrolled to its START, so the top of a long
  // answer is never cut off; while waiting (or after the visitor's own message)
  // the end of the conversation is shown. Keyed on the last message's identity,
  // not the list, so pages arriving late do not yank the visitor back up. `slow`
  // is a key too: "Still working…" and Stop appear below the dots, and without
  // this they would grow out of sight at the bottom of a short panel.
  const lastMsg = messages[messages.length - 1];
  const lastId = lastMsg?.id;
  const lastRole = lastMsg?.role;
  useEffect(() => {
    const box = scrollRef.current;
    if (!box) return;
    if (lastId !== undefined && lastRole !== 'user' && !busy) {
      const el = box.querySelector<HTMLElement>(`[data-msg-id="${lastId}"]`);
      if (el) {
        const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
        box.scrollTop = Math.max(0, top - 8);
        return;
      }
    }
    box.scrollTop = box.scrollHeight;
  }, [lastId, lastRole, busy, slow, open]);

  // Grow the field with what is typed, up to about five lines.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [input, open]);

  // Open: put the cursor in the field, except on a touch screen, where that
  // would raise the keyboard over the welcome message before the visitor has
  // decided to type. There focus goes to the panel itself.
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      if (isCoarsePointer()) panelRef.current?.focus({ preventScroll: true });
      else inputRef.current?.focus({ preventScroll: true });
    }, 200);
    return () => window.clearTimeout(timer);
  }, [open]);

  // Closing the panel (Escape, the close button) returns focus to the button
  // that opens it. The button only exists while the panel is closed, hence an effect.
  useEffect(() => {
    if (open || !focusFabRef.current) return;
    focusFabRef.current = false;
    fabRef.current?.focus({ preventScroll: true });
  }, [open]);

  // Once an answer is in, the cursor goes back to the field (when it was there
  // before, or on a pointer device), so the soft keyboard is not lost.
  useEffect(() => {
    if (busy || !wantFocusRef.current || !openRef.current) return;
    wantFocusRef.current = false;
    inputRef.current?.focus({ preventScroll: true });
  }, [busy]);

  // Leaving the page: stop waiting and drop whatever would have arrived.
  useEffect(() => {
    return () => {
      epochRef.current += 1;
      inflightRef.current?.('reset');
    };
  }, []);

  function newId() {
    return nextIdRef.current++;
  }

  function welcomeMessage(): Msg {
    return { id: newId(), role: 'bot', content: t('welcome'), lang: locale as ChatLang };
  }

  function setPanel(next: boolean) {
    openRef.current = next;
    setOpen(next);
  }

  // Open + seed the welcome message. Seeding here rather than in an effect
  // keeps the same behaviour (welcome appears on first open, and only once)
  // while satisfying react-hooks/set-state-in-effect.
  function openPanel() {
    const welcome = welcomeMessage();
    setPanel(true);
    setUnread(false);
    setMessages((m) => (m.length ? m : [welcome]));
  }

  function closePanel() {
    focusFabRef.current = true;
    setPanel(false);
  }

  /**
   * A card or a link in an answer was used. On a phone the panel covers the page
   * it leads to, so it closes (the conversation is kept; the button reopens it).
   * Focus is not moved to the button: it belongs to the page being opened.
   */
  function onNavigate(e: ReactMouseEvent<HTMLAnchorElement>) {
    if (closesPanelOnNavigate(e, window.innerWidth)) setPanel(false);
  }

  /** Stop waiting for the answer (the Stop button). */
  function stopWaiting() {
    inflightRef.current?.('user');
  }

  /** Start over: abort any request, forget the conversation and the session. */
  function newChat() {
    epochRef.current += 1;
    inflightRef.current?.('reset');
    inflightRef.current = null;
    busyRef.current = false;
    lastQuestion.current = '';
    prevQuestionRef.current = '';
    sessionStore.remove();
    setSessionId(null);
    setBusy(false);
    setSlow(false);
    setUnread(false);
    setMessages([welcomeMessage()]);
    if (isCoarsePointer()) panelRef.current?.focus({ preventScroll: true });
    else inputRef.current?.focus({ preventScroll: true });
  }

  /** Send the typed question, or `question` when a suggestion chip was tapped. */
  async function send(question?: string, opts: { again?: boolean } = {}) {
    const text = (question ?? input).trim().slice(0, MAX_QUESTION_CHARS);
    if (!text || busyRef.current) return;
    busyRef.current = true;
    const epoch = epochRef.current;
    const again = opts.again === true;
    // A retry replays the same question as it was first sent (no earlier
    // question), and a new chat has none yet.
    const previous = again ? '' : prevQuestionRef.current;
    if (!again) prevQuestionRef.current = text;
    lastQuestion.current = text;

    // Focus: the cursor goes back to the field after the answer if it was
    // there (or on a pointer device). A button that is about to disappear
    // (a chip, Retry) must not drop focus to the page, so it moves now.
    const coarse = isCoarsePointer();
    const active = document.activeElement;
    wantFocusRef.current = active === inputRef.current || !coarse;
    if (active && active !== inputRef.current && panelRef.current?.contains(active)) {
      if (coarse) panelRef.current.focus({ preventScroll: true });
      else inputRef.current?.focus({ preventScroll: true });
    }

    // A retry replaces the failure notice instead of repeating the question.
    const userMsg: Msg = { id: newId(), role: 'user', content: text };
    setMessages((m) =>
      again ? (m[m.length - 1]?.role === 'error' ? m.slice(0, -1) : m) : [...m, userMsg],
    );
    // Only the typed draft is cleared; a chip or a retry leaves it alone.
    if (question === undefined) setInput('');
    setBusy(true);
    setSlow(false);

    // One deadline for the whole send, retry included.
    const ctrl = new AbortController();
    const state: { why: StopReason | null } = { why: null };
    const stop = (why: StopReason) => {
      if (state.why) return;
      state.why = why;
      ctrl.abort();
    };
    inflightRef.current = stop;
    const slowTimer = window.setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    const deadline = window.setTimeout(() => stop('timeout'), CLIENT_TIMEOUT_MS);

    let outcome: Outcome;
    try {
      outcome = await requestChat({
        body: buildChatBody({ question: text, sessionId, locale, previous }),
        signal: ctrl.signal,
        clean: stripScaffolding,
      });
    } catch {
      outcome = { type: 'network' };
    }
    window.clearTimeout(slowTimer);
    window.clearTimeout(deadline);
    if (inflightRef.current === stop) inflightRef.current = null;

    // New chat, or the page was left, while waiting: nothing to show.
    if (epoch !== epochRef.current || state.why === 'reset') return;

    let reply: Omit<Msg, 'id' | 'question'>;
    if (state.why === 'timeout') {
      reply = { role: 'error', content: s.timeout };
    } else if (state.why === 'user') {
      reply = { role: 'error', content: s.stopped };
    } else if (outcome.type === 'answer') {
      const a = outcome.value;
      if (a.sessionId) setSessionId(a.sessionId);
      reply = {
        role: 'bot',
        content: a.answer,
        unknown: a.unknown,
        blocked: a.blocked,
        kind: a.kind,
        lang: a.lang,
        related: a.cards,
        suggestions: a.suggestions,
      };
    } else if (outcome.type === 'rate-limit') {
      reply = { role: 'error', content: t('errorRateLimit'), retryAfter: outcome.retryAfter };
    } else if (outcome.type === 'network') {
      reply = { role: 'error', content: t('errorConnection') };
    } else if (outcome.type === 'empty') {
      if (outcome.sessionId) setSessionId(outcome.sessionId);
      reply = { role: 'error', content: s.emptyAnswer };
    } else {
      reply = { role: 'error', content: t('errorGeneric') };
    }

    const id = newId();
    setMessages((m) => [...m, { ...reply, id, question: text }]);
    busyRef.current = false;
    setBusy(false);
    setSlow(false);
    // The panel was closed meanwhile: keep the answer and say so on the button.
    if (!openRef.current) setUnread(true);

    // An answer that came without cards of its own (an older server, or an
    // error) gets the pages that best match the question, looked up now and
    // attached when they arrive, so the answer itself never waits for them.
    // A refusal or small talk gets none.
    const wantsLookup = reply.related === undefined && !reply.blocked && reply.kind !== 'smalltalk';
    if (wantsLookup) {
      // The answer's own language when the server named one: a Malay question
      // asked on the English page should find Malay pages.
      void lookupRelated(text, reply.lang ?? locale).then((related) => {
        if (related.length === 0 || epoch !== epochRef.current) return;
        setMessages((m) => m.map((x) => (x.id === id ? { ...x, related } : x)));
      });
    }
  }

  // Tappable questions: the server's own suggestions for the last answer when it
  // sent some, else the starters before the first question and then follow-ups
  // not yet asked. They only ever offer things the site can answer.
  const asked = new Set(messages.filter((m) => m.role === 'user').map((m) => m.content.trim().toLowerCase()));
  const serverSuggestions = lastMsg?.role === 'bot' && lastMsg.suggestions?.length ? lastMsg.suggestions : null;
  const pool = serverSuggestions ?? ((messages.length <= 1 ? t.raw('starters') : t.raw('followUps')) as string[]);
  const suggestions =
    open && messages.length > 0
      ? pool
          .filter((q) => !asked.has(q.trim().toLowerCase()))
          .slice(0, serverSuggestions ? 3 : messages.length <= 1 ? 4 : 3)
      : [];

  function onKey(e: ReactKeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== 'Enter' || e.shiftKey) return;
    // Enter that confirms an IME candidate (Chinese, Japanese, Korean input)
    // is not a send. Safari reports it with keyCode 229 after composition ends.
    if (e.nativeEvent.isComposing || e.keyCode === 229 || composingRef.current) return;
    e.preventDefault();
    void send();
  }

  function onPanelKey(e: ReactKeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape' && !e.nativeEvent.isComposing) {
      e.stopPropagation();
      closePanel();
    }
  }

  const kb = keyboard ? keyboard.split('|').map(Number) : null;
  const showCounter = input.length >= COUNTER_FROM_CHARS;
  const atLimit = input.length >= MAX_QUESTION_CHARS;

  return (
    <>
      {/* FAB.
          Mobile (<md): sits horizontally next to WhatsApp at bottom-6 right-24.
          Desktop (md+): third tier of the bottom-right stack, above
          WhatsAppButton (bottom-6) AND above StickyCta (bottom-24 / lg:bottom-28). */}
      {!open && (
        <button
          ref={fabRef}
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
          {/* An answer is waiting. */}
          {unread && (
            <span
              aria-hidden="true"
              data-unread="true"
              className="absolute -left-1 -top-1 h-3.5 w-3.5 rounded-full bg-red-500 ring-2 ring-[color:var(--color-ink)]"
            />
          )}
        </button>
      )}
      {/* Always mounted, so screen readers hear the change when it fills. */}
      <div role="status" className="sr-only">
        {!open && unread ? s.unreadStatus : ''}
      </div>

      {/* Panel — on mobile docks at bottom-6 so it grows upward from the FAB's
          mobile position; on md+ it opens at the FAB's desktop position. While
          the soft keyboard is up it moves above it (inline style wins). */}
      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-labelledby={titleId}
          tabIndex={-1}
          onKeyDown={onPanelKey}
          // The fixed site header (z-50) is about 73px tall. From md the panel sits 11rem (lg: 12rem) above the bottom, so its
          // top is 100dvh - bottom - height: the caps 17rem and 18rem keep that at least 96px, under the header with a gap
          // (the old 220px cap put the title and Close button behind it on screens up to about 820px tall). On a screen
          // under 520px tall (a phone held sideways, which is also md wide) .faq-chat-panel in styles/motion/chat.css takes over.
          className="faq-chat-panel fixed bottom-6 right-6 z-40 flex h-[600px] max-h-[calc(100dvh-7rem)] w-[400px] max-w-[calc(100vw-48px)] flex-col overflow-hidden border border-[color:var(--color-neutral-700)] bg-[color:var(--color-neutral-800)] shadow-2xl outline-none md:bottom-44 md:max-h-[calc(100dvh-17rem)] lg:bottom-48 lg:max-h-[calc(100dvh-18rem)]"
          style={
            {
              // subtle grid backdrop, echoing the machine-finder page
              backgroundImage: `linear-gradient(color-mix(in oklab, var(--color-signal) 20%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in oklab, var(--color-signal) 20%, transparent) 1px, transparent 1px)`,
              backgroundSize: '32px 32px',
              backgroundBlendMode: 'multiply',
              // The panel itself is only ever focused by script (see openPanel's
              // effect), never tabbed to. The site's global :focus-visible rule is
              // unlayered, so it beats the outline-none class and would draw a ring
              // around the whole dialog; the inputs and buttons keep their rings.
              outline: 'none',
              // Above the keyboard, and under the site header (which does not move for the keyboard) unless
              // there is no room for both: then over it, so the panel is above the header too.
              ...(kb ? { bottom: kb[0] + 8, maxHeight: keyboardPanelMaxHeight(kb[1]), zIndex: 60 } : {}),
            } as CSSProperties
          }
        >
          {/* Header */}
          <div className="relative flex items-center justify-between gap-2 border-b border-[color:var(--color-neutral-700)] bg-[color:var(--color-ink)] px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[color:var(--color-signal)] text-[color:var(--color-ink)]"
                aria-hidden
              >
                <Sparkles className="h-4 w-4" strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <div
                  id={titleId}
                  className="font-mono text-[11px] uppercase tracking-[0.18em] text-[color:var(--color-paper)] sm:tracking-[0.25em]"
                >
                  {t('title')}
                </div>
                {/* Under 640px the panel is narrower than title + subtitle + two 44px buttons: the title may wrap, the subtitle
                    (the welcome message says the same) is left out, so the header stays short. */}
                <div className="mt-0.5 hidden truncate font-mono text-[11px] uppercase tracking-[0.2em] text-[color:var(--color-steel)] sm:block">
                  {t('subtitle')}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={newChat}
                aria-label={s.newChat}
                title={s.newChat}
                className="flex items-center justify-center p-1 pointer-coarse:h-11 pointer-coarse:w-11 text-[color:var(--color-steel)] transition-colors hover:text-[color:var(--color-signal)]"
              >
                <SquarePen className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={closePanel}
                aria-label={t('closeAria')}
                className="flex items-center justify-center p-1 pointer-coarse:h-11 pointer-coarse:w-11 text-[color:var(--color-steel)] transition-colors hover:text-[color:var(--color-signal)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages. The scroll box holds the live conversation (role="log")
              and, outside it, the waiting indicator and the chips: only the
              conversation is announced. */}
          <div
            ref={scrollRef}
            className="relative flex-1 space-y-4 overflow-y-auto overscroll-contain p-4"
            data-lenis-prevent
          >
            <div role="log" aria-label={s.logLabel} aria-live="polite" aria-atomic="false" className="space-y-4">
              {messages.map((m, i) => (
                <MessageBubble
                  key={m.id}
                  msg={m}
                  onNavigate={onNavigate}
                  onRetry={
                    m.role === 'error' && i === messages.length - 1 && !busy
                      ? () => void send(lastQuestion.current, { again: true })
                      : undefined
                  }
                />
              ))}
            </div>
            {busy && (
              <div className="max-w-[85%]">
                <div className="mb-1.5 font-mono text-[11px] uppercase tracking-[0.25em] text-[color:var(--color-steel)]">
                  {t('assistantLabel')}
                </div>
                <div className="inline-block border border-[color:var(--color-neutral-700)] bg-[color:var(--color-neutral-800)] p-3">
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        className="chat-dot inline-block h-1.5 w-1.5 rounded-full bg-[color:var(--color-signal)]"
                      />
                    ))}
                  </div>
                  {slow && (
                    <div className="mt-3 text-sm leading-relaxed text-[color:var(--color-paper)]">
                      {/* Spoken through the status region below; hidden here so it is not read twice. */}
                      <p aria-hidden="true">{s.slow}</p>
                      <button
                        type="button"
                        onClick={stopWaiting}
                        aria-label={s.stopAria}
                        className="mt-2 inline-flex items-center border border-[color:var(--color-signal)] px-3.5 py-2 pointer-coarse:py-3 font-mono text-[11px] uppercase tracking-[0.12em] text-[color:var(--color-signal-bright)] transition-colors hover:bg-[color:var(--color-signal)] hover:text-[color:var(--color-ink)]"
                      >
                        {s.stop}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
            {!busy && (
              <Suggestions
                questions={suggestions}
                onPick={(q) => void send(q)}
                label={t('suggested')}
              />
            )}
          </div>

          {/* What a screen reader hears while waiting; the answer itself is announced by the log. */}
          <div role="status" className="sr-only">
            {busy ? (slow ? s.slow : t('thinking')) : ''}
          </div>

          {/* Composer */}
          <div className="relative border-t border-[color:var(--color-neutral-700)] bg-[color:var(--color-ink)] p-3">
            <div className="flex items-end gap-2">
              <div className="chat-composer relative flex-1">
                <textarea
                  ref={inputRef}
                  name="question"
                  value={input}
                  onChange={(e) => setInput(e.target.value.slice(0, MAX_QUESTION_CHARS))}
                  onKeyDown={onKey}
                  onCompositionStart={() => {
                    composingRef.current = true;
                  }}
                  onCompositionEnd={() => {
                    composingRef.current = false;
                  }}
                  rows={1}
                  placeholder={t('placeholder')}
                  aria-label={t('placeholder')}
                  aria-keyshortcuts="Enter"
                  aria-describedby={showCounter ? counterId : undefined}
                  enterKeyHint="send"
                  autoComplete="off"
                  maxLength={MAX_QUESTION_CHARS}
                  // 16px on a touch screen: anything smaller makes iOS zoom the page on focus.
                  className="chat-composer__field w-full resize-none overflow-y-auto bg-transparent py-2 pr-2 font-body text-sm pointer-coarse:text-base text-[color:var(--color-paper)] outline-none placeholder:text-[color:var(--color-neutral-400)]"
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
                // Keep the cursor (and the soft keyboard) in the field when Send is tapped.
                onMouseDown={(e) => e.preventDefault()}
                disabled={busy || !input.trim()}
                aria-label={t('send')}
                className="flex h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 shrink-0 items-center justify-center border border-[color:var(--color-signal)] bg-[color:var(--color-signal)]/10 text-[color:var(--color-signal)] transition-colors hover:bg-[color:var(--color-signal)] hover:text-[color:var(--color-ink)] disabled:cursor-not-allowed disabled:opacity-30"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
            {showCounter && (
              <div className="mt-1.5 flex justify-end font-mono text-[11px] tabular-nums text-[color:var(--color-neutral-400)]">
                <span aria-hidden="true" className={atLimit ? 'text-[color:var(--color-paper)]' : undefined}>
                  {input.length}/{MAX_QUESTION_CHARS}
                </span>
                <span id={counterId} className="sr-only">
                  {s.charCount(input.length, MAX_QUESTION_CHARS)}
                </span>
              </div>
            )}
            <div role="status" className="sr-only">
              {atLimit ? s.limitReached : ''}
            </div>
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
            className="border border-[color:var(--color-signal)]/40 bg-[color:var(--color-signal)]/5 px-3 py-1.5 pointer-coarse:py-2.5 text-left text-xs leading-snug text-[color:var(--color-paper)] transition-colors hover:border-[color:var(--color-signal)] hover:bg-[color:var(--color-signal)]/15"
          >
            {q}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Retry, held back after a 429 until the server's Retry-After has passed. */
function RetryButton({ onRetry, lockSeconds }: { onRetry: () => void; lockSeconds: number }) {
  const t = useTranslations('faqChat');
  const [locked, setLocked] = useState(lockSeconds > 0);
  useEffect(() => {
    if (lockSeconds <= 0) return;
    const timer = window.setTimeout(() => setLocked(false), lockSeconds * 1000);
    return () => window.clearTimeout(timer);
  }, [lockSeconds]);
  return (
    <button
      type="button"
      onClick={onRetry}
      disabled={locked}
      className="inline-flex items-center border border-[color:var(--color-signal)] px-3.5 py-2 pointer-coarse:py-3 font-mono text-[11px] uppercase tracking-[0.12em] text-[color:var(--color-signal-bright)] transition-colors hover:bg-[color:var(--color-signal)] hover:text-[color:var(--color-ink)] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-[color:var(--color-signal-bright)]"
    >
      {t('retry')}
    </button>
  );
}

function MessageBubble({
  msg,
  onRetry,
  onNavigate,
}: {
  msg: Msg;
  onRetry?: () => void;
  onNavigate?: (e: ReactMouseEvent<HTMLAnchorElement>) => void;
}) {
  const t = useTranslations('faqChat');
  const s = chatStrings(useLocale());
  const isUser = msg.role === 'user';
  const isError = msg.role === 'error';
  // A hand-off, a refusal or an error: the team on WhatsApp is the next step, so
  // that button leads. A normal answer keeps it at the bottom, as always.
  const handoff =
    isError || msg.blocked === true || msg.unknown === true || msg.kind === 'handoff' || msg.kind === 'fallback';
  // The heading follows the kind of answer; `unknown` only decides for servers that send no kind.
  const closest = msg.kind ? msg.kind === 'handoff' || msg.kind === 'fallback' : msg.unknown === true || isError;

  return (
    <div className={isUser ? 'text-right' : ''} data-msg-id={msg.id}>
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
        <div
          className="break-words text-sm leading-relaxed text-[color:var(--color-paper)]"
          lang={isUser ? undefined : msg.lang}
        >
          {isUser ? <span className="whitespace-pre-wrap">{msg.content}</span> : <ChatText text={msg.content} onNavigate={onNavigate} />}
          {isError && msg.retryAfter ? (
            <p className="mt-2 text-xs text-[color:var(--color-steel)]">{s.retryIn(msg.retryAfter)}</p>
          ) : null}
        </div>
        {!isUser && (
          <div className="mt-3 space-y-3 border-t border-[color:var(--color-neutral-700)] pt-3">
            {handoff && (
              <div className="flex flex-wrap items-center gap-2">
                {isError && onRetry && <RetryButton onRetry={onRetry} lockSeconds={msg.retryAfter ?? 0} />}
                <WhatsAppCta question={msg.question} />
              </div>
            )}
            {msg.related && msg.related.length > 0 && (
              <div>
                <div className="mb-1.5 font-mono text-[11px] uppercase tracking-[0.2em] text-[color:var(--color-steel)]">
                  {closest ? t('relatedClosest') : t('related')}
                </div>
                <ul className="space-y-2">
                  {msg.related.map((r) => (
                    <li key={`${r.path}|${r.title}`}>
                      <Link
                        href={r.path}
                        onClick={onNavigate}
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
            {!handoff && <WhatsAppCta question={msg.question} />}
          </div>
        )}
      </div>
    </div>
  );
}
