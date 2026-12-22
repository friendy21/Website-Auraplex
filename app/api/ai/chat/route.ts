import { NextResponse, type NextRequest } from 'next/server';
import { checkInput, checkOutput, type GuardLocale } from '@/lib/ai-guardrails';
import { getAiContacts, getPassages, getSiteText } from '@/lib/knowledge';
import { cardTitle, directAnswer, searchPassages, type PassageHit } from '@/lib/site-search';
import { allowAiRequest } from '@/lib/rate-limit';

/**
 * POST /api/ai/chat — the AI assistant widget's only way to the AI service.
 *
 *   visitor's browser  →  this route  →  chat-api (/chat)
 *
 * Going through here (instead of the browser calling chat-api directly) is
 * what makes the guardrails enforceable: every question is screened before it
 * reaches the model, and every answer is checked against the website's own
 * text before the visitor sees it. See lib/ai-guardrails.ts.
 *
 * Request  { question, session_id?, locale }
 * Response { answer, session_id, blocked?, redacted?, unknown?, source? }  or  { detail } + 4xx/5xx
 *   unknown: the model had no answer; `answer` is our pointer to the closest pages and the team.
 *   source:  the answer is the site's own FAQ entry, given word for word because the model
 *            had no answer (or could not be reached) and the FAQ answers the question.
 *
 * The website does the finding: the passages of the site that best answer the
 * question are sent to the AI service as `context`, so it answers from text it can
 * see (lib/site-search.ts). A service that does not know `context` ignores it; one
 * that rejects it (HTTP 422) is retried without, and not sent it again.
 */
const CHAT_API_URL = process.env.CHAT_API_URL ?? 'http://127.0.0.1:8091';

const LOCALES: GuardLocale[] = ['en', 'ms', 'zh'];

/** Passages sent along with the question, and the most text taken from each. */
const CONTEXT_PASSAGES = 4;
const CONTEXT_CHARS = 700;
/** Below this the passages are only loosely related and would mislead more than help. */
const CONTEXT_MIN_COVERAGE = 0.25;
let sendContext = true;

function contextFor(hits: PassageHit[]) {
  const top = hits[0];
  if (!top || top.coverage < CONTEXT_MIN_COVERAGE) return [];
  return hits
    .filter((h) => h.score >= top.score * 0.4)
    .slice(0, CONTEXT_PASSAGES)
    .map((h) => ({
      title: h.passage.heading ?? cardTitle(h.passage.title),
      url: h.passage.url,
      text: h.passage.text.slice(0, CONTEXT_CHARS),
    }));
}

export async function POST(req: NextRequest) {
  let body: { question?: unknown; session_id?: unknown; locale?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ detail: 'Invalid request' }, { status: 400 });
  }
  const locale = (LOCALES as unknown[]).includes(body.locale) ? (body.locale as GuardLocale) : 'en';
  const sessionId = typeof body.session_id === 'string' && body.session_id.length <= 100 ? body.session_id : null;

  if (!allowAiRequest(req.headers, 'chat')) {
    return NextResponse.json({ detail: 'Rate limit exceeded' }, { status: 429 });
  }

  const input = checkInput(body.question, locale);
  if (!input.ok) {
    // Never reaches the model. Logged by category only — no visitor text.
    console.warn(`[ai-guardrail] chat input blocked: ${input.reason}`);
    return NextResponse.json({ answer: input.reply, session_id: sessionId, blocked: true });
  }

  // Find the passages of the site that answer the question.
  const hits = searchPassages(await getPassages(locale), input.text);
  const context = contextFor(hits);

  // When the model has no answer, or cannot be reached, the site's own FAQ may
  // have it: give that entry word for word rather than a shrug.
  const fromFaq = () => {
    const faq = directAnswer(hits);
    if (!faq) return null;
    console.warn('[ai-chat] answered from the FAQ');
    return NextResponse.json(
      {
        answer: faq.passage.text,
        session_id: sessionId,
        redacted: false,
        unknown: false,
        source: { title: faq.passage.heading, path: faq.passage.path },
      },
      { headers: { 'cache-control': 'no-store' } },
    );
  };

  // One quick retry for a failure that is not a timeout (the model sometimes
  // returns something malformed once and is fine the next time).
  let data: { answer?: string; session_id?: string } | null = null;
  for (const attempt of [1, 2]) {
    try {
      const withContext = sendContext && context.length > 0;
      const res = await fetch(`${CHAT_API_URL}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: input.text, session_id: sessionId, locale, ...(withContext ? { context } : {}) }),
        signal: AbortSignal.timeout(60_000),
      });
      if (res.status === 429) {
        const j = (await res.json().catch(() => ({}))) as { detail?: string };
        return NextResponse.json({ detail: j.detail ?? 'Rate limit exceeded' }, { status: 429 });
      }
      if (res.status === 422 && withContext) {
        // A strict service that does not accept the extra field: stop sending it.
        sendContext = false;
        console.error('[ai-chat] the AI service rejects "context"; sending questions without it');
        continue;
      }
      if (!res.ok) {
        console.error(`[ai-chat] attempt ${attempt}: HTTP ${res.status} ${(await res.text().catch(() => '')).slice(0, 300)}`);
        if (res.status >= 500 && attempt === 1) continue;
        return fromFaq() ?? NextResponse.json({ detail: 'AI service unavailable' }, { status: 502 });
      }
      data = (await res.json()) as { answer?: string; session_id?: string };
      break;
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      console.error(`[ai-chat] attempt ${attempt}: ${err instanceof Error ? err.message : String(err)}`);
      if (name !== 'TimeoutError' && name !== 'AbortError' && attempt === 1) continue;
      return fromFaq() ?? NextResponse.json({ detail: 'AI service unavailable' }, { status: 502 });
    }
  }
  if (!data) return fromFaq() ?? NextResponse.json({ detail: 'AI service unavailable' }, { status: 502 });

  const verdict = checkOutput(data.answer, await getSiteText(locale), locale, {
    contacts: await getAiContacts(),
    detectUnknown: true,
  });
  if (verdict.redactions.length) console.warn(`[ai-guardrail] chat output redacted: ${verdict.redactions.join('; ')}`);
  // The "unanswered questions" signal (counts only, never the visitor's words).
  if (verdict.unknown) {
    console.warn('[ai-guardrail] chat answer: no information');
    const faq = fromFaq();
    if (faq) return faq;
  }

  return NextResponse.json(
    {
      answer: verdict.text,
      session_id: data.session_id ?? sessionId,
      redacted: verdict.redactions.length > 0,
      unknown: verdict.unknown,
    },
    { headers: { 'cache-control': 'no-store' } },
  );
}
