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
 *                published on the site, never invent them.
 *
 * Pure functions, no I/O: see scripts/check-ai-guardrails.ts (npm run check:ai).
 */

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

export type OutputVerdict = { text: string; redactions: string[] };

/**
 * @param knowledge  all the site text the AI is allowed to quote (English plus
 *                   the visitor's language); figures are checked against it.
 */
export function checkOutput(reply: unknown, knowledge: string, locale: GuardLocale): OutputVerdict {
  const known = squash(knowledge);
  const redactions: string[] = [];
  let handoffAdded = false;

  const paragraphs = String(reply ?? '')
    .replace(/\r\n/g, '\n')
    .split(/\n+/)
    .map((p) => p.replace(SCAFFOLD_LABEL, '').replace(/^#{1,6}\s+/, '').trim())
    .filter(Boolean);

  const kept: string[] = [];
  for (const p of paragraphs) {
    const sentences = p.match(/[^.!?。！？]+[.!?。！？]*\s*/g) ?? [p];
    const out: string[] = [];
    for (const s of sentences) {
      const unsupported = CLAIMS.find(({ kind, re, needsContext }) => {
        if (needsContext && !needsContext.test(s)) return false;
        const matches = s.match(re);
        if (!matches) return false;
        const bad = matches.filter((m) => !stated(known, squash(m)));
        if (bad.length) redactions.push(`${kind}:${bad[0].trim().slice(0, 40)}`);
        return bad.length > 0;
      });
      if (!unsupported) {
        out.push(s.trim());
      } else if (!handoffAdded) {
        // One clear hand-off in place of the invented figure, not one per sentence.
        out.push(HANDOFF[locale]);
        handoffAdded = true;
      }
    }
    if (out.length) kept.push(out.join(' '));
  }

  let text = kept.join('\n\n').trim();
  if (text.length > MAX_OUTPUT_CHARS) {
    const cut = text.slice(0, MAX_OUTPUT_CHARS);
    const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('。'), cut.lastIndexOf('\n'));
    text = (end > MAX_OUTPUT_CHARS * 0.5 ? cut.slice(0, end + 1) : cut).trim();
  }
  return { text: text || EMPTY_ANSWER[locale], redactions };
}
