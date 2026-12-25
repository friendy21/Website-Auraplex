/**
 * Takes the language model's working out of an answer.
 *
 * The model sometimes writes its notes into the reply — "<think>…</think>",
 * "Okay, the user is asking…", "**Reasoning**: …", "Next question: …", a quoted
 * example of what it might say — and talks about its own instructions or "the
 * provided context". None of that is for the visitor.
 *
 * Pure text in, text out, with no imports: the server guard (lib/ai-guardrails.ts)
 * uses it on every answer, and the chat bubble (components/forms/chat-text.tsx)
 * uses it as a second line of defence without shipping the whole guard to the
 * browser. Running it twice gives the same result as running it once.
 */

// ── Sentences ────────────────────────────────────────────────────────────────

const CLOSERS = new Set(['"', "'", ')', ']', '”', '’', '）', '」', '』', '*', '_']);

/**
 * Splits a paragraph into sentences, each keeping the whitespace that follows it,
 * so joining the pieces gives back the original text exactly.
 *
 * A full stop only ends a sentence when whitespace (or the end) follows it: that
 * keeps "sales.auraplex@gmail.com", "www.auraplex.info" and "RM 2.50" in one
 * piece. Chinese stops always end a sentence. A plain loop, so it stays linear
 * however long or strange the text is.
 */
export function splitSentences(p: string): string[] {
  const out: string[] = [];
  const n = p.length;
  let start = 0;
  let i = 0;
  while (i < n) {
    const ch = p[i];
    const cjk = ch === '。' || ch === '！' || ch === '？';
    if (cjk || ch === '.' || ch === '!' || ch === '?') {
      let j = i + 1;
      while (j < n && (p[j] === '.' || p[j] === '!' || p[j] === '?' || p[j] === '。' || p[j] === '！' || p[j] === '？')) j++;
      const stops = j;
      while (j < n && CLOSERS.has(p[j])) j++;
      const endsHere = cjk || j === n || /\s/.test(p[j]) || stops === n;
      if (endsHere) {
        while (j < n && /\s/.test(p[j])) j++;
        out.push(p.slice(start, j));
        start = j;
        i = j;
        continue;
      }
      i = stops;
      continue;
    }
    i++;
  }
  if (start < n) out.push(p.slice(start));
  return out;
}

// ── Thinking blocks and code ─────────────────────────────────────────────────

/** Removes <think>…</think> blocks, a stray leading "…</think>", and a trailing unclosed "<think>…". */
function stripThink(text: string): string {
  const lower = text.toLowerCase();
  let out = '';
  let at = 0;
  // A closing tag with no opening one: everything before it was thinking.
  const firstClose = lower.search(/<\/think(?:ing)?>/);
  const firstOpen = lower.search(/<think(?:ing)?>/);
  if (firstClose >= 0 && (firstOpen < 0 || firstClose < firstOpen)) {
    const m = /<\/think(?:ing)?>/.exec(lower.slice(firstClose));
    at = firstClose + (m ? m[0].length : 0);
  }
  for (;;) {
    const open = lower.slice(at).search(/<think(?:ing)?>/);
    if (open < 0) {
      out += text.slice(at);
      break;
    }
    out += text.slice(at, at + open);
    const afterOpen = at + open;
    const close = /<\/think(?:ing)?>/.exec(lower.slice(afterOpen));
    if (!close) break; // unclosed: the rest is thinking
    at = afterOpen + close.index + close[0].length;
  }
  return out;
}

/** Fenced code blocks, closed or not: an assistant for a machinery company has no code to show. */
function stripFences(text: string): string {
  let out = '';
  let at = 0;
  for (;;) {
    const open = text.indexOf('```', at);
    if (open < 0) {
      out += text.slice(at);
      break;
    }
    out += text.slice(at, open);
    const close = text.indexOf('```', open + 3);
    if (close < 0) break;
    at = close + 3;
  }
  return out;
}

// ── Labels ───────────────────────────────────────────────────────────────────

const DECOR = '[*_#>\\s\\u2022-]{0,8}';
const QUALIFIER = '(?:\\s*\\([^)]{0,30}\\))?';
const TAIL = '[*_\\s]{0,4}[:：][*_\\s]*';

/**
 * Labels that introduce notes meant for nobody: they go, with their text.
 */
const HARD_LABEL = new RegExp(
  `^${DECOR}(?:thinking(?:\\s+process)?|thoughts?|rationale|draft|step\\s*\\d+|(?:example|sample)\\s+(?:response|answer|reply)(?:\\s+for\\s+clarity)?|follow[-\\s]?up(?:\\s+questions?)?|next\\s+questions?|related\\s+questions?|suggested\\s+questions?|soalan\\s+(?:seterusnya|susulan)|contoh\\s+jawapan|pemikiran|思考|追问|后续问题|下一个问题|相关问题|示例(?:回复|回答)|例子回复)${QUALIFIER}${TAIL}`,
  'i',
);

/** Labels whose text may still be a real answer: the label goes, the text stays unless it is thinking out loud. */
const SOFT_LABEL = new RegExp(
  `^${DECOR}(?:reasoning|analysis|note|examples?|answer|final\\s+answer|response|reply|penaakulan|analisis|nota|contoh|jawapan(?:\\s+akhir)?|推理|分析|注意|示例|答案|回答|最终答案|(?:question|soalan|问题)\\s*\\d+)${QUALIFIER}${TAIL}`,
  'i',
);

const EXAMPLE_LABEL = /(?:example|sample)\s+(?:response|answer|reply)|contoh\s+jawapan|示例(?:回复|回答)|例子回复/i;

// ── Thinking out loud ────────────────────────────────────────────────────────

const COT_START = new RegExp(
  [
    // "Okay, the user is asking…", "Alright, I need to…"
    "^(?:(?:okay|ok|alright|right|so|well)[,.!\\s]+)?(?:the\\s+(?:user|visitor|customer)\\b|i\\s+(?:need|have|ought)\\s+to\\b|i\\s+(?:should|must)\\s+(?:check|answer|look|figure|respond|consider|avoid|not|mention|use|keep|stick|follow|reply|make)\\b)",
    '^(?:hmm+|hm+|um+|uh+)\\b',
    "^let\\s+me\\s+(?:check|see|look|think|figure|recall|analy[sz]e|review|make\\s+sure)\\b|^let['’]s\\s+(?:check|see|look|think|figure|break)\\b",
    "^i\\s+(?:will|['’]ll)\\s+(?:now\\s+)?(?:answer|respond|reply)\\s+(?:based\\s+on|using|from)\\b",
    '^wait(?:[,.!…]|\\s*$)|^wait\\s+for\\s+(?:the\\s+)?(?:customer|user|visitor|client)\\b',
    // Malay
    '^baiklah[,.\\s]+pengguna|^pengguna\\s+(?:bertanya|mahu|ingin|menanyakan|meminta)\\b|^biar\\s+saya\\s+(?:semak|lihat|fikir)\\b|^sekejap[,.]',
    // Chinese
    '^嗯|^好的[，,]?\\s*用户|^用户(?:在|想|问|要|询问|希望|需要|提到)|^让我(?:看|想|查|检查|先|分析|回忆|确认)|^首先[，,]\\s*(?:我|用户)|^我(?:需要|应该|得)(?:先)?(?:检查|回答|看看|确认|避免|考虑)',
  ].join('|'),
  'i',
);

/** Thinking that follows a "Reasoning:" label: about the visitor or the context, not for the visitor. */
const COT_AFTER_LABEL = new RegExp(
  [
    COT_START.source,
    '^(?:they|he|she)\\s+(?:want|need|ask|is|are|would|might|may)\\b',
    '\\b(?:the\\s+)?(?:context|passages?)\\s+(?:lists?|says?|states?|mentions?|shows?|includes?|provides?)\\b',
    "\\bi\\s+(?:should|need\\s+to|must|will|['’]ll)\\b",
    '^(?:pengguna|mereka)\\b|^(?:用户|他们|对方)',
  ].join('|'),
  'i',
);

/** The model talking about itself. Whole sentence goes. */
const META_SELF = new RegExp(
  [
    "\\bmy\\s+(?:system\\s+prompt|instructions?\\s+(?:say|state|tell|are)|programming\\s+(?:says|prevents|doesn['’]?t))",
    '\\bas\\s+an?\\s+(?:ai|language\\s+model|large\\s+language\\s+model)\\b',
    '我的(?:系统提示|指令|设定)|作为(?:一个)?(?:AI|人工智能|语言模型)',
    'arahan\\s+sistem\\s+saya|sebagai\\s+(?:model\\s+bahasa|ai\\b)',
  ].join('|'),
  'i',
);

/** "I will now answer based on the provided context." — an announcement with no content. */
const META_ANNOUNCE =
  /(?:\bi\s+will|\bi['’]ll|\blet\s+me|\bi\s+am\s+going\s+to|\bnow\b)\b.{0,40}\b(?:based\s+on|using|from)\s+the\s+(?:provided|given)\s+context\b/i;

/** "Based on the context provided, we make…": only the lead-in goes. */
const META_LEADIN =
  /^(\s*[*_"“'(]*)(?:based\s+on|according\s+to|from|using)\s+the\s+(?:provided\s+|given\s+)?context(?:\s+(?:provided|given))?\s*[,:]\s*/i;

/** A quoted "what I might say" example: "If your bottles are 50mm… the machine is a strong candidate." */
const QUOTED_HYPOTHETICAL = /^[*_>\s-]*["“‘'「]\s*if\s+(?:your|the|you|a|an)\b/i;

const capitalise = (s: string) => s.replace(/^([\s*_"“'(\[]*)([a-z])/, (_m, a: string, b: string) => a + b.toUpperCase());

const bare = (s: string) => s.replace(/^[*_>\s\u2022"“'-]+/, '');

/** Is this sentence the model saying it has no information? (kept: the guard needs to see it) */
const LOOKS_NO_INFO = /\b(?:no\s+(?:specific\s+|relevant\s+)?(?:information|details|data)|(?:don['’]t|do\s+not|cannot|can['’]t|couldn['’]t)\s+(?:have|find|know))\b|tidak\s+(?:tahu|pasti|menyebut)|tiada\s+maklumat|没有.{0,6}(?:信息|资料)|不知道|无法回答/i;

function processLine(line: string, state: { dropNext: boolean }): string | null {
  const trimmed = line.trim();
  if (!trimmed) return '';
  if (state.dropNext) {
    state.dropNext = false;
    return null;
  }
  if (QUOTED_HYPOTHETICAL.test(trimmed)) return null;

  const kept: string[] = [];
  const sentences = splitSentences(line);
  for (let idx = 0; idx < sentences.length; idx++) {
    let s = sentences[idx];
    const head = bare(s);
    const hard = HARD_LABEL.exec(s);
    if (hard) {
      // "Example response for clarity:" with nothing after it: the quoted example on the next line goes too.
      if (idx === sentences.length - 1 && !s.slice(hard[0].length).trim() && EXAMPLE_LABEL.test(hard[0])) state.dropNext = true;
      continue;
    }
    const soft = SOFT_LABEL.exec(s);
    if (soft) {
      const rest = s.slice(soft[0].length);
      if (!rest.trim()) continue;
      if (COT_AFTER_LABEL.test(bare(rest))) continue;
      s = capitalise(rest.trimStart());
    } else if (COT_START.test(head)) {
      continue;
    }
    if (META_SELF.test(s) && !LOOKS_NO_INFO.test(s)) {
      // A leaked instruction usually runs on for the rest of the line ("My system prompt says: …").
      if (/system\s+prompt|instructions?\s+(?:say|state|tell|are)|系统提示|指令|arahan\s+sistem/i.test(s)) break;
      continue;
    }
    if (META_ANNOUNCE.test(s) && !LOOKS_NO_INFO.test(s)) continue;
    const lead = META_LEADIN.exec(s);
    if (lead) s = capitalise(lead[1] + s.slice(lead[0].length));
    kept.push(s);
  }
  const joined = kept.join('');
  return joined.trim() ? joined : null;
}

function onePass(text: string): string {
  const state = { dropNext: false };
  const out: string[] = [];
  for (const line of text.split('\n')) {
    const r = processLine(line, state);
    if (r !== null) out.push(r);
  }
  return out.join('\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Removes thinking blocks, code, scaffolding labels, "the user is asking…"
 * openings and talk about the model's own instructions. Keeps paragraphs,
 * bullets and **bold** exactly as written.
 */
export function stripScaffolding(input: string): string {
  let t = String(input ?? '').replace(/\r\n?/g, '\n');
  t = stripFences(stripThink(t));
  // A few passes, because taking a lead-in off can reveal another; stops as soon as nothing changes.
  for (let pass = 0; pass < 3; pass++) {
    const next = onePass(t);
    if (next === t) break;
    t = next;
  }
  return t;
}
