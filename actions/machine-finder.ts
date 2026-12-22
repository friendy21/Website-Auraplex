'use server';

import { machineTags, type Machine } from '@/lib/catalog';
import { headers } from 'next/headers';
import { getMachines } from '@/lib/content/machines';
import { checkInput, checkOutput } from '@/lib/ai-guardrails';
import { getAiContacts, getSiteText } from '@/lib/knowledge';
import { allowAiRequest } from '@/lib/rate-limit';
import { storeLead } from '@/lib/kv';

/**
 * Machine Finder — self-hosted rewrite.
 *
 * Previously used Anthropic Claude via streamText. Now calls the self-hosted
 * qwen3 recommender at ${CHAT_API_URL}/recommend. Single-shot (not streaming):
 * send full conversation history + catalog + locale, receive { reply,
 * recommendation }.
 *
 * URL note: this is a Server Action, so the fetch happens INSIDE the Nomad
 * container, not from the browser. That's why CHAT_API_URL is NOT prefixed
 * with NEXT_PUBLIC_ — no need to inline at build time, and the default
 * `http://127.0.0.1:8091` reaches the sibling chat container directly via
 * host networking. Set CHAT_API_URL to the public HTTPS URL only if the
 * website is deployed somewhere that can't reach the chat service on loopback.
 */

const CHAT_API_URL =
  process.env.CHAT_API_URL ?? 'http://127.0.0.1:8091';

type Role = 'user' | 'assistant';

export type MachineFinderResult =
  | {
      ok: true;
      reply: string;
      recommendation: {
        recommendedSlug: string;
        confidence?: 'high' | 'medium' | 'low';
        reasons: string[];
      } | null;
    }
  | {
      ok: false;
      error: string;
      /** rate_limited: the visitor asked too much too fast; unavailable: anything else. */
      reason: 'rate_limited' | 'unavailable';
    };

/**
 * Build the trimmed catalog payload sent to the backend. The backend cares
 * about slug/name/category/tags/summary — not images, generated fields or
 * per-locale copy. Keeping this small keeps the prompt fast.
 *
 * The catalogue is read through lib/content/machines, so the recommender sees
 * the machines as currently published in the content admin (or the built-in
 * catalogue when the admin isn't configured).
 *
 * IMPORTANT: `machineTags(m)` reads `m.nameEn ?? m.name` internally, so we
 * MUST pass the un-localized Machine object here (which is what getMachines returns).
 * The `name` we send to the backend uses the same fallback so the recommender
 * sees a stable English name regardless of the caller's locale.
 */
function buildCatalogPayload(machines: readonly Machine[]) {
  return machines.map((m) => {
    const tags = machineTags(m);
    return {
      slug: m.slug,
      name: m.nameEn ?? m.name,
      category: m.category,
      tags: tags.length ? tags : undefined,
      summary: m.summary || undefined,
    };
  });
}

export async function machineFinderRecommend(
  history: { role: Role; content: string }[],
  locale: 'en' | 'ms' | 'zh' = 'en',
): Promise<MachineFinderResult> {
  if (history.length === 0) {
    return { ok: false, error: 'History cannot be empty', reason: 'unavailable' };
  }

  if (!allowAiRequest(await headers(), 'finder')) {
    return { ok: false, error: 'Rate limit exceeded', reason: 'rate_limited' };
  }

  // Guardrails (lib/ai-guardrails.ts): screen the visitor's newest message
  // before it reaches the model, and cap what each turn can contain.
  const last = history[history.length - 1];
  if (last.role === 'user') {
    const verdict = checkInput(last.content, locale);
    if (!verdict.ok) {
      console.warn(`[ai-guardrail] finder input blocked: ${verdict.reason}`);
      return { ok: true, reply: verdict.reply, recommendation: null };
    }
    history = [...history.slice(0, -1), { role: 'user', content: verdict.text }];
  }
  history = history.slice(-12).map((m) => ({ role: m.role, content: m.content.slice(0, 1500) }));

  const body = JSON.stringify({
    history,
    catalog: buildCatalogPayload(await getMachines()),
    locale,
  });

  // The recommender is a language model: now and then a request fails for no
  // lasting reason (a malformed answer, a restart). One quick retry fixes most
  // of those; a timeout or a rate limit is not retried.
  let lastError = 'Unknown error';
  for (const attempt of [1, 2]) {
    try {
      const res = await fetch(`${CHAT_API_URL}/recommend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        // Recommender: ~15-30s cold, 3-10s warm. Guard against proxy trims.
        signal: AbortSignal.timeout(90_000),
      });

      if (res.status === 429) {
        const j = (await res.json().catch(() => ({}))) as { detail?: string };
        return { ok: false, error: j.detail ?? 'Rate limit exceeded', reason: 'rate_limited' };
      }

      if (!res.ok) {
        const detail = (await res.text().catch(() => '')).slice(0, 300);
        lastError = `Backend error (${res.status})`;
        // Shown in the Nomad logs, so a failure can be traced to its cause.
        console.error(`[machine-finder] attempt ${attempt}: HTTP ${res.status} ${detail}`);
        if (res.status >= 500 && attempt === 1) continue;
        return { ok: false, error: lastError, reason: 'unavailable' };
      }

      const data = (await res.json()) as {
        reply: string;
        recommendation:
          | {
              recommendedSlug: string;
              confidence?: 'high' | 'medium' | 'low';
              reasons: string[];
            }
          | null;
      };

      // Guardrails: only figures the website itself states may reach the
      // visitor, and the recommended machine must really be in the catalogue.
      const siteText = await getSiteText(locale);
      const contacts = await getAiContacts();
      const reply = (data.reply ?? '').trim() ? checkOutput(data.reply, siteText, locale, { contacts }) : null;
      const catalogue = await getMachines();
      const rec =
        data.recommendation && catalogue.some((m) => m.slug === data.recommendation?.recommendedSlug)
          ? {
              ...data.recommendation,
              // A reason with anything unsupported is dropped; the rest are shown
              // as checked, so contact details keep their published form.
              reasons: (data.recommendation.reasons ?? [])
                .map((r) => checkOutput(r, siteText, locale, { contacts }))
                .filter((v) => v.redactions.length === 0 && v.text)
                .map((v) => v.text),
            }
          : null;
      if (reply?.redactions.length) {
        console.warn(`[ai-guardrail] finder output redacted: ${reply.redactions.join('; ')}`);
      }
      return { ok: true, reply: reply?.text ?? '', recommendation: rec };
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Unknown error';
      console.error(`[machine-finder] attempt ${attempt}: ${lastError}`);
      const timedOut = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
      if (!timedOut && attempt === 1) continue;
      break;
    }
  }
  return { ok: false, error: lastError, reason: 'unavailable' };
}

/**
 * Persist a completed machine-finder session as a lead once a recommendation
 * has been produced. Best-effort: `lib/kv` is a stub that discards the lead
 * (see the README §Runtime data). Wire this to Resend in a follow-up commit
 * if these leads become commercially important.
 */
export async function recordMachineFinderLead(input: {
  recommendedSlug: string;
  locale: string;
  transcript: { role: Role; content: string }[];
}): Promise<void> {
  try {
    await storeLead({
      kind: 'machine-finder',
      locale: input.locale,
      data: {
        recommendedSlug: input.recommendedSlug,
        transcript: input.transcript,
      },
    });
  } catch {
    // KV unconfigured / unreachable — non-fatal.
  }
}
