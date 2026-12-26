/**
 * Machine Finder without the model: a deterministic recommender over the
 * catalogue, plus the rules that decide when a model reply may be shown.
 *
 * The self-hosted /recommend service is a language model. It can be down, slow,
 * answer in the wrong language, invent a machine or a speed, or point at a slug
 * that does not exist. The Finder must still give the visitor a sensible next
 * question, a real machine from the catalogue, or an honest hand-off. So:
 *
 *   extractSlots       what the visitor has said so far (container, label
 *                      position, automation, extras, product family), read from
 *                      their words in English, Malay and Chinese
 *   recommendByRules   scores every machine against those slots and either
 *                      recommends one, asks ONE next question, or says plainly
 *                      that we do not list a machine for the need
 *   reconcile          takes whatever the model returned and keeps it only if it
 *                      is valid, in the visitor's language, free of invented
 *                      figures and about a machine that exists; otherwise it
 *                      falls back to the rules
 *
 * Pure functions (no I/O, no logging, no Next runtime): the server action wires
 * the guardrails in through `check`, and scripts/check-machine-recommend.ts
 * tests everything here with `npm run check:finder`.
 */

import { detectLanguage, type Lang } from '@/lib/ai-language';

export type FinderTurn = { role: 'user' | 'assistant'; content: string };

export type MachineFacts = {
  slug: string;
  /** Name in the visitor's language. */
  name: string;
  /** Canonical English name (machineTags and the keyword fallback read it). */
  nameEn: string;
  category: 'labelling' | 'packaging' | 'automation';
  /** Summary in the visitor's language. */
  summary: string;
  summaryEn: string;
  tags: string[];
};

export type Slots = {
  containers: ('round' | 'oval' | 'square' | 'flat' | 'box' | 'can' | 'tray' | 'egg' | 'pouch' | 'irregular')[];
  positions: ('top' | 'bottom' | 'side' | 'wrap' | 'front-back' | 'two-side' | 'three-side' | 'corner' | 'neck')[];
  automation: 'semi' | 'auto' | null;
  features: ('print' | 'checking' | 'feeder' | 'jig' | 'corner-press')[];
  family: 'label' | 'seal' | 'print3d' | null;
  notSure: boolean;
};

export type Recommendation = {
  recommendedSlug: string;
  confidence: 'high' | 'medium' | 'low';
  reasons: string[];
};

export type RulesResult = {
  /** In `lang`; templated text and slot echoes contain no numbers (machine names may, e.g. AR220). */
  reply: string;
  recommendation: Recommendation | null;
  /** Honest "we do not make that", with hand-off wording. */
  noMatch: boolean;
  slots: Slots;
  ranked: { slug: string; score: number }[];
};

type Container = Slots['containers'][number];
type Position = Slots['positions'][number];
type Feature = Slots['features'][number];
type Family = NonNullable<Slots['family']>;

// ── Keyword tables ───────────────────────────────────────────────────────────

/**
 * Latin keywords are matched as whole words and Han keywords as plain
 * substrings (Chinese has no spaces). Every Latin entry spells its suffixes out:
 * a bare stem would match inside unrelated words ("can" in "scan", "top" in "stop").
 */
type KW = { latin?: string; han?: string };

type Matcher = { latin: RegExp | null; han: RegExp | null; latinG: RegExp | null; hanG: RegExp | null };

function compile(kw: KW): Matcher {
  // Latin boundaries only: a Latin word right next to Chinese text ("印到期日跟batch no", "做kuih的balang") is still a word.
  const latinSrc = kw.latin ? `(?<![a-z0-9\\u00c0-\\u024f])(?:${kw.latin})(?![a-z0-9\\u00c0-\\u024f])` : '';
  return {
    latin: kw.latin ? new RegExp(latinSrc, 'iu') : null,
    han: kw.han ? new RegExp(kw.han, 'iu') : null,
    latinG: kw.latin ? new RegExp(latinSrc, 'giu') : null,
    hanG: kw.han ? new RegExp(kw.han, 'giu') : null,
  };
}

const hit = (text: string, m: Matcher): boolean => !!((m.latin && m.latin.test(text)) || (m.han && m.han.test(text)));
const strip = (text: string, m: Matcher): string => {
  let out = text;
  if (m.latinG) out = out.replace(m.latinG, ' ');
  if (m.hanG) out = out.replace(m.hanG, ' ');
  return out;
};

/** Containers with an explicit shape word. A bare "bottle" or "jar" is handled separately (see below). */
const CONTAINER_KW: Record<Container, KW> = {
  // Tubes, "curved surfaces" and cylinders are round containers for the labeller: the wrap-around machines take them.
  round: {
    latin: 'rounds?|rounded|circular|cylindrical|cylinders?|curved|curves|tubes?|bulat|silinder|melengkung|tiub',
    han: '(?<![椭橢])[圆圓]|弧形|曲面|圆柱|圓柱|软管|軟管|管状|管狀|管子',
  },
  oval: { latin: 'ovals?|elliptical|elips|bujur', han: '[椭橢][圆圓]' },
  square: { latin: 'squares?|squarish|rectang\\w+|segi ?empat(?: sama| tepat)?|empat segi|persegi|petak|four[- ]sided|flat[- ]sided', han: '方形|方瓶|矩形|长方|長方|四方|方的|方罐|扁方' },
  flat: { latin: 'flat|rata|planar|lids?', han: '平面|平整|平的|盖子|盖面|瓶盖|杯盖' },
  box: { latin: 'boxe?s?|cartons?|corrugated|kotak|karton|beralun', han: '纸箱|紙箱|纸盒|紙盒|盒|箱|瓦楞' },
  // "can" alone is mostly the verb ("can you…"), so it needs a noun-like neighbour.
  can: {
    latin: 'cans|tins?|(?:a|the|oval|metal|beverage|drink|food|paint|steel|aluminium|aluminum) cans?',
    han: '易拉罐|金属罐|金屬罐|铁罐|鐵罐|铝罐|鋁罐|马口铁|馬口鐵|罐头|罐頭|听装',
  },
  tray: { latin: 'trays?|clamshells?|punnets?|dulang(?! telur)', han: '托盘|托盤|果蔬盒|翻盖盒|餐盒' },
  egg: { latin: 'eggs?|telur', han: '蛋' },
  pouch: { latin: 'pouch(?:es)?|bags?|sachets?|pek|beg', han: '袋' },
  irregular: {
    latin: 'irregular(?:ly)?|uneven|odd[- ]?shaped?|asymmetric\\w*|custom shapes?|tidak sekata|tak sekata|tidak simetri|bentuk (?:pelik|luar biasa)',
    han: '异形|異形|不规则|不規則|不对称|不對稱',
  },
};
/** "Vegetable packaging" is a tray or a pouch; the bottom-labelling machine for it lists both. */
const PRODUCE_KW: KW = { latin: 'vegetables?|veggies?|produce|sayur(?:an)?', han: '蔬菜' };
/** A bottle or jar with no shape given is taken as round: by far the most common case. */
const GENERIC_BOTTLE_KW: KW = {
  // A liquid volume ("500 ml sauces") is also read as a bottle: nothing else is sold by the millilitre here.
  latin: 'bottles?|jars?|(?:mem)?botol\\w*|balang|\\d+ ?(?:ml|millilit(?:re|er)s?|mililiter)',
  han: '瓶|罐子|玻璃罐|化妆品罐|(?<!易拉|金属|金屬|铁|鐵|铝|鋁|马口铁|馬口鐵)罐|\\d+ ?(?:毫升|ml)',
};

const POSITION_KW: Record<Position, KW> = {
  top: { latin: 'tops?|lids?|atas|bahagian atas|penutup', han: '顶部|頂部|顶面|顶|頂|上面|上方|上表面|盖子|盖面|瓶盖|杯盖' },
  bottom: { latin: 'bottoms?|underside|underneath|under(?: the| a| each| every)? (?:trays?|box(?:es)?|packs?|products?|cartons?|containers?|pouch(?:es)?|bottles?|jars?)|base of (?:the )?\\w+|bawah|bahagian bawah', han: '底部|底面|底|下面' },
  side: { latin: 'sides?|sisi|sebelah', han: '侧面|側面|侧|側|旁边|边上' },
  // "around" alone is too common ("around 40 units"), so it only counts after "wrap".
  wrap: { latin: 'wrap(?:s|ped|ping)?(?:[- ]?around)?|full[- ]?wrap|around the (?:bottle|body|container|jar)|all (?:the way )?around|(?:se)?keliling|balut|pusing (?:satu )?keliling', han: '环绕|環繞|围绕|圍繞|包裹|绕一圈|绕(?:着)?(?:瓶|罐)?(?:身)?一圈|一整圈|整圈|绕圈' },
  'front-back': {
    latin: 'front (?:and|&|/|-)? ?(?:an? |the )?back|front/back|front (?:label )?(?:and|&) (?:a |the )?back (?:label)?|depan(?: dan| &| ngan| n)? belakang|depan lain belakang lain',
    han: '前后|前後|正反|前面和后面|前面后面|前面跟后面|前面與後面',
  },
  'two-side': { latin: 'two[- ]?sides?|both sides|dua sisi|kedua[- ]dua sisi|dua belah|kiri kanan|left and right sides?', han: '双面|雙面|两面|兩面|两侧|兩側|两个侧面|兩個側面|两边|兩邊|左右两边|左右两侧' },
  'three-side': { latin: 'three[- ]?sides?|3[- ]?sides?|tiga sisi', han: '三面' },
  // A label pressed over a corner or edge, as people describe the seal they want: "tamper-evident seal", "sticker seal kat bucu".
  corner: {
    latin: 'corners?|sudut|bucu|tamper[- ]?(?:evident|proof)|anti[- ]?counterfeit|security (?:labels?|seals?|stickers?)|seal (?:stickers?|labels?)|sticker seals?|fold(?:s|ed)? over (?:the )?(?:edge|corner|side)|over the (?:edge|corner)|pelekat keselamatan|anti[- ]?pemalsuan',
    han: '转角|轉角|护角|護角|边角|邊角|压角|壓角|边边|折过|折到|防伪|防偽|掉包|防拆|封口贴',
  },
  neck: { latin: 'necks?|leher', han: '瓶颈|瓶頸|颈' },
};

const FEATURE_KW: Record<Feature, KW> = {
  print: {
    latin: 'print(?:s|ing|ed|ers?)?|batch(?: numbers?| codes?)?|expiry|expiration|date codes?|best before|barcodes?|qr(?: codes?)?|variable data|coding|(?:men)?cetak\\w*|kod batch|tarikh luput',
    han: '打印|喷码|噴碼|批号|批號|日期|条码|條碼|二维码|二維碼|保质期',
  },
  checking: { latin: 'check(?:s|ing)?|vision|inspect(?:ion|ing)?|semak\\w*|periksa|pemeriksaan', han: '检测|檢測|视觉|視覺|检查|檢查' },
  feeder: { latin: 'feeders?|auto[- ]?feed(?:er|ing)?|penyuap\\w*|pemakan', han: '送料' },
  jig: { latin: 'jigs?|fixtures?', han: '治具|夹具|夾具' },
  'corner-press': { latin: 'corner[- ]?press|tekan sudut', han: '压角|壓角' },
};

const LABEL_KW: KW = {
  latin: 'labels?|labell?(?:ing|ers?|ed)|stickers?|melabel|pelabel\\w*|pelekat',
  // "封口贴" and "防拆贴" are seals made of a label ("要贴", "贴在…"): a labelling job, not a heat sealer.
  han: '贴标|貼標|标签|標籤|标贴|貼紙|贴纸|封口贴|防拆贴|防伪贴|(?:要|需要|想|可以)贴|贴(?:在|到|上)',
};
const SEAL_KW: KW = {
  latin: 'seal(?:s|ing|ed|er|ers)?|heat[- ]?seal\\w*|band[- ]?seal\\w*|pateri\\w*|pengedap\\w*|mengedap|mengimpal|tutup (?:plastik|beg|pek|bungkusan|paket)|close (?:the )?(?:plastic|bags?)',
  han: '封口|封合|热封|熱封',
};
const THREE_D_KW: KW = {
  latin: '3d|prototypes?|prototyping|prototaip|pencetak 3d',
  han: '3d|原型|立体打印|立體打印',
};
const PRINTER_KW: KW = { latin: 'printers?|pencetak', han: '打印机|打印機' };
const PRINT_DATA_KW: KW = {
  latin: 'batch|expiry|expiration|date codes?|barcodes?|qr|variable data|tarikh|kod batch',
  han: '批号|批號|日期|条码|條碼|二维码|二維碼|喷码|噴碼',
};
const SEMI_KW: KW = { latin: 'semi[- ]?auto(?:matic|matik)?|separa(?: auto(?:matik)?)?', han: '半自动|半自動' };
const AUTO_FEEDER_KW: KW = { latin: 'auto[- ]?feed\\w*|automatic feed\\w*|penyuap auto\\w*', han: '自动送料|自動送料' };
const AUTO_KW: KW = {
  latin: 'fully[- ]?auto(?:matic|matik)?|automatic(?:ally)?|automatik|auto|in[- ]?line',
  han: '全自动|全自動|自动|自動',
};
const NOT_SURE_KW: KW = {
  latin:
    "not sure|unsure|don't know|do not know|dunno|no idea|whatever you recommend|you decide|up to you|not certain|tidak pasti|tak pasti|belum pasti|tidak tahu|tak tahu|terpulang",
  han: '不确定|不確定|不太确定|不太確定|不知道|不清楚|随便|隨便|你们决定|你們決定',
};

/**
 * Work Auraplex does not do. When the visitor describes only this, the honest
 * answer is that we do not list a machine for it (never "the closest labeller").
 */
const OUT_OF_SCOPE_KW: KW = {
  latin:
    'fill(?:s|ed|ing|ers?)?|cappers?|capping|cartoning|blister|shrink(?:[- ]?(?:sleeves?|wrap|tunnel))?|sleeve|cnc|laser|injection moulding|extrud\\w*|welding|coffee|bagging|palleti[sz]\\w*|mixers?|mixing|mengisi|pengisian|pengisi|penutup botol|pembungkusan beg|kopi',
  han: '灌装|灌裝|装瓶|裝瓶|封盖|封蓋|旋盖|旋蓋|装箱|裝箱|封箱|热缩|熱縮|套标|套標|装袋|裝袋|咖啡|吹瓶|激光|数控|數控',
};

const M = {
  container: Object.fromEntries((Object.keys(CONTAINER_KW) as Container[]).map((k) => [k, compile(CONTAINER_KW[k])])) as Record<Container, Matcher>,
  produce: compile(PRODUCE_KW),
  bottle: compile(GENERIC_BOTTLE_KW),
  position: Object.fromEntries((Object.keys(POSITION_KW) as Position[]).map((k) => [k, compile(POSITION_KW[k])])) as Record<Position, Matcher>,
  feature: Object.fromEntries((Object.keys(FEATURE_KW) as Feature[]).map((k) => [k, compile(FEATURE_KW[k])])) as Record<Feature, Matcher>,
  label: compile(LABEL_KW),
  seal: compile(SEAL_KW),
  threeD: compile(THREE_D_KW),
  printer: compile(PRINTER_KW),
  printData: compile(PRINT_DATA_KW),
  semi: compile(SEMI_KW),
  autoFeeder: compile(AUTO_FEEDER_KW),
  auto: compile(AUTO_KW),
  notSure: compile(NOT_SURE_KW),
  outOfScope: compile(OUT_OF_SCOPE_KW),
};

const CONTAINER_ORDER = Object.keys(CONTAINER_KW) as Container[];
const POSITION_ORDER = Object.keys(POSITION_KW) as Position[];
const FEATURE_ORDER = Object.keys(FEATURE_KW) as Feature[];

function norm(text: string): string {
  return String(text ?? '').normalize('NFKC').toLowerCase().replace(/[’‘]/g, "'");
}

/**
 * Reads the visitor's words (every turn they have written) into slots.
 * `_lang` is accepted for the interface; the keyword lists of all three
 * languages are tried on every text, so code-switched messages work.
 */
export function extractSlots(userTexts: string[], _lang: Lang = 'en'): Slots {
  const text = norm(userTexts.join(' \n '));

  let containers = CONTAINER_ORDER.filter((c) => hit(text, M.container[c]));
  if (hit(text, M.produce)) containers = [...new Set<Container>([...containers, 'tray', 'pouch'])];
  // A bottle with no other shape named is a round bottle.
  if (containers.length === 0 && hit(text, M.bottle)) containers = ['round'];
  let positions = POSITION_ORDER.filter((p) => hit(text, M.position[p]));
  let features = FEATURE_ORDER.filter((f) => hit(text, M.feature[f]));

  // Automation: "semi-auto" must not also count as "auto", and "auto feeder" is a feature, not a preference.
  const hasSemi = hit(text, M.semi);
  const rest = strip(strip(text, M.semi), M.autoFeeder);
  const hasAuto = hit(rest, M.auto);
  let automation: Slots['automation'] = hasSemi && !hasAuto ? 'semi' : hasAuto && !hasSemi ? 'auto' : null;

  const labelWords = hit(text, M.label);
  const sealWords = hit(text, M.seal);
  const threeD = hit(text, M.threeD);
  const printerWord = hit(text, M.printer);
  const printData = hit(text, M.printData);

  let family: Slots['family'] = null;
  if (threeD && !(labelWords || containers.length)) family = 'print3d';
  else if (printerWord && !labelWords && !printData && !threeD && containers.length === 0 && positions.length === 0) family = 'print3d';
  else if (threeD) family = null; // wants both labelling and 3D printing: let the scores decide
  else if (sealWords && !labelWords) family = 'seal';
  else if (labelWords || containers.length || positions.length || features.length) family = 'label';

  // A 3D printer or a sealer has no container/position/automation choices to match.
  if (family === 'print3d' || family === 'seal') {
    if (family === 'print3d') {
      containers = [];
      positions = [];
      features = [];
      automation = null;
    } else {
      positions = [];
      features = [];
    }
  }

  return { containers, positions, automation, features, family, notSure: hit(text, M.notSure) };
}

/** True when the visitor describes only work we do not do (filling, capping, cartoning…). */
export function detectOutOfScope(userTexts: string[]): boolean {
  const text = norm(userTexts.join(' \n '));
  if (!hit(text, M.outOfScope)) return false;
  // "We fill bottles and then need labels" is a labelling question.
  return !(hit(text, M.label) || hit(text, M.seal) || hit(text, M.threeD) || hit(text, M.printer) || hit(text, M.printData));
}

// ── The curated attribute table ──────────────────────────────────────────────

export type MachineAttrs = {
  family: Family;
  containers: Container[];
  positions: Position[];
  /** Semi-automatic: the operator loads each product. */
  semi?: boolean;
  features: Feature[];
  /**
   * The feature the machine is chiefly sold for (its own description opens with
   * it). It breaks a tie between machines that all offer the feature: "batch and
   * expiry date printing" points at the machine whose first line is exactly that.
   */
  primary?: Feature[];
  /**
   * Adapts to different shapes and positions (the Flexy). It earns no bonus for that: a machine
   * built for the named container beats it, and with nothing named it simply comes first among
   * equals (it sits early in the catalogue), which is the honest best guess.
   */
  generic?: boolean;
};

const L = (containers: Container[], positions: Position[], o: Partial<MachineAttrs> = {}): MachineAttrs => ({
  family: 'label',
  containers,
  positions,
  features: [],
  ...o,
});

/**
 * One entry per machine in the catalogue, written from the machine's own
 * published description. The check script fails if a catalogue slug is missing
 * here or an entry points at a slug that no longer exists. A machine added in
 * the content admin that is not listed gets attributes derived from its name,
 * tags and summary (`machineAttrs`).
 */
export const CURATED_MACHINE_ATTRS: Record<string, MachineAttrs> = {
  // Round bottles and jars
  'semi-auto-round-bottle-labelling-machine': L(['round'], ['wrap'], { semi: true }),
  'vertical-wrap-around-labelling-machine': L(['round'], ['wrap'], { semi: true }),
  'semi-auto-wrap-around-labelling-machine': L(['round', 'oval', 'irregular'], ['wrap', 'front-back'], { semi: true, features: ['jig'] }),
  // "Side labels on flat-sided containers": square and rectangular bottles are flat-sided.
  'two-in-one-wrap-around-side-labelling-machine': L(['round', 'flat', 'square'], ['wrap', 'side']),
  'body-neck-labelling-machine': L(['round'], ['neck']),
  // Oval, rectangular, square and canned
  'front-back-labelling-machine': L(['oval', 'square'], ['front-back']),
  'three-side-labelling-machine': L(['square'], ['three-side']),
  'one-side-wrap-around-side-labelling-machine': L(['can', 'oval'], ['wrap', 'side'], { features: ['jig'] }),
  'two-side-labelling-machine': L(['round', 'can', 'box'], ['two-side', 'side', 'front-back']),
  // Trays and eggs
  'egg-tray-labelling-machine': L(['egg', 'tray'], []),
  'print-apply-labeller': L(['tray'], ['top'], { features: ['print'] }),
  // Boxes, cartons and flat surfaces
  'top-labelling-machine': L(['box'], ['top']),
  'standard-top-labelling-machine': L(['box', 'flat', 'pouch'], ['top']),
  'flat-labelling-machine': L(['box', 'pouch', 'tray', 'flat'], ['top']),
  'top-labelling-machine-with-corner-press-device': L(['box'], ['top', 'corner'], { features: ['corner-press'] }),
  'two-side-labelling-machine-with-corner-press': L(['box'], ['corner', 'side'], { features: ['corner-press'] }),
  'print-apply-top-labelling-machine': L(['box', 'flat'], ['top'], { features: ['print'], primary: ['print'] }),
  'top-labelling-machine-with-thermal-transfer-printer-auto-feeder': L(['box'], ['top'], { features: ['print', 'feeder'], primary: ['feeder'] }),
  'top-labelling-machine-with-thermal-transfer-printer-auto-feeder-v2': L(['box'], ['top'], { features: ['print', 'feeder'], primary: ['feeder'] }),
  // Irregular shapes, bottoms, anything
  'customized-top-labelling-machine': L(['irregular'], ['top']),
  'custom-top-labelling-machine-with-checking-system': L(['irregular', 'round'], ['top'], { features: ['checking', 'jig'] }),
  'customized-bottom-labelling-machine': L(['tray'], ['bottom']),
  'bottom-labelling-machine': L([], ['bottom']),
  'flexy-applicator': L(['irregular'], [], { generic: true }),
  // Packaging and 3D printing
  'continuous-band-sealing-machine': { family: 'seal', containers: ['pouch'], positions: [], features: [] },
  'ar600-3d-printer': { family: 'print3d', containers: [], positions: [], features: [] },
  'ar320-3d-printer': { family: 'print3d', containers: [], positions: [], features: [] },
  'ar220-3d-printer': { family: 'print3d', containers: [], positions: [], features: [] },
};

/** Curated attributes, or attributes read from the machine's own name, tags and summary. */
export function machineAttrs(m: MachineFacts): MachineAttrs {
  const curated = CURATED_MACHINE_ATTRS[m.slug];
  if (curated) return curated;
  const family: Family =
    m.category === 'packaging' ? 'seal' : m.category === 'automation' && /3d|printer/i.test(m.nameEn) ? 'print3d' : 'label';
  if (family !== 'label') return { family, containers: [], positions: [], features: [] };
  const s = extractSlots([`${m.nameEn}. ${m.summaryEn}. ${m.tags.join(' ')}`]);
  return { family, containers: s.containers, positions: s.positions, semi: s.automation === 'semi', features: s.features };
}

// ── Scoring ──────────────────────────────────────────────────────────────────

type Row = { slug: string; score: number; sig: string; index: number };

function signature(a: MachineAttrs): string {
  return JSON.stringify([a.family, [...a.containers].sort(), [...a.positions].sort(), !!a.semi, [...a.features].sort(), !!a.generic]);
}

/**
 * The spec's formula, with small "specialist" adjustments so that the machine
 * built for exactly this job beats a machine that merely can do it: a container
 * type the machine lists but the visitor did not ask for costs 1 (at most 2), so
 * does a feature (printing, feeder…) the visitor did not ask for, and a feature
 * the visitor did ask for that the machine lacks costs 2.
 */
function scoreMachine(s: Slots, a: MachineAttrs): number {
  let score = 0;
  if (s.family) score += a.family === s.family ? 4 : -10;

  const mc = s.containers.filter((c) => a.containers.includes(c)).length;
  score += 3 * mc;
  if (mc > 0) score -= Math.min(2, a.containers.length - mc);

  const mp = s.positions.filter((p) => a.positions.includes(p)).length;
  score += 3 * mp;
  for (const want of s.positions) {
    if (want === 'top' && a.positions.includes('bottom') && !a.positions.includes('top')) score -= 3;
    if (want === 'bottom' && a.positions.includes('top') && !a.positions.includes('bottom')) score -= 3;
  }

  if (s.automation === 'semi' && a.semi) score += 2;
  if (s.automation === 'auto' && a.semi) score -= 2;

  const mf = s.features.filter((f) => a.features.includes(f)).length;
  score += 2 * Math.min(mf, 2);
  if (a.primary?.some((f) => s.features.includes(f))) score += 1;
  if (a.family === 'label') {
    score -= Math.min(2, a.features.filter((f) => !s.features.includes(f)).length);
    // Printing, checking, a feeder or a corner press that was asked for and is missing is a real gap
    // (a holding jig is a detail the visitor would not name, so it never counts against a machine).
    score -= 2 * Math.min(2, s.features.filter((f) => f !== 'jig' && !a.features.includes(f)).length);
  }

  return score;
}

function rankMachines(slots: Slots, machines: MachineFacts[]): Row[] {
  return machines
    .map((m, index) => {
      const a = machineAttrs(m);
      return { slug: m.slug, score: scoreMachine(slots, a), sig: signature(a), index };
    })
    .sort((x, y) => y.score - x.score || x.index - y.index);
}

/**
 * The catalogue ranked by the Finder's own scoring, best first (ties in catalogue order). The chat
 * uses it for a question about a container shape ("which machine labels square jars?"), so it
 * names the same machines the Finder would.
 */
export function rankBySlots(slots: Slots, machines: MachineFacts[]): { slug: string; score: number }[] {
  return rankMachines(slots, machines).map((r) => ({ slug: r.slug, score: r.score }));
}

type Level = 'high' | 'medium' | 'low' | 'none';

/**
 * Confidence from the top score and its lead. The runner-up is the best machine
 * that is NOT a twin of the winner (two machines with the same attributes, such
 * as the two thermal-transfer top labellers, are listed together instead of
 * cancelling each other's lead).
 */
function confidenceOf(rows: Row[]): { level: Level; s1: number; gap: number } {
  const top = rows[0];
  if (!top) return { level: 'none', s1: 0, gap: 0 };
  const other = rows.find((r) => r.sig !== top.sig);
  const gap = other ? top.score - other.score : top.score;
  const s1 = top.score;
  const level: Level = s1 >= 6 && gap >= 3 ? 'high' : s1 >= 3 && gap >= 1 ? 'medium' : s1 >= 2 ? 'low' : 'none';
  return { level, s1, gap };
}

// ── Wording (en / ms / zh) ───────────────────────────────────────────────────

const CONTAINER_WORD: Record<Lang, Record<Container, string>> = {
  en: { round: 'round bottles', oval: 'oval bottles', square: 'square or rectangular containers', flat: 'flat surfaces', box: 'boxes and cartons', can: 'cans', tray: 'trays', egg: 'egg trays', pouch: 'pouches', irregular: 'irregular shapes' },
  ms: { round: 'botol bulat', oval: 'botol bujur', square: 'bekas segi empat', flat: 'permukaan rata', box: 'kotak dan karton', can: 'tin', tray: 'dulang', egg: 'dulang telur', pouch: 'pek', irregular: 'bentuk tidak sekata' },
  zh: { round: '圆瓶', oval: '椭圆瓶', square: '方形或矩形容器', flat: '平面', box: '纸盒和纸箱', can: '罐', tray: '托盘', egg: '蛋托', pouch: '袋装产品', irregular: '异形容器' },
};
const POSITION_WORD: Record<Lang, Record<Position, string>> = {
  en: { top: 'top labels', bottom: 'bottom labels', side: 'side labels', wrap: 'wrap-around labels', 'front-back': 'front and back labels', 'two-side': 'labels on both sides', 'three-side': 'three-side labels', corner: 'corner labels', neck: 'neck labels' },
  ms: { top: 'label atas', bottom: 'label bawah', side: 'label sisi', wrap: 'label balut keliling', 'front-back': 'label depan dan belakang', 'two-side': 'label pada kedua-dua sisi', 'three-side': 'label tiga sisi', corner: 'label sudut', neck: 'label leher' },
  zh: { top: '顶部贴标', bottom: '底部贴标', side: '侧面贴标', wrap: '环绕贴标', 'front-back': '正反面贴标', 'two-side': '双面贴标', 'three-side': '三面贴标', corner: '边角贴标', neck: '瓶颈贴标' },
};
const FEATURE_WORD: Record<Lang, Record<Feature, string>> = {
  en: { print: 'printing batch numbers or dates', checking: 'inspection of each label', feeder: 'an automatic feeder', jig: 'a holding jig', 'corner-press': 'corner pressing' },
  ms: { print: 'pencetakan nombor kelompok atau tarikh', checking: 'pemeriksaan setiap label', feeder: 'penyuap automatik', jig: 'jig pemegang', 'corner-press': 'penekanan sudut' },
  zh: { print: '打印批号或日期', checking: '逐张标签检测', feeder: '自动送料', jig: '定位夹具', 'corner-press': '压角' },
};
const FAMILY_WORD: Record<Lang, Record<'seal' | 'print3d', string>> = {
  en: { seal: 'sealing packaging on a continuous band', print3d: 'in-house printing of prototypes and fixtures' },
  ms: { seal: 'mengedap pembungkusan pada jalur berterusan', print3d: 'pencetakan prototaip dan jig secara dalaman' },
  zh: { seal: '在连续输送带上封口', print3d: '自行 3D 打印原型与夹具' },
};
const AUTOMATION_WORD: Record<Lang, Record<'semi' | 'auto', string>> = {
  en: { semi: 'a semi-automatic machine', auto: 'a fully automatic machine' },
  ms: { semi: 'mesin separa automatik', auto: 'mesin automatik sepenuhnya' },
  zh: { semi: '半自动机器', auto: '全自动机器' },
};

const SEP: Record<Lang, string> = { en: ', ', ms: ', ', zh: '、' };

/** "egg trays" is said once: the plain tray is dropped when the egg tray is there. */
function shownContainers(list: Container[]): Container[] {
  return list.includes('egg') ? list.filter((c) => c !== 'tray') : list;
}

/** The visitor's needs as a short phrase of words (never numbers), or '' when nothing was recognised. */
function echoSlots(s: Slots, lang: Lang): string {
  const parts: string[] = [];
  if (s.family === 'seal' || s.family === 'print3d') {
    parts.push(FAMILY_WORD[lang][s.family]);
  } else {
    parts.push(...shownContainers(s.containers).slice(0, 3).map((c) => CONTAINER_WORD[lang][c]));
    parts.push(...s.positions.slice(0, 2).map((p) => POSITION_WORD[lang][p]));
    if (s.automation) parts.push(AUTOMATION_WORD[lang][s.automation]);
    parts.push(...s.features.slice(0, 2).map((f) => FEATURE_WORD[lang][f]));
  }
  return parts.join(SEP[lang]);
}

type QuestionId = 'container' | 'position' | 'automation';

const QUESTION: Record<Lang, Record<QuestionId, string>> = {
  en: {
    container: 'What are you labelling: round or oval bottles, boxes or cartons, cans, egg trays or something else?',
    position: 'Where should the label go: around the bottle, on the top, on the bottom, on the front and back, or on a corner?',
    automation: 'Do you prefer a semi-automatic or a fully automatic machine, and do you need to print batch numbers or dates on the labels?',
  },
  ms: {
    container: 'Apa yang anda labelkan: botol bulat atau bujur, kotak atau karton, tin, dulang telur atau yang lain?',
    position: 'Di mana label hendak ditampal: keliling botol, di atas, di bawah, di depan dan belakang, atau di sudut?',
    automation: 'Adakah anda mahu mesin separa automatik atau automatik sepenuhnya, dan perlukah anda mencetak nombor kelompok atau tarikh pada label?',
  },
  zh: {
    container: '您要给什么贴标：圆瓶或椭圆瓶、纸盒或纸箱、罐子、蛋托，还是其他？',
    position: '标签要贴在哪里：绕瓶一圈、顶部、底部、正反两面，还是边角？',
    automation: '您想要半自动还是全自动机器，标签上需要打印批号或日期吗？',
  },
};

const T: Record<
  Lang,
  {
    noted: (echo: string) => string;
    closest: (echo: string, name: string) => string;
    closestOnly: (name: string) => string;
    similar: (names: string) => string;
    teamMedium: string;
    teamLow: string;
    noMatch: string;
    /** Nothing about the product was recognised: not "we do not make that", but "I could not pin it down". */
    unclear: string;
    noMatchBrowse: (path: string) => string;
    finalGuarantee: string;
    reason: {
      container: (w: string) => string;
      position: (w: string) => string;
      semi: string;
      auto: string;
      feature: (w: string) => string;
      family: (w: string) => string;
    };
    replacedReply: (name: string) => string;
  }
> = {
  en: {
    noted: (echo) => `Noted: ${echo}. `,
    closest: (echo, name) => `From what you've told me (${echo}), the closest match is the ${name}.`,
    closestOnly: (name) => `The closest match I can suggest is the ${name}.`,
    similar: (names) => ` Similar options: ${names}.`,
    teamMedium: ' Our team can confirm the fit for your product on WhatsApp.',
    teamLow: ' This is a best guess from limited details, so our team will confirm the fit with you on WhatsApp.',
    noMatch: "We don't list a machine for that. Our team can advise you directly on WhatsApp.",
    unclear: "I couldn't match a machine from what you've told me. Our team can help you choose directly on WhatsApp.",
    noMatchBrowse: (path) => ` You can also browse everything we build at ${path}.`,
    finalGuarantee: 'Tell me what you want to label and I will suggest a machine, or ask our team directly on WhatsApp.',
    reason: {
      container: (w) => `Suits ${w}`,
      position: (w) => `Applies ${w}`,
      semi: 'Semi-automatic, as you asked',
      auto: 'Suited to automatic operation, as you asked',
      feature: (w) => `Offers ${w}`,
      family: (w) => `Built for ${w}`,
    },
    replacedReply: (name) => `The closest match for what you've described is the ${name}. Our team can confirm the fit on WhatsApp.`,
  },
  ms: {
    noted: (echo) => `Baik, dicatat: ${echo}. `,
    closest: (echo, name) => `Berdasarkan maklumat anda (${echo}), padanan paling hampir ialah ${name}.`,
    closestOnly: (name) => `Padanan paling hampir yang boleh saya cadangkan ialah ${name}.`,
    similar: (names) => ` Pilihan serupa: ${names}.`,
    teamMedium: ' Pasukan kami boleh mengesahkan kesesuaiannya untuk produk anda di WhatsApp.',
    teamLow: ' Ini anggaran terbaik berdasarkan maklumat yang terhad, jadi pasukan kami akan mengesahkan kesesuaiannya dengan anda di WhatsApp.',
    noMatch: 'Kami tidak menyenaraikan mesin untuk keperluan itu. Pasukan kami boleh menasihati anda terus di WhatsApp.',
    unclear: 'Saya tidak dapat memadankan mesin berdasarkan maklumat anda. Pasukan kami boleh membantu anda memilih terus di WhatsApp.',
    noMatchBrowse: (path) => ` Anda juga boleh melihat semua yang kami bina di ${path}.`,
    finalGuarantee: 'Beritahu saya apa yang anda mahu labelkan dan saya akan cadangkan mesin, atau tanya pasukan kami terus di WhatsApp.',
    reason: {
      container: (w) => `Sesuai untuk ${w}`,
      position: (w) => `Menampal ${w}`,
      semi: 'Separa automatik, seperti yang anda minta',
      auto: 'Sesuai untuk operasi automatik, seperti yang anda minta',
      feature: (w) => `Menyediakan ${w}`,
      family: (w) => `Dibina untuk ${w}`,
    },
    replacedReply: (name) => `Padanan paling hampir dengan huraian anda ialah ${name}. Pasukan kami boleh mengesahkan kesesuaiannya di WhatsApp.`,
  },
  zh: {
    noted: (echo) => `好的，已记下：${echo}。`,
    closest: (echo, name) => `根据您提供的信息（${echo}），最接近的机器是${name}。`,
    closestOnly: (name) => `我能推荐的最接近的机器是${name}。`,
    similar: (names) => `类似机型：${names}。`,
    teamMedium: '我们的团队可通过 WhatsApp 为您确认是否适合您的产品。',
    teamLow: '这是根据有限信息做出的初步判断，我们的团队会通过 WhatsApp 与您确认是否合适。',
    noMatch: '我们暂时没有适合这一需求的机器。我们的团队可以通过 WhatsApp 直接为您提供建议。',
    unclear: '根据目前的信息我还无法匹配到合适的机器。我们的团队可以通过 WhatsApp 直接帮您挑选。',
    noMatchBrowse: (path) => `您也可以在 ${path} 浏览我们制造的全部机器。`,
    finalGuarantee: '请告诉我您想给什么贴标，我会为您推荐机器，或通过 WhatsApp 直接咨询我们的团队。',
    reason: {
      container: (w) => `适用于${w}`,
      position: (w) => `可进行${w}`,
      semi: '半自动，符合您的要求',
      auto: '适合自动化运行，符合您的要求',
      feature: (w) => `具备${w}`,
      family: (w) => `专为${w}而设计`,
    },
    replacedReply: (name) => `与您的描述最接近的机器是${name}。我们的团队可通过 WhatsApp 为您确认是否合适。`,
  },
};

/** The templates carry their own spacing (Chinese has none), so the parts are simply joined. */
function joinSentences(_lang: Lang, ...parts: string[]): string {
  return parts.filter(Boolean).join('').replace(/\s{2,}/g, ' ').trim();
}

/** The first sentence of a summary, cut at a word boundary when it is long. */
export function firstSentence(text: string, max = 200): string {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!t) return '';
  let end = t.length;
  for (const m of t.matchAll(/[.!?](?=\s|$)|[。！？]/g)) {
    // "e.g.", "i.e.", "etc." and "cth." (contoh) do not end a sentence.
    if (/(?:^|[\s(])(?:e\.g|i\.e|etc|vs|cth|mis|dll)$/i.test(t.slice(0, m.index))) continue;
    end = m.index + 1;
    break;
  }
  let s = t.slice(0, end).trim();
  if (s.length > max) {
    const cut = s.slice(0, max);
    const at = cut.lastIndexOf(' ');
    s = `${(at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[,;:，；：、\s]+$/, '')}…`;
  }
  return s;
}

/** What the guard made of a piece of text (see ReconcileInput.check). */
type Check = (text: string) => { text: string; redactions: string[]; unknown: boolean; wrongLanguage: boolean; handoffOnly: boolean };

/**
 * The site's own sentence when the guard has nothing to say about it, or '' when it must not
 * be shown (a figure the site does not state, the wrong language…). The original wording is
 * kept, not the guard's normalised copy, so Chinese punctuation and "…" stay as published.
 */
function cleaned(text: string, check: Check | undefined): string {
  if (!check) return text;
  try {
    const v = check(text);
    return v && v.redactions.length === 0 && !v.wrongLanguage && !v.unknown && !v.handoffOnly ? text.trim() : '';
  } catch {
    return '';
  }
}

/**
 * Up to 3 reasons: what matched the visitor's words, then the machine's own first
 * summary sentence. The summary comes from the content admin, so it goes through
 * the guard when one is given: a sentence with an unpublished figure, or in the
 * wrong language (an untranslated summary), is left out.
 */
function reasonsFor(m: MachineFacts, a: MachineAttrs, s: Slots, lang: Lang, check?: Check): string[] {
  const t = T[lang].reason;
  const out: string[] = [];
  const mc = shownContainers(s.containers.filter((c) => a.containers.includes(c)));
  if (mc.length) out.push(t.container(mc.slice(0, 3).map((c) => CONTAINER_WORD[lang][c]).join(SEP[lang])));
  const mp = s.positions.filter((p) => a.positions.includes(p));
  if (mp.length) out.push(t.position(mp.slice(0, 2).map((p) => POSITION_WORD[lang][p]).join(SEP[lang])));
  if (s.automation === 'semi' && a.semi) out.push(t.semi);
  const mf = s.features.filter((f) => a.features.includes(f));
  if (mf.length) out.push(t.feature(mf.slice(0, 2).map((f) => FEATURE_WORD[lang][f]).join(SEP[lang])));
  if ((s.family === 'seal' || s.family === 'print3d') && a.family === s.family) out.push(t.family(FAMILY_WORD[lang][s.family]));
  const summary = cleaned(firstSentence(m.summary), check);
  return [...out.slice(0, summary ? 2 : 3), ...(summary ? [summary] : [])];
}

// ── Recommending ─────────────────────────────────────────────────────────────

/** The language replies are written in: the last thing the visitor wrote, when it is clear, else `lang`. */
function replyLang(history: FinderTurn[], lang: Lang): Lang {
  const last = [...history].reverse().find((h) => h.role === 'user' && typeof h.content === 'string');
  if (!last) return lang;
  // The first words say which language it is; a long text is not read in full.
  const d = detectLanguage(last.content.slice(0, 500), lang);
  return d.confident ? d.lang : lang;
}

function userTexts(history: FinderTurn[]): string[] {
  return history.filter((h) => h.role === 'user' && typeof h.content === 'string').map((h) => h.content);
}

/** Questions already put to the visitor (in any language), so none is ever asked twice. */
function askedIds(history: FinderTurn[]): Set<QuestionId> {
  const asked = new Set<QuestionId>();
  for (const h of history) {
    if (h.role !== 'assistant' || typeof h.content !== 'string') continue;
    for (const l of ['en', 'ms', 'zh'] as Lang[]) {
      for (const id of ['container', 'position', 'automation'] as QuestionId[]) {
        if (h.content.includes(QUESTION[l][id])) asked.add(id);
      }
    }
  }
  return asked;
}

function nextQuestion(slots: Slots, asked: Set<QuestionId>): QuestionId | null {
  const order: [QuestionId, boolean][] = [
    ['container', slots.containers.length > 0],
    ['position', slots.positions.length > 0],
    ['automation', slots.automation !== null || slots.features.length > 0],
  ];
  for (const [id, filled] of order) if (!filled && !asked.has(id)) return id;
  return null;
}

function noMatchResult(lang: Lang, slots: Slots, ranked: RulesResult['ranked'], unclear = false): RulesResult {
  const t = T[lang];
  return {
    reply: joinSentences(lang, unclear ? t.unclear : t.noMatch, t.noMatchBrowse(`/${lang}/products`)),
    recommendation: null,
    noMatch: true,
    slots,
    ranked,
  };
}

export function recommendByRules(history: FinderTurn[], machines: MachineFacts[], lang: Lang, check?: Check): RulesResult {
  const L = replyLang(history, lang);
  const t = T[L];
  const texts = userTexts(history);
  const userTurns = texts.length;
  const slots = extractSlots(texts, L);
  const rows = rankMachines(slots, machines);
  const ranked = rows.map((r) => ({ slug: r.slug, score: r.score }));

  // Work we do not do (filling, capping, cartoning): say so at once.
  if (detectOutOfScope(texts)) return noMatchResult(L, slots, ranked);
  // They want a family the catalogue has no machine for.
  if (slots.family && !machines.some((m) => machineAttrs(m).family === slots.family)) return noMatchResult(L, slots, ranked);

  const { level } = confidenceOf(rows);
  const force = userTurns >= 3 || slots.notSure;
  const recognised = slots.containers.length > 0 || slots.positions.length > 0 || slots.features.length > 0 || slots.family !== null || slots.automation !== null;

  const recommend = (conf: 'high' | 'medium' | 'low'): RulesResult => {
    const top = rows[0];
    const m = machines.find((x) => x.slug === top.slug)!;
    const a = machineAttrs(m);
    const echo = echoSlots(slots, L);
    const twins = rows
      .filter((r) => r.slug !== top.slug && r.sig === top.sig && r.score === top.score)
      .slice(0, 2)
      .map((r) => machines.find((x) => x.slug === r.slug)!.name);
    const reply = joinSentences(
      L,
      echo ? t.closest(echo, m.name) : t.closestOnly(m.name),
      twins.length ? t.similar(twins.join(SEP[L])) : '',
      conf === 'medium' ? t.teamMedium : conf === 'low' ? t.teamLow : '',
    );
    return {
      reply,
      recommendation: { recommendedSlug: m.slug, confidence: conf, reasons: reasonsFor(m, a, slots, L, check) },
      noMatch: false,
      slots,
      ranked,
    };
  };

  if (level === 'high' || level === 'medium') return recommend(level);
  if (force && level === 'low') return recommend('low');
  if (force && (recognised || userTurns >= 3)) return noMatchResult(L, slots, ranked, !recognised);

  // Not enough yet: ask ONE next question, never one already answered or asked.
  const q = nextQuestion(slots, askedIds(history));
  if (q) {
    const echo = echoSlots(slots, L);
    return {
      reply: joinSentences(L, echo ? t.noted(echo) : '', QUESTION[L][q]),
      recommendation: null,
      noMatch: false,
      slots,
      ranked,
    };
  }
  // Every question has been put and the answers matched nothing.
  if (level === 'low') return recommend('low');
  return noMatchResult(L, slots, ranked, !recognised);
}

// ── Slugs ────────────────────────────────────────────────────────────────────

const slugify = (s: string): string =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');

/**
 * Turns whatever the model wrote into a real catalogue slug, or null. It trims,
 * lower-cases, strips "/products/" and any query, un-slugifies, and falls back
 * to the machine's name. A near miss is not guessed.
 */
export function resolveSlug(value: unknown, machines: MachineFacts[]): string | null {
  if (typeof value !== 'string') return null;
  let v = value.trim();
  if (!v || v.length > 300) return null;
  try {
    v = decodeURIComponent(v);
  } catch {
    /* keep the raw text */
  }
  v = v.replace(/^["'`]+|["'`]+$/g, '').trim();
  const at = v.toLowerCase().lastIndexOf('/products/');
  if (at >= 0) v = v.slice(at + '/products/'.length);
  v = v.split(/[?#]/)[0].replace(/\/+$/, '').trim();
  const key = slugify(v);
  if (!key) return null;
  const hitMachine = machines.find((m) => slugify(m.slug) === key) ?? machines.find((m) => slugify(m.nameEn) === key || slugify(m.name) === key);
  return hitMachine ? hitMachine.slug : null;
}

// ── Reconciling the model's reply ────────────────────────────────────────────

export type ReconcileInput = {
  history: FinderTurn[];
  lang: Lang;
  machines: MachineFacts[];
  model: { status: 'ok'; data: unknown } | { status: 'failed' | 'timeout' | 'skipped' };
  /** Wraps checkOutput(text, siteText, lang, {contacts, visitorText, expectLang}). */
  check: Check;
};

export type ReconcileResult = {
  reply: string;
  recommendation: Recommendation | null;
  source: 'model' | 'rules';
  noMatch: boolean;
};

/** Figure kinds the guard reports; a reply with one of these is never shown. */
const FIGURE_REDACTION = /^(?:speed|price|time|certification|spec|provenance|identity|ungrounded)\b/;

const normName = (s: string): string => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/** Catalogue machines named in `text`, longest name first so "Top Labelling Machine" inside a longer name is not counted twice. */
function mentionedMachines(text: string, machines: MachineFacts[]): Set<string> {
  let t = normName(text);
  const names = machines
    .flatMap((m) => [m.name, m.nameEn, m.slug].map((n) => ({ slug: m.slug, n: normName(n) })))
    .filter((x) => x.n.length >= 4)
    .sort((a, b) => b.n.length - a.n.length);
  const found = new Set<string>();
  for (const { slug, n } of names) {
    if (t.includes(n)) {
      found.add(slug);
      t = t.split(n).join('|');
    }
  }
  return found;
}

const LATIN_NAME_RE =
  /(?:\p{Lu}[\p{L}\p{N}&+-]*\s+){1,8}(?:Labell?ing Machines?|Labell?ers?|Applicators?|Printers?|Machines?|Sealers?|Sealing Machines?)(?![\p{L}])/gu;
const MALAY_NAME_RE = /\b(?:Mesin|Pelabel|Pencetak|Aplikator)(?:\s+(?:\p{Lu}[\p{L}\p{N}&+-]*|dengan|dan|&)){1,10}/gu;
const AR_CODE_RE = /\bAR\d{3}\b/g;
const HAN_NAME_RE = /([\u4e00-\u9fff]{0,6})(贴标机|貼標機|打印机|打印機|封口机|封口機|施贴器|施貼器)/g;
const HAN_GENERIC =
  /(?:半自动|全自动|自动|手动|顶部|底部|双面|单面|三面|环绕|平面|圆瓶|圆形|椭圆|方形|蛋托|定制|立式|侧面|标准|打印|转印|压角|检测|前后|二合一|我们的|推荐|合适|适合|这款|这台|一台|该|您的|的|是|用|为)$/;

/** Product names in `text` that are not in the catalogue (a made-up machine). */
function unknownProductNames(text: string, machines: MachineFacts[]): string[] {
  const known = machines.flatMap((m) => [m.name, m.nameEn, m.slug]).map(normName);
  const knownText = known.join('|');
  const bad: string[] = [];
  const check = (phrase: string) => {
    // "Our Machines…" or "The Machine…" at the start of a sentence is not a product name.
    const distinctive = phrase.replace(/\b(?:The|Our|This|That|These|Those|Your|Both|Each|Every|Any|All|An?|Auraplex)\s+/g, '');
    if (!/\s/.test(distinctive.trim())) return;
    const n = normName(phrase);
    if (n.length < 5) return;
    // Known when the phrase is part of a catalogue name, or contains one (a "The …" or "Our …" in front).
    if (knownText.includes(n) || known.some((k) => k.length >= 4 && n.includes(k))) return;
    bad.push(phrase);
  };
  for (const m of text.matchAll(LATIN_NAME_RE)) check(m[0]);
  for (const m of text.matchAll(MALAY_NAME_RE)) check(m[0]);
  for (const m of text.matchAll(AR_CODE_RE)) if (!knownText.includes(m[0].toLowerCase())) bad.push(m[0]);
  for (const m of text.matchAll(HAN_NAME_RE)) {
    const prefix = m[1] ?? '';
    const suffix = m[2];
    if (prefix.length === 0 || HAN_GENERIC.test(prefix)) continue;
    const tail = prefix.slice(-2) + suffix;
    if (knownText.includes(tail)) continue;
    bad.push(m[0]);
  }
  return bad;
}

const countQuestions = (s: string): number => (s.match(/[?？]/g) ?? []).length;

/** Keeps everything up to and including the first question. */
function firstQuestionOnly(s: string): string {
  const at = s.search(/[?？]/);
  return at < 0 ? s : s.slice(0, at + 1).trim();
}

function toReasons(v: unknown): string[] {
  const arr = Array.isArray(v) ? v : typeof v === 'string' ? [v] : [];
  return arr.filter((x): x is string => typeof x === 'string').map((x) => x.trim()).filter(Boolean).slice(0, 3);
}

const CONF_ORDER = { low: 0, medium: 1, high: 2 } as const;

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

function rulesResult(i: ReconcileInput): ReconcileResult {
  const r = recommendByRules(i.history, i.machines, i.lang, i.check);
  return { reply: r.reply, recommendation: r.recommendation, source: 'rules', noMatch: r.noMatch };
}

/**
 * Uses the model's reply only when every check passes; otherwise the rules
 * answer. Never throws, never returns an empty reply.
 */
export function reconcile(i: ReconcileInput): ReconcileResult {
  try {
    const out = reconcileInner(i);
    if (out.reply.trim()) return out;
  } catch {
    /* fall through to the rules */
  }
  try {
    const r = rulesResult(i);
    if (r.reply.trim()) return r;
  } catch {
    /* fall through to the fixed sentence */
  }
  return { reply: T[i.lang].finalGuarantee, recommendation: null, source: 'rules', noMatch: false };
}

function reconcileInner(i: ReconcileInput): ReconcileResult {
  if (i.model.status !== 'ok') return rulesResult(i);

  // 1. Tolerant parse.
  const data = i.model.data;
  if (!isRecord(data)) return rulesResult(i);
  const rawReply = typeof data.reply === 'string' ? data.reply.trim() : '';
  if (!rawReply) return rulesResult(i);
  const rawRec = isRecord(data.recommendation) ? data.recommendation : null;

  const rulesFirst = recommendByRules(i.history, i.machines, i.lang, i.check);
  // We do not make what they described: the plain hand-off is the honest answer, whatever the model said.
  if (rulesFirst.noMatch) return rulesResult(i);

  let slug: string | null = null;
  if (rawRec && rawRec.recommendedSlug != null && rawRec.recommendedSlug !== '') {
    slug = resolveSlug(rawRec.recommendedSlug, i.machines);
    if (!slug) return rulesResult(i); // 4. a slug that is not in the catalogue
  }

  // 3. The reply itself must pass the guard.
  const verdict = i.check(rawReply);
  if (verdict.wrongLanguage || verdict.unknown || verdict.handoffOnly) return rulesResult(i);
  if (verdict.redactions.some((r) => FIGURE_REDACTION.test(r))) return rulesResult(i);
  let reply = verdict.text.trim();
  if (!reply) return rulesResult(i);

  // A model that only asks another question while the rules already have a recommendation
  // (or the visitor said "not sure", or this is the third turn) does not get to keep interviewing.
  if (!slug && rulesFirst.recommendation) return rulesResult(i);

  // 5. Cross-checks against the catalogue and the visitor's own words.
  const slots = rulesFirst.slots;
  const ranked = rulesFirst.ranked;
  const bySlug = new Map(ranked.map((r) => [r.slug, r.score]));
  if (slug) {
    // A machine of another family than the one the visitor described (a sealer or a 3D printer for "label my
    // products") never stands, however vague the rest of the request is. The -10 of scoreMachine is a veto, not
    // a rank: the check below only fires when some labeller fits well (best >= 3), which a vague request never has.
    // The rules' own answer (a question about the product, or the right family) wins.
    const pickedFamily = machineAttrs(i.machines.find((m) => m.slug === slug)!).family;
    if (slots.family && pickedFamily !== slots.family) return rulesResult(i);
    // "Fit" is the score without the points every labeller gets for being a labeller: a machine
    // that matches none of the container, label position, automation or extras asked for has
    // fit 0 (a machine of the wrong family is far below). When the rules found something that
    // does match, the model's pick does not stand.
    const fitOf = (m: MachineFacts): number => {
      const a = machineAttrs(m);
      return scoreMachine(slots, a) - (slots.family && a.family === slots.family ? 4 : 0);
    };
    const own = fitOf(i.machines.find((m) => m.slug === slug)!);
    const best = Math.max(0, ...i.machines.map(fitOf));
    if (own <= 0 && best >= 3) return rulesResult(i);
  }
  const mentioned = mentionedMachines(reply, i.machines);
  const unknownNames = unknownProductNames(reply, i.machines);
  const machine = slug ? i.machines.find((m) => m.slug === slug)! : null;
  if (unknownNames.length > 0) {
    if (!machine) return rulesResult(i);
    reply = T[i.lang].replacedReply(machine.name);
  } else if (!machine && mentioned.size > 0) {
    // It names a machine but gives no card: the rules decide.
    return rulesResult(i);
  } else if (machine && [...mentioned].some((s) => s !== machine.slug)) {
    reply = T[i.lang].replacedReply(machine.name);
  }

  // 6. At most one question per turn.
  if (countQuestions(reply) > 2) reply = firstQuestionOnly(reply);

  if (!machine) return { reply, recommendation: null, source: 'model', noMatch: false };

  // Reasons: the model's own, each checked; else ours from the visitor's words.
  const attrs = machineAttrs(machine);
  const reasons = toReasons(rawRec?.reasons).flatMap((r) => {
    const v = i.check(r);
    return v.redactions.length === 0 && !v.wrongLanguage && !v.unknown && !v.handoffOnly && v.text.trim() ? [v.text.trim()] : [];
  });
  const finalReasons = reasons.length ? reasons : reasonsFor(machine, attrs, slots, i.lang, i.check);

  // Confidence: what the model says, never above what the rules support.
  const rulesLevel: 'high' | 'medium' | 'low' =
    rulesFirst.recommendation?.recommendedSlug === slug ? rulesFirst.recommendation.confidence : (bySlug.get(slug!) ?? 0) >= 3 ? 'medium' : 'low';
  const given = rawRec && (rawRec.confidence === 'high' || rawRec.confidence === 'medium' || rawRec.confidence === 'low') ? rawRec.confidence : rulesLevel;
  const confidence = CONF_ORDER[given] <= CONF_ORDER[rulesLevel] ? given : rulesLevel;

  return {
    reply,
    recommendation: { recommendedSlug: machine.slug, confidence, reasons: finalReasons },
    source: 'model',
    noMatch: false,
  };
}
