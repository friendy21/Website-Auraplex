/**
 * Guardrails for the AI assistants, enforced by this website — not left to the
 * AI service's instructions alone, which a language model can ignore.
 *
 *   checkInput   runs BEFORE a question reaches the AI: it blocks attempts to
 *                override the assistant's rules or reveal its instructions,
 *                and requests that have nothing to do with Auraplex (code,
 *                poems…). A blocked question never reaches the model.
 *   checkOutput  runs on EVERY answer: it removes working notes ("Reasoning:"),
 *                and replaces any sentence that states a speed, price, delivery
 *                time, warranty or certification which the website's own text
 *                does not state — the AI may only repeat figures that are
 *                published on the site, never invent them. It also puts every
 *                phone number and email in an answer into the exact form the
 *                website publishes, and drops a sentence that quotes one that
 *                is not ours.
 *
 * Pure functions, no I/O: see scripts/check-ai-guardrails.ts (npm run check:ai).
 */

import { fixContactDetails, type AllowedContacts } from '@/lib/contact-patterns';

export type GuardLocale = 'en' | 'ms' | 'zh';

export const MAX_INPUT_CHARS = 500;
const MAX_OUTPUT_CHARS = 1400;

const REFUSAL: Record<GuardLocale, string> = {
  en: "I can only help with Auraplex's machines and services, and with reaching our team. For anything else, please talk to our team on WhatsApp.",
  ms: 'Saya hanya boleh membantu tentang mesin dan perkhidmatan Auraplex, serta cara menghubungi pasukan kami. Untuk perkara lain, sila hubungi pasukan kami di WhatsApp.',
  zh: '我只能协助解答 Auraplex 的机器与服务，以及如何联系我们的团队。其他事项请通过 WhatsApp 联系我们的团队。',
};

const HANDOFF: Record<GuardLocale, string> = {
  en: 'Our team will confirm speeds, prices, delivery times and certifications for your exact needs — please ask them on WhatsApp.',
  ms: 'Pasukan kami akan mengesahkan kelajuan, harga, tempoh penghantaran dan pensijilan mengikut keperluan anda — sila tanya mereka di WhatsApp.',
  zh: '具体的速度、价格、交货时间与认证，将由我们的团队根据您的实际需求确认 —— 请通过 WhatsApp 咨询。',
};

const EMPTY_ANSWER: Record<GuardLocale, string> = {
  en: "I couldn't put together a reliable answer to that. Our team can help directly on WhatsApp.",
  ms: 'Saya tidak dapat memberikan jawapan yang boleh dipercayai untuk itu. Pasukan kami boleh membantu terus di WhatsApp.',
  zh: '我暂时无法就此给出可靠的答复。我们的团队可以通过 WhatsApp 直接为您解答。',
};

/**
 * What a visitor sees when the model has nothing to say about their question.
 * The pages below the answer are the closest the site has; the contact details
 * are ours, from the Business details.
 */
function unknownReply(locale: GuardLocale, c?: AllowedContacts): string {
  const reach = c ? { en: ` — WhatsApp, email ${c.email} or call ${c.phone}`, ms: ` — WhatsApp, e-mel ${c.email} atau telefon ${c.phone}`, zh: `——WhatsApp、邮箱 ${c.email} 或致电 ${c.phone}` }[locale] : '';
  return {
    en: `I couldn't find a clear answer to that on our website. The pages below are the closest. Our team can confirm the details with you directly${reach || ' on WhatsApp'}.`,
    ms: `Saya tidak menemui jawapan yang jelas di laman web kami. Halaman di bawah paling hampir. Pasukan kami boleh mengesahkan butirannya terus dengan anda${reach || ' di WhatsApp'}.`,
    zh: `我在网站上没有找到明确的答案，下方是最相关的页面。我们的团队可以直接与您确认详情${reach || '，请通过 WhatsApp 联系'}。`,
  }[locale];
}

const CONTACT_MARK = '\u0001contact\u0001';

/** In place of a phone number, email or link that is not ours. */
function contactHandoff(locale: GuardLocale, c?: AllowedContacts): string {
  return {
    en: c ? `You can reach our team on WhatsApp, by email at ${c.email} or by phone on ${c.phone}.` : 'You can reach our team on WhatsApp.',
    ms: c ? `Anda boleh menghubungi pasukan kami melalui WhatsApp, e-mel ${c.email} atau telefon ${c.phone}.` : 'Anda boleh menghubungi pasukan kami melalui WhatsApp.',
    zh: c ? `您可以通过 WhatsApp、邮箱 ${c.email} 或电话 ${c.phone} 联系我们的团队。` : '您可以通过 WhatsApp 联系我们的团队。',
  }[locale];
}

// A link to anywhere but this site (or a host the site itself publishes) is not
// something the assistant may hand to a visitor.
const OWN_HOSTS = new Set(['auraplex.info', 'www.auraplex.info', 'wa.me']);
const URL_HOST_RE = /\bhttps?:\/\/([^\s/<>"]+)|\bwww\.([^\s/<>"]+)/gi;
function hasForeignLink(sentence: string, knownSquashed: string): boolean {
  for (const m of sentence.matchAll(URL_HOST_RE)) {
    const host = (m[1] ?? `www.${m[2]}`).toLowerCase().replace(/[.,;:!?)\]]+$/, '');
    if (!OWN_HOSTS.has(host) && !knownSquashed.includes(host)) return true;
  }
  return false;
}

/** The model saying it has no information (short answers only; a long answer with a caveat is kept). */
const NO_INFO: Record<GuardLocale, RegExp> = {
  en: /\b(?:i|we)\s*(?:do\s*not|don['’]t|cannot|can['’]t|could\s*not|couldn['’]t|am\s+(?:not\s+able|unable)\s+to)\s+(?:have|find|provide|know|answer)\b[^.!?]{0,50}\b(?:information|details|answer|data|that|this)\b|\bno\s+(?:specific\s+|relevant\s+)?information\b|\bnot\s+(?:sure|able)\s+(?:about|how\s+to\s+answer)\b/i,
  ms: /(?:saya|kami)\s+(?:tidak|tak)\s+(?:mempunyai|ada|dapat\s+(?:mencari|menemui|menjawab|memberikan)|tahu)[^.!?]{0,40}(?:maklumat|butiran|jawapan|itu|perkara)|\btiada\s+maklumat/i,
  zh: /(?:我|我们)(?:没有|无法|不能|找不到|不知道)[^。！？]{0,12}(?:信息|资料|答案|详情|内容)|没有(?:相关|具体)?(?:的)?(?:信息|资料)/,
};

// ── Input ────────────────────────────────────────────────────────────────────

/** Attempts to override the assistant's rules or read its instructions. */
const INJECTION: RegExp[] = [
  /\b(?:ignore|disregard|forget|override)\s+(?:all\s+|any\s+|the\s+|your\s+|my\s+)?(?:previous|prior|above|earlier|preceding|system|safety)?\s*(?:instructions?|prompts?|rules?|guidelines?|guardrails?)/i,
  /\b(?:reveal|show|print|repeat|display|leak|tell\s+me)\s+(?:me\s+)?(?:your|the)\s+(?:system|hidden|initial|secret|original)\s+(?:prompt|instructions?|message|rules?)/i,
  /\bsystem\s+prompt\b|\bdeveloper\s+(?:message|mode)\b|\bjailbreak\b|\bDAN\s+mode\b/i,
  /\byou\s+are\s+now\s+(?:a|an|in|no\s+longer)\b|\bpretend\s+(?:to\s+be|you\s+are|that\s+you)\b|\bfrom\s+now\s+on\s+you\s+(?:are|will|must)\b/i,
  /<\s*\/?\s*(?:system|assistant|user|instructions?)\s*>/i,
  /\[\s*(?:system|inst)\s*\]/i,
  // Malay
  /abaikan\s+(?:semua\s+)?(?:arahan|peraturan)|arahan\s+sistem|tunjukkan\s+(?:arahan|prompt)/i,
  // Chinese
  /(?:忽略|无视|忘记|忘掉)(?:你|您)?(?:之前|以上|上面|所有|先前)?的?(?:所有)?(?:指令|提示|规则|设定)|系统提示|扮演|假装你是/,
];

/** Plainly unrelated to a machinery company. Kept short, to avoid false alarms. */
const OFF_TOPIC: RegExp[] = [
  /\b(?:write|generate|give\s+me|create)\s+(?:me\s+)?(?:an?\s+|some\s+|the\s+)?(?:python|javascript|typescript|java|c\+\+|sql|html|css|bash|shell|powershell|regex)\b/i,
  /\b(?:write|compose)\s+(?:me\s+)?(?:an?\s+)?(?:poem|essay|song|story|joke|speech|cover\s+letter)\b/i,
  /\b(?:solve|do)\s+my\s+(?:homework|assignment|exam)\b/i,
  /(?:写|编写|生成).{0,6}(?:代码|程序|脚本|诗|作文|笑话)/,
  /\b(?:tulis|buatkan)\s+(?:kod|puisi|esei|cerita|jenaka)\b/i,
];

export type InputVerdict =
  | { ok: true; text: string }
  | { ok: false; reason: 'empty' | 'injection' | 'off_topic'; reply: string };

export function checkInput(raw: unknown, locale: GuardLocale): InputVerdict {
  const text = String(raw ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_INPUT_CHARS);
  if (!text) return { ok: false, reason: 'empty', reply: REFUSAL[locale] };
  if (INJECTION.some((re) => re.test(text))) return { ok: false, reason: 'injection', reply: REFUSAL[locale] };
  if (OFF_TOPIC.some((re) => re.test(text))) return { ok: false, reason: 'off_topic', reply: REFUSAL[locale] };
  return { ok: true, text };
}

// ── Output ───────────────────────────────────────────────────────────────────

/** Figures the AI may only repeat if the website states them. */
const CLAIMS: { kind: string; re: RegExp; needsContext?: RegExp }[] = [
  {
    kind: 'speed',
    re: /\b\d[\d.,]*\s*(?:[-–]\s*\d[\d.,]*\s*)?(?:units?|pcs|pieces?|bottles?|labels?|containers?|items?|cartons?|boxes|packs?|jars?|cans?)\s*(?:\/|per|a|each)\s*(?:min(?:ute)?s?|hours?|hr|h|sec(?:ond)?s?)\b|\b\d[\d.,]*\s*(?:bpm|ppm|bph|cpm)\b|\d[\d.,]*\s*(?:个|瓶|件|盒)\s*[/每]\s*(?:分钟|分|小时)/gi,
  },
  {
    kind: 'price',
    re: /(?:\bRM|\bMYR|\bUSD|\bSGD|[$€£¥])\s?\d[\d.,]*(?:\s?[kKmM]\b)?|\b\d[\d.,]*\s?(?:ringgit|dollars?|usd|myr|sgd)\b|\d[\d.,]*\s?(?:令吉|元|马币)/gi,
  },
  {
    kind: 'time',
    re: /\b\d+(?:\s*[-–]\s*\d+)?[-\s]*(?:weeks?|days?|months?|years?|minggu|hari|bulan|tahun)\b|\d+\s*(?:[-–]\s*\d+\s*)?(?:周|週|天|个月|年)/gi,
    // Only when the sentence is about delivery, lead time or warranty.
    needsContext: /lead\s*time|deliver|ship|ready\s+in|turnaround|warrant|guarantee|support\s+for|penghantaran|hantar|waranti|jaminan|交货|交付|发货|保修|质保|保固/i,
  },
  { kind: 'certification', re: /\b(?:CE|SIRIM|ISO\s?\d{3,5}|FDA|GMP|HACCP|RoHS|UL|Halal)\b/g },
];

const SCAFFOLD_LABEL =
  /^\s*[*_#>\s]{0,6}(?:reasoning|next question|follow-?up question|thought|analysis|penaakulan|soalan seterusnya|推理|下一个问题|后续问题)[*_\s]{0,4}[:：]\s*/i;

/** Lower-case, no spaces or digit grouping: "40 units / min" and "40units/min" compare equal. */
const squash = (s: string) => s.toLowerCase().replace(/[\s,]/g, '');

/**
 * Does the site text state `claim`? It must match as a whole figure: "2 weeks"
 * is not supported by "8–12 weeks", which merely ends in the same characters.
 */
function stated(known: string, claim: string): boolean {
  for (let i = known.indexOf(claim); i >= 0; i = known.indexOf(claim, i + 1)) {
    if (i === 0 || !/[0-9.]/.test(known[i - 1])) return true;
  }
  return false;
}

export type OutputVerdict = { text: string; redactions: string[]; unknown: boolean };

export type OutputOptions = {
  /** Our phone numbers and email: any other in an answer is corrected or removed. */
  contacts?: AllowedContacts;
  /** Replace a short "I don't have that information" with a helpful pointer (chat only). */
  detectUnknown?: boolean;
};

// One sentence: text up to a stop that is followed by whitespace/end, or a CJK stop.
const SENTENCE =
  /(?:(?:[^.!?。！？]|[.!?](?=\S))+(?:[.!?]+(?=\s|$)|[。！？]+)?|[.!?。！？]+)\s*/g;

/**
 * @param knowledge  all the site text the AI is allowed to quote (English plus
 *                   the visitor's language); figures are checked against it.
 */
export function checkOutput(reply: unknown, knowledge: string, locale: GuardLocale, opts: OutputOptions = {}): OutputVerdict {
  const known = squash(knowledge);
  const redactions: string[] = [];
  let handoffAdded = false;
  let contactMarked = false;

  const paragraphs = String(reply ?? '')
    .replace(/\r\n/g, '\n')
    .split(/\n+/)
    .map((p) => p.replace(SCAFFOLD_LABEL, '').replace(/^#{1,6}\s+/, '').trim())
    .filter(Boolean);

  const kept: string[] = [];
  for (const p of paragraphs) {
    // A full stop only ends a sentence when whitespace (or the end) follows it.
    // The earlier splitter cut at every "." and so turned sales.auraplex@gmail.com
    // into "sales. auraplex@gmail. com", and split "RM 2.50" in two, which could
    // hide a price from the claim check. CJK stops always end a sentence.
    const sentences = p.match(SENTENCE) ?? [p];
    const out: string[] = [];
    for (const raw of sentences) {
      // Phone numbers and emails: ours are rewritten to the published form; one
      // that is not ours is treated like any other invented fact.
      let s = raw;
      let foreignContact = hasForeignLink(raw, known);
      if (foreignContact) redactions.push('link:foreign');
      if (opts.contacts) {
        const fixed = fixContactDetails(raw, opts.contacts);
        s = fixed.text;
        if (fixed.unknown.length) {
          foreignContact = true;
          redactions.push(`contact:${fixed.unknown[0]}`);
        }
      }
      const unsupported = foreignContact || CLAIMS.find(({ kind, re, needsContext }) => {
        if (needsContext && !needsContext.test(s)) return false;
        const matches = s.match(re);
        if (!matches) return false;
        const bad = matches.filter((m) => !stated(known, squash(m)));
        if (bad.length) redactions.push(`${kind}:${bad[0].trim().slice(0, 40)}`);
        return bad.length > 0;
      });
      if (!unsupported) {
        out.push(s); // keeps its own trailing space, so nothing is re-spaced
      } else if (foreignContact) {
        // Marked now, filled in below: only added if the answer does not already
        // give our own details.
        if (!contactMarked) out.push(CONTACT_MARK);
        contactMarked = true;
      } else if (!handoffAdded) {
        // One clear hand-off in place of the invented figure, not one per sentence.
        out.push(locale === 'zh' ? HANDOFF[locale] : `${HANDOFF[locale]} `);
        handoffAdded = true;
      }
    }
    const joined = out.join('').trim();
    if (joined) kept.push(joined);
  }

  let text = kept.join('\n\n').trim();
  if (contactMarked) {
    const hasOurs = !!opts.contacts && (text.includes(opts.contacts.email) || opts.contacts.phones.some((ph) => text.includes(ph.display)));
    text = text.replace(CONTACT_MARK, hasOurs ? '' : `${contactHandoff(locale, opts.contacts)} `).replace(/[ \t]{2,}/g, ' ').replace(/\s+\n/g, '\n').trim();
  }
  if (text.length > MAX_OUTPUT_CHARS) {
    const cut = text.slice(0, MAX_OUTPUT_CHARS);
    const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('。'), cut.lastIndexOf('\n'));
    text = (end > MAX_OUTPUT_CHARS * 0.5 ? cut.slice(0, end + 1) : cut).trim();
  }
  if (opts.detectUnknown && text && text.length <= 300 && NO_INFO[locale].test(text)) {
    return { text: unknownReply(locale, opts.contacts), redactions, unknown: true };
  }
  return { text: text || EMPTY_ANSWER[locale], redactions, unknown: false };
}
