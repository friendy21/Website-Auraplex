/**
 * Which language is a piece of text written in: English, Malay or Chinese?
 *
 * The chat used to answer in the language of the page the visitor was on. A
 * visitor on /en who asks "Apakah tempoh jaminan?" wants a Malay answer, so the
 * assistant now reads the question itself, and keeps the page language (or the
 * language of the previous question) whenever the text does not give clear
 * evidence. Detection can therefore only improve on the old behaviour.
 *
 * Pure functions with no imports: the route, the answer engine, the guardrails
 * and the machine finder all share this one definition.
 *
 *   detectLanguage        the language of a visitor's question, with a confidence flag
 *   resolveLang           that, falling back to a given language when unsure
 *   detectAnswerLanguage  the language of an answer (used to discard a wrong-language model reply)
 */

export type Lang = 'en' | 'ms' | 'zh';

export type LangDetection = {
  lang: Lang;
  /** true only when the text carries clear evidence; otherwise `lang` is the fallback. */
  confident: boolean;
  /** Han characters and Latin words both present (code-switching). */
  mixed: boolean;
  scores: { en: number; ms: number; zh: number };
};

const HAN_RE = /\p{Script=Han}/gu;
const LATIN_WORD_RE = /\p{Script=Latin}+(?:['’]\p{Script=Latin}+)*/gu;

/**
 * Malay words that are not also English. Words shared between the two languages
 * ("machine", "model", "harga" is Malay only, "service"…) carry no weight, because they
 * caused ties between "Boleh custom machine?" style questions.
 */
const MALAY_MARKERS = new Set(
  (
    'apa apakah berapa bagaimana adakah boleh tidak tak ada yang dan untuk dengan kami anda awak kamu saya mesin harga jaminan waranti ' +
    'penghantaran tempoh kilang lawat hubungi sila hai tolong nak mahu jual buat bina tersuai botol kotak bulat atas bawah lagi bila mana ' +
    'siapa kenapa ke dari di ' +
    // A few more everyday words, so one-line questions without the words above are still recognised.
    'jenis pelabel pasang pemasangan alamat lokasi telefon waktu bekas eksport kerjaya baiki membaiki bolehkah atau juga semua sahaja ' +
    // Everyday words of questions about price, warranty, delivery, contact and news: "garansi berapa lama", "berapa minggu siap",
    // "Buka hari Ahad?", "cara membeli mesin" must not be taken for English or left without a language.
    'garansi lama minggu siap hari ahad pesanan membeli beli pembelian cara negeri kawasan perkhidmatan selepas jualan talian nombor ' +
    'rosak mahal murah tiub berita terbaru terkini artikel syarikat pelanggan sijil bersijil pensijilan harganya berapakah encik puan cik tuan ' +
    'buka tutup contoh sampel percuma lawatan melawat tunjuk lihat tengok kerja pekerja ' +
    // Asking itself, as Malaysians write it, often with English nouns: "i nak tanya about machine", "saya ada soalan".
    'tanya bertanya soalan pertanyaan pasal tentang mengenai ' +
    // Chat Malay as it is typed: short forms ("nk", "blh", "dlm", "x" for tak), pronouns ("kitorg", "korang", "sia", "ko"),
    // particles ("ka", "je", "pun") and everyday verbs. None of them is an English word.
    'kitorg kitorang kitaorang korang kamorang diorg diorang dorang depa sorg seorang org orang sia aku ko kau ' +
    'nk nak blh bleh dlm utk sbb sbab tgk dpt mcm cmne camne camtu macam mcmana xde takde tade xleh takleh xboleh xreti reti ' +
    'ka kah je jer jek pun pon tu ni dah sudah blm belum lg nanti nnt sikit skit byk banyak dgn ngan dengan kat dekat pastu lepas ' +
    'klu kalau kalo kalu sblm sebelum tp tapi yg tak x mmg memang jgk juga bole ape apa sape brape brp bape bila bile ' +
    'kena mesti perlu pakai guna bukak tutup pukul kul sampai smpai esok lusa semalam harini sekarang skrg baru bnyk ' +
    'boleh ke sini sana situ ambik ambil bagi beri hantar terima dapat buat bikin cari jual beli sewa tengok tgk lihat ' +
    'balang botol tong penutup bekas pek plastik sayur telur dulang pejabat kedai tempat kami kita ' +
    'tahun bulan minggu hari minit kos murah mahal percuma lagi pula pulak jugak sahaja saja shj masih sentiasa selalu asyik ' +
    'sendiri semua setiap tiap mana-mana apa-apa berapa-berapa betul salah susah senang cepat lambat laju perlahan ' +
    'manusia jawab jawapan balas makan minum tidur'
  ).split(' '),
);

/**
 * Everyday English words that a Malay sentence does not use, as Malaysians write English ("u all got machine for egg tray
 * sticker", "sambal btl round body but neck go small on top"). Counted as English like the weak markers, so English
 * written without "what / do / you" is still recognised, and a sentence of them with no Malay word at all is English.
 */
const ENGLISH_EVERYDAY = new Set(
  (
    'u ur yr got want wants need needs but plus big small around go goes going if still must already alr after before then ' +
    'one ones same also because cause when there here pay paid free each every per day week month ' +
    'any anything something someone somebody everything only just very really much many more less better best ' +
    'buy sell send sent make made build built ship give help know think looking look see come came'
  ).split(' '),
);
for (const w of ENGLISH_EVERYDAY) if (MALAY_MARKERS.has(w)) ENGLISH_EVERYDAY.delete(w);

const ENGLISH_MARKERS_STRONG = new Set(
  (
    'what which who how when where why do does can could would you your we our please hi hello hey thanks thank bye ' +
    "is are i my me have has will should don't doesn't can't what's i'm"
  ).split(' '),
);
const ENGLISH_MARKERS_WEAK = new Set('the a an and or of to for with in on it this that'.split(' '));

/** Extra words used only to judge an answer (long text, so a wider list is safe). */
const EN_EXTRA = new Set(
  'am was were be been being had may might must not if at by from about all any each more most some such than then there these those so just also only own same its their they them he she his her will'.split(' '),
);
const MS_EXTRA = new Set(
  'ialah pada dalam oleh ini itu pun sudah telah akan masih belum sangat setiap serta supaya jika kerana tentang hendak selepas sebelum semasa antara lebih baik lama'.split(' '),
);

/** Words that sit in both lists count for neither. */
for (const w of [...MALAY_MARKERS]) {
  if (ENGLISH_MARKERS_STRONG.has(w) || ENGLISH_MARKERS_WEAK.has(w)) {
    MALAY_MARKERS.delete(w);
    ENGLISH_MARKERS_STRONG.delete(w);
    ENGLISH_MARKERS_WEAK.delete(w);
  }
}

/** Whole phrases first: each counts twice for Malay and its words are then not counted again. */
const MALAY_PHRASES = [
  'terima kasih',
  'luar negara',
  'latihan industri',
  'kerja kosong',
  'selamat pagi',
  'selamat petang',
  'selamat malam',
  'sebut harga',
];

/** Greetings and thanks: beside Chinese characters they say nothing about the language of the sentence. */
const COURTESY_WORDS = new Set(['hi', 'hello', 'hey', 'thanks', 'thank', 'you', 'thx', 'ty', 'bye', 'ok', 'okay', 'please', 'hai', 'helo', 'tq']);

/** Short English words that are clear on their own. */
const ENGLISH_SINGLE = new Set(['hi', 'hello', 'hey', 'thanks', 'thank', 'bye']);

// The look-behinds let a match start only at the beginning of a run of word characters,
// so a long run without a match is scanned once, not once per position (linear time).
const URL_OR_EMAIL_RE = /\bhttps?:\/\/\S+|\bwww\.\S+|(?<![\w.+-])[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gi;
/** Product codes and anything else mixing letters and digits ("ar320", "3d", "2-in-1"), then bare digits. */
const CODE_RE = /(?<![\p{Script=Latin}\d-])[\p{Script=Latin}\d-]*\d[\p{Script=Latin}\d-]*/gu;

function count(re: RegExp, s: string): number {
  return (s.match(re) ?? []).length;
}

export function detectLanguage(text: string, fallback: Lang): LangDetection {
  const s = String(text ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(URL_OR_EMAIL_RE, ' ')
    .replace(CODE_RE, ' ');
  const han = count(HAN_RE, s);
  const latin = s.match(LATIN_WORD_RE) ?? [];
  const mixed = han > 0 && latin.length >= 1;

  // What the Latin words say: Malay phrases first (each counts twice), then single words.
  let rest = latin.join(' ');
  let ms = 0;
  for (const phrase of MALAY_PHRASES) {
    const at = rest.split(phrase).length - 1;
    if (at > 0) {
      ms += 2 * at;
      rest = rest.split(phrase).join(' ');
    }
  }
  const words = rest.split(/\s+/).filter(Boolean);
  let enStrong = 0;
  let enWeak = 0;
  /** Everyday English words ("got", "want", "but", "u"): English as Malaysians write it, counted like the weak markers. */
  let enDay = 0;
  /** Malay single words, phrases (mostly greetings) left out. */
  let msWords = 0;
  /** English words of a wider list ("there", "any", "about"): only used to weigh Latin text against Chinese characters. */
  let enExtra = 0;
  for (const w of words) {
    if (MALAY_MARKERS.has(w)) {
      ms++;
      msWords++;
    } else if (ENGLISH_MARKERS_STRONG.has(w)) enStrong++;
    else if (ENGLISH_MARKERS_WEAK.has(w)) enWeak++;
    else if (ENGLISH_EVERYDAY.has(w)) enDay++;
    else if (EN_EXTRA.has(w)) enExtra++;
  }
  const en = enStrong + enWeak + enDay;
  const scores = { en, ms, zh: han };
  const wordCount = latin.length;

  // Chinese characters settle it, unless the Latin words clearly carry the sentence: "What is the warranty? 谢谢",
  // "Which labeller for 圆瓶?" and "How much is the 贴标机" are English with a Chinese word in them, and a visitor
  // who writes "Berapa harga 贴标机" is asking in Malay. The script that carries most of the grammar decides:
  // a Chinese character is about half a word, so the winning Latin language needs two function words of its own
  // and more than half as many words as there are characters.
  // "is there any 保修" is an English question too: "there" and "any" are English even if they are not markers.
  if (han > 0) {
    // Courtesy words carry no sentence: "thank you 谢谢" and "hi 你好" are as Chinese as "谢谢" (the Chinese characters decide),
    // while "What is the warranty? 谢谢" is still English (its Latin words ask the question).
    const courtesy = words.filter((w) => COURTESY_WORDS.has(w)).length;
    const latinCarries = words.length > courtesy;
    const enAll = en + enExtra;
    const latinWins =
      latinCarries && ((enAll > ms && enStrong >= 1 && enAll >= 2 && 2 * enAll > han) || (ms > enAll && ms >= 2 && 2 * ms > han));
    // Two characters are plenty; one is enough when there is hardly any Latin text beside it.
    if (!latinWins && (han >= 2 || latin.length <= 2)) {
      return { lang: 'zh', confident: true, mixed, scores: { en: 0, ms: 0, zh: han } };
    }
  }

  // Latin-only text can never be answered in Chinese: when the previous question was Chinese ("zh" is the fallback) and
  // the words show any English or Malay, the visitor has changed language ("ok and installation?").
  const leaveChinese = (lang: Lang, confident: boolean): { lang: Lang; confident: boolean } =>
    !confident && fallback === 'zh' && han === 0 && wordCount >= 2 && en + ms >= 1 ? { lang: ms > en ? 'ms' : 'en', confident: true } : { lang, confident };

  // A tie between two Malay words and English ones is Malay written with English in it ("boleh tak you all supply machine
  // for bottle"): an English speaker does not use two Malay words by chance, a Malaysian often uses English nouns and
  // pronouns. A greeting phrase alone ("Selamat pagi, i want to ask…") does not count here.
  if (ms === en && msWords >= 2) {
    return { lang: 'ms', confident: true, mixed, scores };
  }
  if (ms > en && ms >= 1) {
    const confident = ms >= 2 || (ms >= 1 && en === 0 && wordCount <= 4);
    const r = leaveChinese(confident ? 'ms' : fallback, confident);
    return { ...r, mixed, scores };
  }
  if (en > ms) {
    // Weak words alone ("and the…") say little: a follow-up like "and the warranty?" keeps the previous language.
    const single = wordCount === 1 && ENGLISH_SINGLE.has(words[0] ?? '');
    // Three English words and no Malay one is English however informal ("sambal btl round body but neck go small on top");
    // so is a clear majority of English words beside one Malay word ("ok tq boss, i go discuss with my partner first").
    const confident =
      single || (en >= 2 && enStrong >= 1) || (enStrong >= 1 && ms === 0 && wordCount >= 3) || (ms === 0 && en >= 3) || (en >= 4 && en >= 3 * ms);
    const r = leaveChinese(confident ? 'en' : fallback, confident);
    return { ...r, mixed, scores };
  }
  const r = leaveChinese(fallback, false);
  return { ...r, mixed, scores };
}

/** detectLanguage(text, fallback).confident ? .lang : fallback. An explicit request ("pls reply in chinese") wins. */
export function resolveLang(text: string, fallback: Lang): Lang {
  const asked = requestedLanguage(text);
  if (asked) return asked;
  const d = detectLanguage(text, fallback);
  return d.confident ? d.lang : fallback;
}

/** The language a name in a request stands for: "english", "bm", "华文"... */
function langOfName(name: string): Lang | null {
  const n = name.toLowerCase().replace(/\s+/g, ' ').trim();
  if (/^(?:english|inggeris|inggris|omputih|en|英文|英语|英語)$/.test(n)) return 'en';
  if (/^(?:malay|melayu|bahasa(?: melayu| malaysia)?|bm|bahasa malaysia|马来文|马来语|馬來文|馬來語|国语|國語|巫文|巫语)$/.test(n)) return 'ms';
  if (/^(?:chinese|mandarin|cina|bahasa cina|mandarin chinese|zh|中文|华文|华语|華文|華語|汉语|漢語|普通话)$/.test(n)) return 'zh';
  return null;
}

const LANG_NAMES = String.raw`english|inggeris|inggris|omputih|malay|melayu|bahasa melayu|bahasa malaysia|bahasa cina|bahasa|bm|chinese|mandarin|cina`;
const LANG_NAMES_HAN = '英文|英语|英語|马来文|马来语|馬來文|馬來語|国语|國語|巫文|中文|华文|华语|華文|華語|汉语|漢語|普通话';
/**
 * "pls reply in chinese", "can answer in english?", "jwb dlm english blh", "tolong balas dalam bahasa melayu", "请用英文回",
 * "用马来文写": the visitor says which language to answer in. Only with a verb of replying or writing (or "… please"),
 * never for "is the manual in english?" or "does your staff speak mandarin?".
 */
const REQUEST_PATTERNS: RegExp[] = [
  new RegExp(String.raw`(?<![a-z])(?:reply|replies|answer|respond|response|write|type|explain|text|chat|tell|say|describe|translate|elaborate)(?:\s+(?:me|us|back|to me|it|this|that|all|everything|pls|please|plz|only|also))*\s+(?:in|using|with|dalam|dlm)\s+(${LANG_NAMES}|${LANG_NAMES_HAN})(?![a-z])`, 'iu'),
  // "can explain to him in chinese", "tell my boss in english", "translate it into Malay": a person or two words in between.
  new RegExp(String.raw`(?<![a-z])(?:reply|answer|respond|write|explain|tell|describe|translate|elaborate|jawab|terangkan|terang|balas)(?:\s+[a-z']+){1,4}?\s+(?:in|into|to|using|dalam|dlm)\s+(${LANG_NAMES})(?![a-z])`, 'iu'),
  new RegExp(String.raw`(?:只|只会|只能)(?:看得懂|看懂|懂|识|会看|会讲|会说|看)\s*(${LANG_NAMES_HAN})`, 'iu'),
  new RegExp(String.raw`(?<![a-z])(?:in\s+)?(${LANG_NAMES})\s+(?:please|pls|plz|only please|can|boleh|blh)(?:\s*[?.!:,;]|\s*$)`, 'iu'),
  new RegExp(String.raw`(?<![a-z])(?:jawab|jwb|balas|bls|tulis|terangkan|terang|reply|guna|gunakan|pakai)(?:\s+(?:saya|sy|aku|kami|je|ja|lah|la|balik|semula|tolong|boleh|blh|ke))*\s+(?:dalam|dlm|in|guna|pakai|dengan|dgn)?\s*(?:bahasa\s+)?(${LANG_NAMES})(?![a-z])`, 'iu'),
  new RegExp(String.raw`(?:请|請|麻烦|麻煩)?(?:用|以|讲|講|说|說|回)\s*(${LANG_NAMES_HAN}|english|malay|bm)\s*(?:回复|回覆|回答|回|写|寫|讲|講|说|說|解释|解釋|翻译|翻譯)`, 'iu'),
  new RegExp(String.raw`(?:请|請|麻烦|麻煩)\s*(?:用|以)\s*(${LANG_NAMES_HAN}|english|malay|bm)`, 'iu'),
];

/** The language the visitor explicitly asks the answer to be in, or null. */
export function requestedLanguage(text: string): Lang | null {
  const s = String(text ?? '').normalize('NFKC').slice(0, 600);
  for (const re of REQUEST_PATTERNS) {
    const m = re.exec(s);
    if (!m) continue;
    const l = langOfName(m[1] ?? m[2] ?? '');
    if (l) return l;
  }
  return null;
}

/**
 * Language of a model answer. lang=null when too short to judge (under 12 Latin letters and under 4 Han chars).
 * `minScore` is how many marker words one language needs before it is named (3 by default; the answer
 * engine uses 2 to catch a short untranslated passage such as a one-line FAQ answer).
 */
export function detectAnswerLanguage(text: string, opts: { minScore?: number } = {}): { lang: Lang | null; mixed: boolean } {
  const min = opts.minScore ?? 3;
  const original = String(text ?? '')
    .normalize('NFKC')
    .replace(URL_OR_EMAIL_RE, ' ')
    // Acronyms and codes (ISO, CE, 3D, AR320) belong to no language.
    .replace(/\b[A-Z][A-Z0-9-]*\b/g, ' ')
    .replace(CODE_RE, ' ');
  const han = count(HAN_RE, original);
  const letters = count(/\p{Script=Latin}/gu, original);
  if (letters < 12 && han < 4) return { lang: null, mixed: false };

  const share = han / (han + letters || 1);
  if (han >= 2 && share >= 0.3) return { lang: 'zh', mixed: false };
  // Chinese characters scattered through Latin text ("I 不 have…") is garbled, wrong for every language.
  if (han >= 2) return { lang: null, mixed: true };

  const words = original.toLowerCase().match(LATIN_WORD_RE) ?? [];
  let ms = 0;
  let en = 0;
  for (const w of words) {
    if (MALAY_MARKERS.has(w) || MS_EXTRA.has(w)) ms++;
    else if (ENGLISH_MARKERS_STRONG.has(w) || ENGLISH_MARKERS_WEAK.has(w) || EN_EXTRA.has(w)) en++;
  }
  // "kasih" and "negara" are in phrases, not in the word lists above; count them for Malay.
  const phraseHits = MALAY_PHRASES.reduce((n, p) => n + (original.toLowerCase().split(p).length - 1), 0);
  ms += phraseHits * 2;
  if (ms >= 2 * en + 1 && ms >= min) return { lang: 'ms', mixed: false };
  if (en >= 2 * ms + 1 && en >= min) return { lang: 'en', mixed: false };
  return { lang: null, mixed: false };
}

export function langName(lang: Lang): 'English' | 'Bahasa Melayu' | 'Chinese (Simplified)' {
  return lang === 'ms' ? 'Bahasa Melayu' : lang === 'zh' ? 'Chinese (Simplified)' : 'English';
}
