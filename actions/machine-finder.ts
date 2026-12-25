'use server';

import { machineTags, type Machine } from '@/lib/catalog';
import { localizeMachine } from '@/lib/catalog-i18n';
import { headers } from 'next/headers';
import { getMachines } from '@/lib/content/machines';
import { MAX_INPUT_CHARS, checkInput, checkOutput } from '@/lib/ai-guardrails';
import { resolveLang, type Lang } from '@/lib/ai-language';
import { callModel, createBreaker } from '@/lib/model-call';
import { reconcile, recommendByRules, type FinderTurn, type MachineFacts } from '@/lib/machine-recommend';
import { getAiContacts, getSiteText } from '@/lib/knowledge';
import { allowAiRequest } from '@/lib/rate-limit';
import { storeLead } from '@/lib/kv';
import { WHATSAPP_NUMBER } from '@/lib/utils';

/**
 * Machine Finder.
 *
 * The self-hosted qwen3 recommender at ${CHAT_API_URL}/recommend is optional.
 * lib/machine-recommend.ts holds a deterministic recommender over the
 * catalogue, so the visitor always gets a next question, a real machine or an
 * honest hand-off, whether /recommend is down, slow, answers in the wrong
 * language, invents a figure or names a machine that does not exist. The
 * model's reply is used only when it passes every check (reconcile).
 *
 * URL note: this is a Server Action, so the fetch happens INSIDE the Nomad
 * container, not from the browser. That's why CHAT_API_URL is NOT prefixed
 * with NEXT_PUBLIC_ — no need to inline at build time, and the default
 * `http://127.0.0.1:8091` reaches the sibling chat container directly via
 * host networking. Set CHAT_API_URL to the public HTTPS URL only if the
 * website is deployed somewhere that can't reach the chat service on loopback.
 *
 * AI_USE_MODEL=0 turns the model off: the site then answers on its own.
 *
 * Nothing here logs what the visitor wrote or what was answered: logs carry
 * codes only. (A 'use server' file may export only async functions and types;
 * the breaker and the constants below stay private on purpose.)
 */

const CHAT_API_URL = process.env.CHAT_API_URL ?? 'http://127.0.0.1:8091';
const MODEL_ENABLED = process.env.AI_USE_MODEL !== '0';

/** Total time the model gets; after that the visitor gets the rules answer. */
const MODEL_DEADLINE_MS = 25_000;
const MAX_TURNS = 12;
const MAX_TURN_CHARS = 1500;
const LOCALES: readonly Lang[] = ['en', 'ms', 'zh'];

/** One breaker for this process: three failures in a row stop calls for a minute, then one probe. */
const breaker = createBreaker();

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
      /** Who wrote the reply: the language model (checked) or the site's own rules. */
      source?: 'model' | 'rules';
      /** We do not list a machine for what was described: the reply hands off to the team. */
      noMatch?: boolean;
      /** Language of the reply (the visitor's own, which may differ from the page's). */
      lang?: Lang;
    }
  | {
      ok: false;
      error: string;
      /** rate_limited: the visitor asked too much too fast; unavailable: anything else. */
      reason: 'rate_limited' | 'unavailable';
    };

/** Only if even the catalogue cannot be read: a plain hand-off, never a blank error. */
const STATIC_REPLY: Record<Lang, string> = {
  en: "I can't load the machine list right now. Please browse our machines, or ask our team directly on WhatsApp.",
  ms: 'Saya tidak dapat memuatkan senarai mesin sekarang. Sila lihat mesin kami, atau tanya pasukan kami terus di WhatsApp.',
  zh: '我暂时无法加载机器列表。请浏览我们的机器，或通过 WhatsApp 直接咨询我们的团队。',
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

/** The same machines as plain facts for the rules, with name and summary in the visitor's language. */
function toFacts(machines: readonly Machine[], lang: Lang): MachineFacts[] {
  return machines.map((m) => {
    const local = localizeMachine(m, lang);
    return {
      slug: m.slug,
      name: local.name,
      nameEn: m.nameEn ?? m.name,
      category: m.category,
      summary: local.summary,
      summaryEn: m.summary,
      tags: machineTags(m),
    };
  });
}

/**
 * What the client sent, reduced to well-formed turns (the client is not trusted).
 * Text is cut to what the guard would keep anyway BEFORE anything reads it (the
 * language detector, the rules), so a huge message costs nothing: a visitor's turn
 * to the input limit, an assistant turn to one character over its limit so that
 * an over-long one can still be recognised and dropped.
 */
function wellFormed(raw: unknown): FinderTurn[] {
  if (!Array.isArray(raw)) return [];
  const out: FinderTurn[] = [];
  for (const item of raw.slice(-MAX_TURNS)) {
    if (!item || typeof item !== 'object') continue;
    const { role, content } = item as { role?: unknown; content?: unknown };
    if (typeof content !== 'string') continue;
    if (role === 'user') out.push({ role, content: content.slice(0, MAX_INPUT_CHARS) });
    else if (role === 'assistant') out.push({ role, content: content.slice(0, MAX_TURN_CHARS + 1) });
  }
  return out;
}

export async function machineFinderRecommend(
  history: { role: Role; content: string }[],
  locale: 'en' | 'ms' | 'zh' = 'en',
): Promise<MachineFinderResult> {
  const ui: Lang = LOCALES.includes(locale) ? locale : 'en';
  const turns = wellFormed(history);
  if (turns.length === 0) {
    return { ok: false, error: 'History cannot be empty', reason: 'unavailable' };
  }

  try {
    if (!allowAiRequest(await headers(), 'finder')) {
      return { ok: false, error: 'Rate limit exceeded', reason: 'rate_limited' };
    }
    return await recommend(turns, ui);
  } catch {
    // Anything unexpected (the catalogue could not be read, say): a plain hand-off, not an error page.
    console.error('[machine-finder] error code=unexpected');
    const lang = resolveLang(turns.filter((t) => t.role === 'user').at(-1)?.content ?? '', ui);
    return { ok: true, reply: STATIC_REPLY[lang], recommendation: null, source: 'rules', noMatch: false, lang };
  }
}

async function recommend(turns: FinderTurn[], ui: Lang): Promise<MachineFinderResult> {
  // The visitor's own language leads: someone on /en who writes in Malay gets Malay.
  const lastUser = [...turns].reverse().find((t) => t.role === 'user');
  const lang = resolveLang(lastUser?.content ?? '', ui);

  // Guardrails (lib/ai-guardrails.ts): every turn is screened before it can reach
  // the model, and what each turn may contain is capped. A turn that fails is
  // dropped; if it is the newest one the visitor gets the refusal instead.
  // Assistant turns come from the browser too, so a forged one is screened the same way.
  const history: FinderTurn[] = [];
  for (const [i, turn] of turns.entries()) {
    if (turn.role === 'assistant') {
      if (!turn.content.trim() || turn.content.length > MAX_TURN_CHARS) continue;
      if (!checkInput(turn.content, lang).ok) continue;
      history.push({ role: 'assistant', content: turn.content.trim() });
      continue;
    }
    const verdict = checkInput(turn.content, lang);
    if (!verdict.ok) {
      if (verdict.reason !== 'empty') console.warn(`[ai-guardrail] finder input blocked: ${verdict.reason}`);
      if (i === turns.length - 1 && verdict.reason !== 'empty') {
        return { ok: true, reply: verdict.reply, recommendation: null, source: 'rules', noMatch: false, lang };
      }
      continue;
    }
    history.push({ role: 'user', content: verdict.text });
  }

  const machines = await getMachines();
  const facts = toFacts(machines, lang);

  // The rules are instant. When they already have a confident recommendation, or
  // there is nothing to recommend, the model would only add waiting time and risk.
  const rules = recommendByRules(history, facts, lang);
  const hasUser = history.some((t) => t.role === 'user');
  const askModel = MODEL_ENABLED && hasUser && !rules.noMatch && rules.recommendation?.confidence !== 'high';

  let model: Parameters<typeof reconcile>[0]['model'] = { status: 'skipped' };
  if (askModel) {
    const res = await callModel({
      url: `${CHAT_API_URL}/recommend`,
      headers: { 'Content-Type': 'application/json' },
      body: {
        history: history.map((t) => ({ role: t.role, content: t.content.slice(0, MAX_TURN_CHARS) })),
        catalog: buildCatalogPayload(machines),
        locale: lang,
        ui_locale: ui,
      },
      deadlineMs: MODEL_DEADLINE_MS,
      // One more try only for a quick failure (a restart, a malformed answer), never for a timeout.
      retry: { fastFailMs: 3_000, minRemainingMs: 10_000 },
      breaker,
    });
    if (res.status === 'ok') model = { status: 'ok', data: res.data };
    else {
      model = { status: res.status };
      console.warn(`[machine-finder] model ${res.status} code=${res.code} ms=${res.elapsedMs}`);
    }
  }

  // The guard needs the site text (figures are checked against it) and our contact
  // details. If they cannot be read, the model's reply is not trusted at all.
  let siteText = '';
  let contacts: Awaited<ReturnType<typeof getAiContacts>> | undefined;
  try {
    const [text, own] = await Promise.all([getSiteText(lang), getAiContacts()]);
    siteText = text;
    // Our WhatsApp link is ours: the guard must not strip it from a reply.
    contacts = { ...own, whatsapp: `https://wa.me/${WHATSAPP_NUMBER}` };
  } catch {
    console.error('[machine-finder] error code=site_text');
    if (model.status === 'ok') model = { status: 'failed' };
  }

  const visitorText = history
    .filter((t) => t.role === 'user')
    .map((t) => t.content)
    .join(' ');
  const out = reconcile({
    history,
    lang,
    machines: facts,
    model,
    check: (text) => {
      const v = checkOutput(text, siteText, lang, { contacts, detectUnknown: true, visitorText, expectLang: lang });
      if (v.redactions.length) console.warn(`[ai-guardrail] finder output redacted: ${v.redactions.map((r) => r.split(':')[0]).join(',')}`);
      return { text: v.text, redactions: v.redactions, unknown: v.unknown, wrongLanguage: v.wrongLanguage, handoffOnly: v.handoffOnly };
    },
  });

  console.info(`[machine-finder] source=${out.source} lang=${lang} model=${model.status} recommended=${out.recommendation ? 1 : 0} no_match=${out.noMatch ? 1 : 0}`);
  return {
    ok: true,
    reply: out.reply,
    recommendation: out.recommendation,
    source: out.source,
    noMatch: out.noMatch,
    lang,
  };
}

/**
 * Persist a completed machine-finder session as a lead once a recommendation
 * has been produced. Best-effort: `lib/kv` is a stub that discards the lead
 * (see the README §Runtime data). Wire this to Resend in a follow-up commit
 * if these leads become commercially important.
 *
 * The browser supplies every field, so the machine must exist in the
 * catalogue and the transcript is capped before anything is stored.
 */
export async function recordMachineFinderLead(input: {
  recommendedSlug: string;
  locale: string;
  transcript: { role: Role; content: string }[];
}): Promise<void> {
  try {
    if (!input || typeof input.recommendedSlug !== 'string') return;
    const machines = await getMachines();
    if (!machines.some((m) => m.slug === input.recommendedSlug)) return;
    const locale = LOCALES.includes(input.locale as Lang) ? input.locale : 'en';
    const transcript = wellFormed(input.transcript).map((t) => ({ role: t.role, content: t.content.slice(0, MAX_TURN_CHARS) }));
    await storeLead({
      kind: 'machine-finder',
      locale,
      data: {
        recommendedSlug: input.recommendedSlug,
        transcript,
      },
    });
  } catch {
    // KV unconfigured / unreachable — non-fatal.
  }
}
