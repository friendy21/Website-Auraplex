import { NextResponse, type NextRequest } from 'next/server';
import { checkInput, checkOutput, type GuardLocale } from '@/lib/ai-guardrails';
import { getSiteText } from '@/lib/knowledge';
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
 * Response { answer, session_id, blocked?, redacted? }  or  { detail } + 4xx/5xx
 */
const CHAT_API_URL = process.env.CHAT_API_URL ?? 'http://127.0.0.1:8091';

const LOCALES: GuardLocale[] = ['en', 'ms', 'zh'];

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

  // One quick retry for a failure that is not a timeout (the model sometimes
  // returns something malformed once and is fine the next time).
  let data: { answer?: string; session_id?: string } | null = null;
  for (const attempt of [1, 2]) {
    try {
      const res = await fetch(`${CHAT_API_URL}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: input.text, session_id: sessionId, locale }),
        signal: AbortSignal.timeout(60_000),
      });
      if (res.status === 429) {
        const j = (await res.json().catch(() => ({}))) as { detail?: string };
        return NextResponse.json({ detail: j.detail ?? 'Rate limit exceeded' }, { status: 429 });
      }
      if (!res.ok) {
        console.error(`[ai-chat] attempt ${attempt}: HTTP ${res.status} ${(await res.text().catch(() => '')).slice(0, 300)}`);
        if (res.status >= 500 && attempt === 1) continue;
        return NextResponse.json({ detail: 'AI service unavailable' }, { status: 502 });
      }
      data = (await res.json()) as { answer?: string; session_id?: string };
      break;
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      console.error(`[ai-chat] attempt ${attempt}: ${err instanceof Error ? err.message : String(err)}`);
      if (name !== 'TimeoutError' && name !== 'AbortError' && attempt === 1) continue;
      return NextResponse.json({ detail: 'AI service unavailable' }, { status: 502 });
    }
  }
  if (!data) return NextResponse.json({ detail: 'AI service unavailable' }, { status: 502 });

  const verdict = checkOutput(data.answer, await getSiteText(locale), locale);
  if (verdict.redactions.length) console.warn(`[ai-guardrail] chat output redacted: ${verdict.redactions.join('; ')}`);

  return NextResponse.json(
    { answer: verdict.text, session_id: data.session_id ?? sessionId, redacted: verdict.redactions.length > 0 },
    { headers: { 'cache-control': 'no-store' } },
  );
}
