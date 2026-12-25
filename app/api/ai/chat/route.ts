import { NextResponse, type NextRequest } from 'next/server';
import { checkInput, checkOutput } from '@/lib/ai-guardrails';
import {
  answerFromSite,
  blockedReply,
  buildModelRequest,
  finalize,
  languageFor,
  retrieve,
  shouldCallModel,
  smallTalk,
  suggestionsFor,
  type AnswerKind,
  type Card,
  type FinalAnswer,
  type GroundedAnswer,
  type HandoffTopic,
  type ModelOutcome,
} from '@/lib/ai-answer';
import type { Lang } from '@/lib/ai-language';
import { callModel, createBreaker } from '@/lib/model-call';
import { getAiContacts, getPassages, getSiteText } from '@/lib/knowledge';
import type { AllowedContacts } from '@/lib/contact-patterns';
import { BUILT_IN_BUSINESS } from '@/lib/content/business';
import { allowAiRequest } from '@/lib/rate-limit';
import { readLimitedText } from '@/lib/read-body';
import { WHATSAPP_NUMBER } from '@/lib/utils';

/**
 * POST /api/ai/chat — the AI assistant widget's only way to the AI service.
 *
 *   visitor's browser  →  this route  →  (sometimes) chat-api (/chat)
 *
 * The website is the source of truth: every question is answered from the site's
 * own text (lib/ai-answer.ts) and the language model is an optional
 * paraphraser, never the author of facts. In short:
 *
 *   1. the visitor's language is read from the question (lib/ai-language.ts);
 *   2. the question is screened (lib/ai-guardrails.ts) and small talk is answered
 *      from templates;
 *   3. the site answers by itself when it can: FAQ entries word for word, contact
 *      facts, machine lists, deliberate "we do not publish prices" hand-offs.
 *      These return at once and never wait for the model;
 *   4. only when the site has related text but no confident answer is chat-api
 *      asked to word it (12 s at most, behind a circuit breaker), and its reply is
 *      used only if it passes every check (language, grounding, figures, product
 *      names, denials). Otherwise the site's own "closest thing" is shown;
 *   5. nothing related at all gives an honest hand-off with the closest pages,
 *      WhatsApp, phone and email.
 *
 * Whatever chat-api does (down, slow, wrong language, invented figures), the
 * visitor gets a same-language answer. Only 400 and 429 are error statuses: any
 * other failure is a 200 with a static hand-off.
 *
 * Request  { question, session_id?, locale?, previous_question? }
 * Response { answer, session_id, blocked?, redacted?, unknown?, source?,   // as before
 *            kind, lang, cards, suggestions?, topic? }                      // new, optional
 *   unknown: a genuine miss; `answer` is our pointer to the closest pages and the team.
 *   source:  the answer is the site's own FAQ entry, word for word.
 *   kind:    what sort of answer this is (faq, company, machines, handoff, model, ...).
 *
 * Next 16 note: this project enables Cache Components, which does not allow the
 * `runtime` and `dynamic` route segment exports; a POST handler is never
 * prerendered, so it needs neither (node_modules/next/dist/docs, route segment config).
 *
 * Logs carry codes only (kind, topic, language, redaction kinds, timings): never
 * the visitor's words and never site text.
 */
const CHAT_API_URL = process.env.CHAT_API_URL ?? 'http://127.0.0.1:8091';

const LANGS: Lang[] = ['en', 'ms', 'zh'];

/**
 * The largest request body read. A question is at most 500 characters, the
 * previous question 300, plus a session id: well under 6 KB even when every
 * character needs a six-byte JSON escape. Anything bigger is a 413.
 */
const MAX_BODY_BYTES = 8 * 1024;

/**
 * How long chat-api gets when a plain site answer is already in hand.
 *
 * The specification's R7 allows about 25 s for the model; that figure is for the
 * Machine Finder (actions/machine-finder.ts), which has nothing to show without
 * the model and so keeps its 25 s. Here the visitor already has the site's own
 * "closest thing" answer and the model can only reword it, so waiting longer buys
 * little and would crowd the widget's own limits (the "still working" notice at
 * 6 s and the 32 s client deadline in components/forms/auraplex-faq-chat-client.ts,
 * which also has to cover the retry and the answer's way back). 12 s plus one fast
 * retry stays well inside them; scripts/check-ai-answer.ts keeps it that way.
 */
const MODEL_DEADLINE_MS = 12_000;
/** One retry, only for a fast failure and only with time left. */
const MODEL_RETRY = { fastFailMs: 2_000, minRemainingMs: 6_000 };
/** Cap on the previous question used for follow-ups. */
const PREVIOUS_QUESTION_CHARS = 300;

/** Three failures in a row switch the model off for a minute; then one probe call decides. */
const breaker = createBreaker({ threshold: 3, cooldownMs: 60_000 });

const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}`;

/** The one way a request ends when something unexpected breaks: a hand-off in the visitor's language. */
const STATIC_HANDOFF: Record<Lang, string> = {
  en: `Sorry, I can't answer that right now. Please ask our team on WhatsApp (${WHATSAPP_URL}) or call ${BUILT_IN_BUSINESS.phone}.`,
  ms: `Maaf, saya tidak dapat menjawab sekarang. Sila tanya pasukan kami di WhatsApp (${WHATSAPP_URL}) atau telefon ${BUILT_IN_BUSINESS.phone}.`,
  zh: `抱歉，我暂时无法回答。请通过 WhatsApp（${WHATSAPP_URL}）联系我们的团队，或致电 ${BUILT_IN_BUSINESS.phone}。`,
};

type ChatBody = { question?: unknown; session_id?: unknown; locale?: unknown; previous_question?: unknown };

type ChatResponse = {
  answer: string;
  session_id: string;
  blocked?: boolean;
  redacted?: boolean;
  unknown?: boolean;
  source?: { title?: string; path: string };
  kind: AnswerKind;
  lang: Lang;
  topic?: HandoffTopic;
  cards: Card[];
  suggestions?: string[];
};

const NO_STORE = { 'cache-control': 'no-store' };

/** One log line of codes. Takes no visitor text and no site text by construction. */
function logCodes(tag: string, codes: Record<string, string | number | undefined>): void {
  const line = Object.entries(codes)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${k}=${v}`)
    .join(' ');
  console.info(`[ai-chat] ${tag} ${line}`);
}

function respond(body: ChatResponse): NextResponse {
  return NextResponse.json(body, { headers: NO_STORE });
}

function fromFinal(f: FinalAnswer, sessionId: string): ChatResponse {
  return {
    answer: f.answer,
    session_id: sessionId,
    redacted: f.redacted,
    unknown: f.unknown,
    ...(f.source ? { source: f.source } : {}),
    kind: f.kind,
    lang: f.lang,
    ...(f.topic ? { topic: f.topic } : {}),
    cards: f.cards,
    ...(f.suggestions?.length ? { suggestions: f.suggestions } : {}),
  };
}

function fromGrounded(g: GroundedAnswer, sessionId: string): ChatResponse {
  return {
    answer: g.text,
    session_id: sessionId,
    redacted: false,
    unknown: g.unknown,
    ...(g.source ? { source: g.source } : {}),
    kind: g.kind,
    lang: g.lang,
    ...(g.topic ? { topic: g.topic } : {}),
    cards: g.cards,
    ...(g.suggestions?.length ? { suggestions: g.suggestions } : {}),
  };
}

/** Never a blank error: the static hand-off, as a normal answer. */
function staticFallback(lang: Lang, sessionId: string): NextResponse {
  return respond({
    answer: STATIC_HANDOFF[lang],
    session_id: sessionId,
    redacted: false,
    unknown: true,
    kind: 'fallback',
    lang,
    cards: [],
    suggestions: suggestionsFor(lang),
  });
}

export async function POST(req: NextRequest) {
  // The size comes first: before the rate limiter, before anything is parsed. A
  // question is 500 characters and the widget sends little else, so a body past
  // MAX_BODY_BYTES is not from the widget and is never read whole.
  const raw = await readLimitedText(req, MAX_BODY_BYTES);
  if (!raw.ok) {
    return raw.reason === 'too_large'
      ? NextResponse.json({ detail: 'Request too large' }, { status: 413 })
      : NextResponse.json({ detail: 'Invalid request' }, { status: 400 });
  }
  let body: ChatBody;
  try {
    body = JSON.parse(raw.text) as ChatBody;
  } catch {
    return NextResponse.json({ detail: 'Invalid request' }, { status: 400 });
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ detail: 'Invalid request' }, { status: 400 });
  }

  const pageLocale: Lang = (LANGS as unknown[]).includes(body.locale) ? (body.locale as Lang) : 'en';
  const sessionId = typeof body.session_id === 'string' && body.session_id.length > 0 && body.session_id.length <= 100 ? body.session_id : null;

  if (!allowAiRequest(req.headers, 'chat')) {
    // A rate limit is the visitor's own doing and is told as such, with when to retry.
    return NextResponse.json({ detail: 'Rate limit exceeded' }, { status: 429, headers: { 'Retry-After': '60' } });
  }

  const session = sessionId ?? crypto.randomUUID();
  let lang: Lang = pageLocale;
  try {
    return await answer(body, pageLocale, session, (l) => {
      lang = l;
    });
  } catch {
    // Anything unexpected (the passages, the contacts, the engine): a hand-off, never a blank error.
    logCodes('error', { code: 'unexpected', lang });
    return staticFallback(lang, session);
  }
}

async function answer(body: ChatBody, pageLocale: Lang, session: string, setLang: (l: Lang) => void): Promise<NextResponse> {
  const started = Date.now();

  // The previous question is only a hint for short follow-ups; it must pass the same screening, else it is dropped.
  let previous: string | undefined;
  if (typeof body.previous_question === 'string' && body.previous_question.trim()) {
    const p = checkInput(body.previous_question.slice(0, PREVIOUS_QUESTION_CHARS), pageLocale);
    if (p.ok) previous = p.text;
  }

  // The language of the question, not of the page, when the question is clear about it.
  const rawQuestion = typeof body.question === 'string' ? body.question : '';
  const lang = languageFor(rawQuestion.slice(0, 500), previous, pageLocale);
  setLang(lang);

  const input = checkInput(body.question, lang);
  if (!input.ok) {
    // Never reaches the model. Logged by category only: no visitor text.
    console.warn(`[ai-guardrail] chat input blocked: ${input.reason}`);
    // A rule-breaking message that also asks something real (a price, a discount) gets the refusal and the honest answer to that.
    let reply = input.reply;
    if (input.reason === 'injection' && rawQuestion) {
      try {
        const contacts: AllowedContacts = { ...(await getAiContacts()), whatsapp: WHATSAPP_URL };
        reply = blockedReply(rawQuestion.slice(0, 500), lang, await getPassages(lang), contacts) ?? input.reply;
      } catch {
        reply = input.reply;
      }
    }
    return respond({
      answer: reply,
      session_id: session,
      blocked: true,
      kind: 'blocked',
      lang,
      cards: [],
    });
  }
  const text = input.text;

  const contacts: AllowedContacts = { ...(await getAiContacts()), whatsapp: WHATSAPP_URL };

  // Small talk and "who are you" are answered from templates (never as a human).
  const talk = smallTalk(text, lang, contacts);
  if (talk) {
    logCodes('answer', { kind: talk.kind, lang, ms: Date.now() - started });
    return respond(fromGrounded(talk, session));
  }

  // Find the passages of the site that answer the question, then let the site answer.
  const passages = await getPassages(lang);
  const { query, hits } = retrieve(passages, text, previous, lang);
  const grounded = answerFromSite({ text, query, lang, hits, passages, contacts, previous });

  // The model: only to improve a "closest thing on our site" answer, never for a final one.
  const modelEnabled = process.env.AI_USE_MODEL !== '0';
  let model: ModelOutcome = { status: 'skipped' };
  let modelCode: string | undefined;
  if (shouldCallModel(grounded, hits, { modelEnabled })) {
    const request = buildModelRequest({ question: query, lang, hits });
    const res = await callModel({
      url: `${CHAT_API_URL}/chat`,
      headers: { 'Content-Type': 'application/json' },
      // No session id: the wrapped question and the passages must not enter chat-api's per-visitor history.
      body: { question: request.question, session_id: null, locale: lang, context: request.context },
      deadlineMs: MODEL_DEADLINE_MS,
      retry: MODEL_RETRY,
      breaker,
    });
    if (res.status !== 'ok') {
      model = { status: res.status };
      modelCode = res.code;
    } else {
      const data = res.data as { answer?: unknown } | null;
      const reply = typeof data?.answer === 'string' ? data.answer.trim() : '';
      if (!reply) {
        model = { status: 'failed' };
        modelCode = 'empty';
      } else if (/^NO_INFO\W*$/i.test(reply)) {
        model = { status: 'ok', verdict: { text: '', unknown: true, redactions: [] } };
      } else {
        const verdict = checkOutput(reply, await getSiteText(lang), lang, {
          contacts,
          detectUnknown: true,
          visitorText: text,
          expectLang: lang,
          evidence: request.context.map((c) => c.text),
          requireGrounding: true,
        });
        model = { status: 'ok', verdict };
      }
    }
  }

  const final = finalize({ lang, grounded, model, hits, contacts });

  // Codes only. A topic hand-off (price, speed...) is a deliberate answer; a miss is a gap in the site's content.
  const outcome = final.kind === 'handoff' ? (final.unknown ? 'miss' : 'handoff_topic') : final.kind;
  const redactionKinds = model.status === 'ok' ? [...new Set(model.verdict.redactions.map((r) => r.split(':')[0]))].join(',') : '';
  logCodes('answer', {
    kind: outcome,
    topic: final.topic,
    lang,
    model: model.status,
    model_code: modelCode,
    used_model: final.viaModel ? 1 : 0,
    redactions: redactionKinds,
    breaker: breaker.state(),
    ms: Date.now() - started,
  });
  return respond(fromFinal(final, session));
}
