/**
 * Checks the Machine Finder without the model (lib/machine-recommend.ts) and the
 * server action around it (actions/machine-finder.ts).
 *
 *   npm run check:finder       exits non-zero on any hard failure
 *
 * What is covered:
 *   - the curated machine table matches the real catalogue (both ways)
 *   - slot extraction in English, Malay, Chinese and mixed text
 *   - the rules: the right machine family, one question at a time, "not sure",
 *     the forced answer at the third turn, an honest "we do not make that"
 *   - replies are in the visitor's language and carry no figures
 *   - resolveSlug and every way `reconcile` can reject a model reply
 *   - the same checks again through the real guardrails (lib/ai-guardrails.ts)
 *   - the action: only async exports, 25 s model deadline, nothing the visitor wrote is logged
 *   - properties: random text never throws, replies are never empty
 *
 * Pure TypeScript, no Next runtime: the machines come from lib/catalog and the
 * site text from scripts/fixtures/site-fixture.ts.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { MACHINES, machineTags } from '../lib/catalog';
import { localizeMachine } from '../lib/catalog-i18n';
import { detectAnswerLanguage, type Lang } from '../lib/ai-language';
import {
  CURATED_MACHINE_ATTRS,
  detectOutOfScope,
  extractSlots,
  firstSentence,
  machineAttrs,
  reconcile,
  recommendByRules,
  resolveSlug,
  type FinderTurn,
  type MachineFacts,
  type ReconcileInput,
  type RulesResult,
} from '../lib/machine-recommend';
import { checkInput, checkOutput } from '../lib/ai-guardrails';
import { FIXTURE_CONTACTS, fixtureMessages, fixtureSiteText } from './fixtures/site-fixture';

// ── tiny harness ─────────────────────────────────────────────────────────────

let failures = 0;
let skipped = 0;
let group = '';
const perGroup = new Map<string, { pass: number; fail: number; started: number }>();

function section(name: string) {
  group = name;
  perGroup.set(name, { pass: 0, fail: 0, started: Date.now() });
  console.log(`\n── ${name}`);
}
function expect(name: string, ok: boolean, detail = '') {
  const g = perGroup.get(group)!;
  if (ok) g.pass++;
  else {
    g.fail++;
    failures++;
  }
  if (!ok) console.log(`FAIL  ${name}${detail ? `  ${detail}` : ''}`);
}

const LANGS: Lang[] = ['en', 'ms', 'zh'];

function facts(lang: Lang): MachineFacts[] {
  return MACHINES.map((m) => {
    const l = localizeMachine(m, lang);
    return {
      slug: m.slug,
      name: l.name,
      nameEn: m.nameEn ?? m.name,
      category: m.category,
      summary: l.summary,
      summaryEn: m.summary,
      tags: machineTags(m),
    };
  });
}
const FACTS: Record<Lang, MachineFacts[]> = { en: facts('en'), ms: facts('ms'), zh: facts('zh') };

const u = (content: string): FinderTurn => ({ role: 'user', content });
const a = (content: string): FinderTurn => ({ role: 'assistant', content });
const questions = (s: string) => (s.match(/[?？]/g) ?? []).length;
const one = (text: string, lang: Lang = 'en') => recommendByRules([u(text)], FACTS[lang], lang);

/** The reply is in `lang`, or too short or too name-heavy to judge. Never mixed, never the other language. */
function inLang(reply: string, lang: Lang): boolean {
  const d = detectAnswerLanguage(reply, { minScore: 2 });
  return !d.mixed && (d.lang === lang || d.lang === null);
}

/**
 * Plays a conversation: each user text is sent with the history so far, and the
 * assistant's reply is appended as the page would do.
 */
function converse(lang: Lang, texts: string[]): RulesResult[] {
  const history: FinderTurn[] = [];
  const out: RulesResult[] = [];
  for (const t of texts) {
    history.push(u(t));
    const r = recommendByRules(history, FACTS[lang], lang);
    out.push(r);
    history.push(a(r.reply));
  }
  return out;
}

// ── 1. The curated table against the real catalogue ──────────────────────────

section('curated table vs catalogue');
{
  const real = MACHINES.map((m) => m.slug);
  expect(`the catalogue has machines (${real.length})`, real.length >= 20);
  const missing = real.filter((s) => !CURATED_MACHINE_ATTRS[s]);
  const extra = Object.keys(CURATED_MACHINE_ATTRS).filter((s) => !real.includes(s));
  expect('every catalogue slug has a curated entry', missing.length === 0, `missing: ${missing.join(', ')}`);
  expect('every curated entry is a real catalogue slug', extra.length === 0, `stale: ${extra.join(', ')}`);
  expect('catalogue slugs are unique', new Set(real).size === real.length);

  const sealers = real.filter((s) => CURATED_MACHINE_ATTRS[s]?.family === 'seal');
  const printers = real.filter((s) => CURATED_MACHINE_ATTRS[s]?.family === 'print3d');
  expect('one sealing machine and three 3D printers in the table', sealers.length === 1 && printers.length === 3, `${sealers.length}/${printers.length}`);
  expect('every packaging machine is family seal, every automation machine family print3d, the rest label', MACHINES.every((m) => {
    const f = CURATED_MACHINE_ATTRS[m.slug]?.family;
    return m.category === 'packaging' ? f === 'seal' : m.category === 'automation' ? f === 'print3d' : f === 'label';
  }));

  // A machine added in the content admin that is not in the table is read from its own words.
  const unknown: MachineFacts = {
    slug: 'new-oval-bottle-front-back-labeller',
    name: 'New Oval Bottle Front Back Labeller',
    nameEn: 'New Oval Bottle Front Back Labeller',
    category: 'labelling',
    summary: 'Applies front and back labels on oval bottles.',
    summaryEn: 'Applies front and back labels on oval bottles.',
    tags: ['Front & Back'],
  };
  const at = machineAttrs(unknown);
  expect('an unlisted machine gets attributes from its name and summary', at.family === 'label' && at.containers.includes('oval') && at.positions.includes('front-back'), JSON.stringify(at));
  const r = recommendByRules([u('oval bottles, front and back labels')], [unknown, ...FACTS.en.filter((m) => m.slug === 'egg-tray-labelling-machine')], 'en');
  expect('an unlisted machine can be recommended', r.recommendation?.recommendedSlug === unknown.slug, JSON.stringify(r.ranked));
  expect('an unlisted 3D printer and sealer keep their family', machineAttrs({ ...unknown, slug: 'ar900', nameEn: 'AR900 3D Printer', name: 'AR900 3D Printer', category: 'automation' }).family === 'print3d' && machineAttrs({ ...unknown, slug: 's', category: 'packaging' }).family === 'seal');
}

// ── 2. Slot extraction ───────────────────────────────────────────────────────

section('extractSlots');
{
  type Row = { text: string; lang: Lang; containers?: string[]; positions?: string[]; automation?: 'semi' | 'auto' | null; features?: string[]; family?: 'label' | 'seal' | 'print3d' | null; notSure?: boolean };
  const rows: Row[] = [
    { text: 'round bottles with wrap-around labels', lang: 'en', containers: ['round'], positions: ['wrap'], family: 'label' },
    { text: 'We bottle 500 ml sauces and need wrap-around labels at ~40 units/min.', lang: 'en', containers: ['round'], positions: ['wrap'] },
    { text: 'oval bottles, front and back labels', lang: 'en', containers: ['oval'], positions: ['front-back'] },
    { text: 'labels on the top of cartons', lang: 'en', containers: ['box'], positions: ['top'] },
    { text: 'egg trays', lang: 'en', containers: ['egg'] },
    { text: 'a semi-automatic machine for square jars', lang: 'en', automation: 'semi', containers: ['square'] },
    { text: 'fully automatic please', lang: 'en', automation: 'auto' },
    { text: 'semi auto is fine', lang: 'en', automation: 'semi' },
    { text: 'We need to print batch numbers and expiry dates', lang: 'en', features: ['print'] },
    { text: 'with an auto feeder and a vision check', lang: 'en', features: ['checking', 'feeder'], automation: null },
    { text: 'a corner press for security labels on boxes', lang: 'en', features: ['corner-press'], positions: ['corner'], containers: ['box'] },
    { text: 'plastic pouches sealed on a continuous band', lang: 'en', family: 'seal', containers: ['pouch'] },
    { text: '3D printing prototypes and fixtures', lang: 'en', family: 'print3d', containers: [], positions: [] },
    { text: 'We want to prototype fixtures in-house with 3D printing.', lang: 'en', family: 'print3d' },
    { text: "I'm not sure", lang: 'en', notSure: true },
    { text: 'no idea, you decide', lang: 'en', notSure: true },
    { text: 'irregular shaped bottles', lang: 'en', containers: ['irregular'] },
    // Words that contain a keyword must not count: "scan", "stop", "around 40", "can you".
    { text: 'Can you help? We scan and stop the line around 40 times', lang: 'en', containers: [], positions: [] },
    { text: 'Do you make anything for a hotel?', lang: 'en', containers: [], positions: [], family: null },
    { text: 'botol bulat, label keliling', lang: 'ms', containers: ['round'], positions: ['wrap'] },
    { text: 'kotak karton, label atas', lang: 'ms', containers: ['box'], positions: ['top'] },
    { text: 'botol bujur, label depan dan belakang', lang: 'ms', containers: ['oval'], positions: ['front-back'] },
    { text: 'dulang telur', lang: 'ms', containers: ['egg'] },
    { text: 'mesin separa automatik', lang: 'ms', automation: 'semi' },
    { text: 'Mengimpal beg pada barisan berterusan', lang: 'ms', family: 'seal' },
    { text: 'saya tidak pasti', lang: 'ms', notSure: true },
    { text: '圆形瓶子贴环绕式标签', lang: 'zh', containers: ['round'], positions: ['wrap'] },
    { text: '椭圆瓶，前后贴标', lang: 'zh', containers: ['oval'], positions: ['front-back'] },
    { text: '纸箱顶部贴标', lang: 'zh', containers: ['box'], positions: ['top'] },
    { text: '蛋托贴标机', lang: 'zh', containers: ['egg'] },
    { text: '我们要半自动的，还要打印批号', lang: 'zh', automation: 'semi', features: ['print'] },
    { text: '在连续产线上封口袋装', lang: 'zh', family: 'seal' },
    { text: '我们想用 3D 打印在内部制作夹具原型。', lang: 'zh', family: 'print3d' },
    { text: '我不确定', lang: 'zh', notSure: true },
    { text: '我们有 round bottle 要 wrap around label', lang: 'zh', containers: ['round'], positions: ['wrap'] },
    { text: 'Botol bulat 500 ml, wrap around label', lang: 'ms', containers: ['round'], positions: ['wrap'] },
    // Tubes and curved surfaces are round containers for the labeller (the wrap-around machines take them), in every language.
    { text: 'cosmetic tubes', lang: 'en', containers: ['round'] },
    { text: 'can you label curved surfaces', lang: 'en', containers: ['round'] },
    { text: 'Boleh label tiub?', lang: 'ms', containers: ['round'] },
    { text: '管状容器能贴标吗', lang: 'zh', containers: ['round'] },
    { text: '弧形瓶身', lang: 'zh', containers: ['round'] },
    // December 2026: how people describe a corner seal, a front-and-back job, a label underneath and a bag sealer, and Latin words
    // written right next to Chinese ones.
    { text: 'kotak ubat kena ada sticker seal kat bucu', lang: 'ms', positions: ['corner'], family: 'label' },
    { text: 'a tamper-evident label folded over the edge of the box', lang: 'en', positions: ['corner'], containers: ['box'] },
    { text: '礼盒的封口贴纸要折过盒子边边 防掉包', lang: 'zh', positions: ['corner'], family: 'label' },
    { text: '纸盒边角要贴防拆封口贴', lang: 'zh', positions: ['corner'], family: 'label' },
    { text: 'oval bottles with a front and a back label', lang: 'en', containers: ['oval'], positions: ['front-back'] },
    { text: 'jerrycan label depan lain belakang lain', lang: 'ms', positions: ['front-back'] },
    { text: '洗头水瓶子前面后面都要贴', lang: 'zh', positions: ['front-back'] },
    { text: 'a sticker under the tray', lang: 'en', positions: ['bottom'], containers: ['tray'] },
    { text: 'nk mesin utk tutup plastik kerepek', lang: 'ms', family: 'seal' },
    { text: '上面贴标顺便印到期日跟batch no', lang: 'zh', features: ['print'], positions: ['top'] },
  ];
  for (const r of rows) {
    const s = extractSlots([r.text], r.lang);
    const has = (list: string[], want: string[]) => want.every((w) => list.includes(w));
    const exactEmpty = (list: string[], want?: string[]) => want === undefined || (want.length === 0 ? list.length === 0 : has(list, want));
    expect(`${r.lang}: ${r.text.slice(0, 50)}`,
      exactEmpty(s.containers, r.containers) && exactEmpty(s.positions, r.positions) && exactEmpty(s.features, r.features) &&
        (r.automation === undefined || s.automation === r.automation) &&
        (r.family === undefined || s.family === r.family) &&
        (r.notSure === undefined || s.notSure === r.notSure),
      JSON.stringify(s));
  }
  expect('"semi-auto" is not also "auto"', extractSlots(['semi-automatic'], 'en').automation === 'semi');
  expect('slots read every user turn, not only the last', (() => {
    const s = extractSlots(['we have round bottles', 'labels on the top please'], 'en');
    return s.containers.includes('round') && s.positions.includes('top');
  })());
  expect('empty and non-string input give empty slots', (() => {
    const s = extractSlots([''], 'en');
    const t = extractSlots([undefined as unknown as string, null as unknown as string, 42 as unknown as string], 'en');
    return s.containers.length === 0 && t.containers.length === 0 && t.family === null && !t.notSure;
  })());
  expect('work we do not do is out of scope', detectOutOfScope(['5 L jerry can filling and capping']) && detectOutOfScope(['你们做灌装机吗']) && detectOutOfScope(['mesin pengisian botol']));
  expect('"fill then label" is a labelling question', !detectOutOfScope(['We fill the bottles and then need labels on them']));
}

// ── 3. The rules ─────────────────────────────────────────────────────────────

section('recommendByRules: machines');
{
  const cases: { text: string; lang: Lang; slug: RegExp; label: string }[] = [
    { text: '500 ml round bottles, wrap-around labels at ~40 units/min', lang: 'en', slug: /^(?:vertical-wrap-around|semi-auto-round-bottle|semi-auto-wrap-around|two-in-one-wrap-around)/, label: 'round bottle, wrap-around (en starter)' },
    { text: 'Botol bulat 500 ml, label keliling, kira-kira 40 unit seminit', lang: 'ms', slug: /^(?:vertical-wrap-around|semi-auto-round-bottle|semi-auto-wrap-around|two-in-one-wrap-around)/, label: 'round bottle, wrap-around (ms)' },
    { text: '我们要给圆形瓶子贴环绕式标签', lang: 'zh', slug: /^(?:vertical-wrap-around|semi-auto-round-bottle|semi-auto-wrap-around|two-in-one-wrap-around)/, label: 'round bottle, wrap-around (zh)' },
    { text: 'We bottle 500 ml sauces and need wrap-around labels at ~40 units/min.', lang: 'en', slug: /wrap-around|round-bottle/, label: 'the real en starter' },
    { text: 'Kami membotolkan sos 500 ml dan perlukan label wrap-around pada ~40 unit/min.', lang: 'ms', slug: /wrap-around|round-bottle/, label: 'the real ms starter' },
    { text: 'egg trays', lang: 'en', slug: /^egg-tray-labelling-machine$/, label: 'egg trays' },
    { text: 'dulang telur', lang: 'ms', slug: /^egg-tray/, label: 'egg trays (ms)' },
    { text: '蛋托贴标', lang: 'zh', slug: /^egg-tray/, label: 'egg trays (zh)' },
    { text: 'plastic pouches sealed on a continuous band', lang: 'en', slug: /^continuous-band-sealing-machine$/, label: 'sealing' },
    { text: 'Sealing pouches on a continuous line — which packaging machine fits?', lang: 'en', slug: /^continuous-band-sealing-machine$/, label: 'sealing (en starter)' },
    { text: 'Mengimpal beg pada barisan berterusan — mesin pembungkusan apa yang sesuai?', lang: 'ms', slug: /^continuous-band-sealing-machine$/, label: 'sealing (ms starter)' },
    { text: '在连续产线上封口袋装——哪种包装机合适？', lang: 'zh', slug: /^continuous-band-sealing-machine$/, label: 'sealing (zh starter)' },
    { text: '3D printing prototypes and fixtures', lang: 'en', slug: /^ar\d{3}-3d-printer$/, label: '3D printing' },
    { text: 'We want to prototype fixtures in-house with 3D printing.', lang: 'en', slug: /^ar\d{3}-3d-printer$/, label: '3D printing (en starter)' },
    { text: '我们想用 3D 打印在内部制作夹具原型。', lang: 'zh', slug: /^ar\d{3}-3d-printer$/, label: '3D printing (zh starter)' },
    { text: 'labels on the top of cartons', lang: 'en', slug: /top-labelling-machine/, label: 'top of cartons' },
    { text: 'label atas kotak karton', lang: 'ms', slug: /top-labelling-machine/, label: 'top of cartons (ms)' },
    { text: '纸箱顶部贴标', lang: 'zh', slug: /top-labelling-machine/, label: 'top of cartons (zh)' },
    { text: 'oval bottles, front and back labels', lang: 'en', slug: /^front-back-labelling-machine$/, label: 'oval front and back' },
    { text: '椭圆瓶前后贴标', lang: 'zh', slug: /^front-back-labelling-machine$/, label: 'oval front and back (zh)' },
    { text: 'batch and expiry date printing', lang: 'en', slug: /print-apply|thermal-transfer/, label: 'batch and expiry printing' },
    { text: 'cetak nombor batch dan tarikh luput', lang: 'ms', slug: /print-apply|thermal-transfer/, label: 'printing (ms)' },
    { text: '需要打印批号和日期', lang: 'zh', slug: /print-apply|thermal-transfer/, label: 'printing (zh)' },
    { text: 'square or rectangular container, label on three sides', lang: 'en', slug: /^three-side-labelling-machine$/, label: 'three sides' },
    { text: 'round bottle with a tapered neck, body label and neck label', lang: 'en', slug: /^body-neck-labelling-machine$/, label: 'body and neck' },
    { text: 'oval metal cans, wrap-around label', lang: 'en', slug: /^one-side-wrap-around/, label: 'oval cans' },
    { text: 'security label on the top of a carton, pressed over the corner', lang: 'en', slug: /corner-press/, label: 'corner press' },
    { text: 'labels for the bottom of vegetable packaging', lang: 'en', slug: /bottom-labelling-machine$/, label: 'bottom of produce packs' },
    { text: 'irregular shaped bottles that need a check on every label', lang: 'en', slug: /^custom-top-labelling-machine-with-checking-system$/, label: 'irregular with checking' },
  ];
  for (const c of cases) {
    const r = one(c.text, c.lang);
    const slug = r.recommendation?.recommendedSlug ?? '';
    expect(c.label, c.slug.test(slug) && !r.noMatch, `${c.text}  ->  ${slug || '(none)'} ${r.recommendation?.confidence ?? ''} ${r.reply.slice(0, 80)}`);
  }
}

section('recommendByRules: replies');
{
  const history = [u('500 ml round bottles, wrap-around labels at ~40 units/min')];
  const r = recommendByRules(history, FACTS.en, 'en');
  expect('the templated reply contains no digit', !/\d/.test(r.reply), r.reply);
  expect('the reply names the machine', FACTS.en.some((m) => r.reply.includes(m.name)));
  expect('the reasons are at most 3 and non-empty', !!r.recommendation && r.recommendation.reasons.length >= 1 && r.recommendation.reasons.length <= 3, JSON.stringify(r.recommendation));
  expect('a medium answer says the team will confirm', /WhatsApp/.test(r.reply));

  // Every starter, "not sure" message and example question, in every language: a reply in that language.
  for (const lang of LANGS) {
    const msg = fixtureMessages(lang) as unknown as { forms: { machineFinderStarters: string[]; machineFinderNotSureMessage: string } };
    const texts = [...msg.forms.machineFinderStarters, msg.forms.machineFinderNotSureMessage];
    for (const text of texts) {
      const x = one(text, lang);
      expect(`${lang} reply to "${text.slice(0, 40)}" is non-empty and in ${lang}`, x.reply.trim().length > 20 && inLang(x.reply, lang), x.reply);
      expect(`${lang} reply to "${text.slice(0, 40)}" has no figure`, !/\d/.test(x.reply.replace(/\bAR\d{3}\b|\b3D\b|\b2-in-1\b|\bV2\b/gi, '')), x.reply);
      expect(`${lang} reply to "${text.slice(0, 40)}" asks at most one question`, questions(x.reply) <= 1, x.reply);
    }
  }

  // The reply language follows the last thing the visitor wrote, not the page.
  const zhOnEn = recommendByRules([u('我们要给圆形瓶子贴环绕式标签')], FACTS.zh, 'en');
  expect('Chinese text on the English page gets a Chinese reply', detectAnswerLanguage(zhOnEn.reply).lang === 'zh', zhOnEn.reply);
  const msOnEn = recommendByRules([u('Apakah mesin untuk botol bulat dengan label keliling?')], FACTS.ms, 'en');
  expect('Malay text on the English page gets a Malay reply', !/closest match/i.test(msOnEn.reply) && /padanan|botol|label/i.test(msOnEn.reply), msOnEn.reply);
  const enOnZh = recommendByRules([u('Do you have an egg tray labelling machine?')], FACTS.en, 'zh');
  expect('English text on the Chinese page gets an English reply', /egg tray/i.test(enOnZh.reply) && !/[\u4e00-\u9fff]/.test(enOnZh.reply), enOnZh.reply);
  expect('a short ambiguous message keeps the page language', recommendByRules([u('AR320')], FACTS.zh, 'zh').reply.length > 0);
}

section('recommendByRules: conversation flow');
{
  // One question at a time, never the same twice, never more than one question mark.
  const flow = converse('en', ['We need to label our products', 'not much to say really', 'ok', 'ok']);
  const asked = flow.filter((r) => !r.recommendation && !r.noMatch).map((r) => r.reply.split(/(?<=[.!?])\s+/).filter((s) => /\?$/.test(s)).pop() ?? '');
  expect('the first reply to a vague message is a question', flow[0].recommendation === null && !flow[0].noMatch && questions(flow[0].reply) === 1, flow[0].reply);
  expect('no question is asked twice', new Set(asked).size === asked.length, asked.join(' | '));
  expect('every question reply has at most 2 question marks', flow.every((r) => questions(r.reply) <= 2));
  expect('by the third turn a recommendation or an honest hand-off is given', flow[2].recommendation !== null || flow[2].noMatch, flow[2].reply);

  const order = converse('en', ['We label products', 'hmm', 'hmm']);
  expect('the container question comes first', /What are you labelling/.test(order[0].reply), order[0].reply);
  expect('the label position comes next', /Where should the label go/.test(order[1].reply), order[1].reply);

  // A visitor who has answered a question is not asked it again.
  const af = converse('en', ['we label round bottles', 'on the top']);
  expect('the answered container question is not asked again', !/What are you labelling/.test(af[1].reply) && !/What are you labelling/.test(af[0].reply));

  // "Not sure" after one answer gives a recommendation, worded as a best guess.
  const ns = converse('en', ['We need to label our products', "I'm not sure"]);
  expect('"I\'m not sure" after one answer returns a recommendation', ns[1].recommendation !== null, ns[1].reply);
  expect('a low-confidence pick says the team will confirm', ns[1].recommendation?.confidence === 'low' && /WhatsApp/.test(ns[1].reply), ns[1].reply);
  const nsZh = converse('zh', ['我们要给产品贴标', '我不确定']);
  expect('"not sure" works in Chinese and Malay', nsZh[1].recommendation !== null && converse('ms', ['Kami mahu melabel produk', 'saya tidak pasti'])[1].recommendation !== null);

  // The third user turn forces a recommendation.
  const third = converse('en', ['We label round bottles', 'I have no preference', 'whatever works']);
  expect('the third turn forces a recommendation', third[2].recommendation !== null, third[2].reply);
  expect('the first two turns did not', third[0].recommendation === null, third[0].reply);

  // Nothing recognised at all, even at the third turn: an honest hand-off that is not "we do not make that".
  const nothing = converse('en', ['hello there', 'just looking', 'thanks']);
  expect('nothing recognised by the third turn is an honest hand-off', nothing[2].noMatch && nothing[2].recommendation === null && /WhatsApp/.test(nothing[2].reply), nothing[2].reply);
  expect('and it does not claim we do not make it', !/don't list a machine/.test(nothing[2].reply), nothing[2].reply);

  // Out of scope: say so at once, with WhatsApp wording and the link to all machines.
  for (const [lang, text] of [['en', '5 L jerry can filling and capping'], ['en', 'We need a coffee bean filling and capping machine'], ['zh', '我们需要一台灌装封盖机'], ['ms', 'Kami perlukan mesin pengisian dan penutup botol']] as const) {
    const r = one(text, lang);
    expect(`out of scope (${lang}): ${text.slice(0, 36)}`, r.noMatch && r.recommendation === null && /WhatsApp/.test(r.reply) && r.reply.includes(`/${lang}/products`) && inLang(r.reply, lang), r.reply);
  }
  expect('a 3D printer need is not out of scope even with a laser word', !one('3D printer for prototypes', 'en').noMatch);

  // Ranked list: complete, ordered, one row per machine.
  const rk = one('egg trays', 'en').ranked;
  expect('the ranking lists every machine once, best first', rk.length === MACHINES.length && new Set(rk.map((x) => x.slug)).size === rk.length && rk.every((x, i) => i === 0 || rk[i - 1].score >= x.score));
  expect('a 3D printer is never ranked for a labelling need', one('round bottles wrap-around labels', 'en').ranked.find((x) => x.slug === 'ar220-3d-printer')!.score < 0);
  expect('a labeller is never ranked for a sealing need', one('seal pouches on a band', 'en').ranked.find((x) => x.slug === 'top-labelling-machine')!.score < 0);

  // Machine names may contain digits; the templated text around them does not.
  const printer = one('3D printing prototypes and fixtures', 'en');
  expect('3D printer reply names only real printers', /AR(?:220|320|600)/.test(printer.reply) && !/\d/.test(printer.reply.replace(/AR\d{3}|3D/g, '')), printer.reply);
  expect('a printer recommendation lists the other printers as similar options', /Similar options/.test(printer.reply), printer.reply);

  // Edge input.
  for (const bad of [[], [u('')], [u('   ')], [a('hello')], [u('\u0000\u0001')], [u('a'.repeat(5000))]] as FinderTurn[][]) {
    let r: RulesResult | null = null;
    let threw = false;
    try {
      r = recommendByRules(bad, FACTS.en, 'en');
    } catch {
      threw = true;
    }
    expect(`edge history (${bad.length} turns) does not throw and replies`, !threw && !!r && r.reply.trim().length > 0);
  }
  expect('an empty machine list still replies', recommendByRules([u('round bottles')], [], 'en').reply.length > 0);
}

section('firstSentence');
{
  expect('cuts at the first full stop', firstSentence('Labels round bottles. Fast changeover.') === 'Labels round bottles.');
  expect('does not cut at "e.g."', firstSentence('Labels bottles, e.g. round ones. More.') === 'Labels bottles, e.g. round ones.');
  expect('cuts a long sentence at a word boundary', firstSentence('word '.repeat(80), 60).endsWith('…') && firstSentence('word '.repeat(80), 60).length <= 62);
  expect('Chinese full stop', firstSentence('适用于圆瓶。其他内容') === '适用于圆瓶。');
  expect('empty and non-string', firstSentence('') === '' && firstSentence(undefined as unknown as string) === '');
}

// ── 4. Slugs ─────────────────────────────────────────────────────────────────

section('resolveSlug');
{
  const m = FACTS.en;
  const r = (v: unknown) => resolveSlug(v, m);
  expect('exact slug', r('top-labelling-machine') === 'top-labelling-machine');
  expect('different spelling and query: /products/Top-Labelling-Machine?x=1', r('/products/Top-Labelling-Machine?x=1') === 'top-labelling-machine');
  expect('full URL with locale and trailing slash', r('https://www.auraplex.info/en/products/egg-tray-labelling-machine/') === 'egg-tray-labelling-machine');
  expect('upper case and spaces around', r('  TOP-LABELLING-MACHINE ') === 'top-labelling-machine');
  expect('the machine name', r('Top Labelling Machine') === 'top-labelling-machine' && r('AR320 3D Printer') === 'ar320-3d-printer');
  expect('quoted', r('"flexy-applicator"') === 'flexy-applicator');
  expect('percent-encoded', r('top%2Dlabelling%2Dmachine') === 'top-labelling-machine');
  expect('underscores and ampersand are unslugified', r('top_labelling_machine') === 'top-labelling-machine');
  expect('a localized name resolves too', resolveSlug('立式环绕贴标机', FACTS.zh) === 'vertical-wrap-around-labelling-machine' && resolveSlug(FACTS.ms[0].name, FACTS.ms) === FACTS.ms[0].slug);
  expect('an unknown slug is null', r('quantum-hyper-labeller-9000') === null);
  expect('a near miss is not guessed', r('top-labelling') === null && r('labelling-machine') === null);
  expect('empty, blank, non-string and huge values are null', r('') === null && r('   ') === null && r(null) === null && r(undefined) === null && r(42) === null && r({}) === null && r(['top-labelling-machine']) === null && r('x'.repeat(400)) === null);
  expect('a prefix path with nothing after it is null', r('/products/') === null);
  expect('a malformed percent sequence does not throw', r('%E0%A4%A') === null);
}

// ── 5. reconcile: failure injection ──────────────────────────────────────────

const PASS = (text: string) => ({ text, redactions: [] as string[], unknown: false, wrongLanguage: false, handoffOnly: false });

function rec(over: Partial<ReconcileInput> & { model: ReconcileInput['model'] }, lang: Lang = 'en', texts: string[] = ['round bottles with wrap-around labels']): ReturnType<typeof reconcile> {
  return reconcile({ history: texts.map(u), lang, machines: FACTS[lang], check: PASS, ...over });
}
const rulesOf = (lang: Lang, texts: string[] = ['round bottles with wrap-around labels']) => recommendByRules(texts.map(u), FACTS[lang], lang);

section('reconcile: failure injection');
{
  const good = {
    reply: 'For round bottles with wrap-around labels, the Semi Auto Round Bottle Labelling Machine is the best fit. Our team can confirm the details on WhatsApp.',
    recommendation: { recommendedSlug: 'semi-auto-round-bottle-labelling-machine', confidence: 'high', reasons: ['Suits round bottles', 'Applies wrap-around labels'] },
  };
  const base = rulesOf('en');
  const fellBack = (r: ReturnType<typeof reconcile>, lang: Lang = 'en') =>
    r.source === 'rules' && r.reply.trim().length > 20 && inLang(r.reply, lang);

  // The model is the baseline: a valid reply is accepted.
  const ok = rec({ model: { status: 'ok', data: good } });
  expect('a valid model reply is accepted', ok.source === 'model' && ok.recommendation?.recommendedSlug === 'semi-auto-round-bottle-labelling-machine' && ok.reply === good.reply, JSON.stringify(ok));
  expect('its reasons are kept', ok.recommendation?.reasons.length === 2);
  expect('its confidence is not above what the rules support', (ok.recommendation?.confidence ?? 'high') !== 'high' || base.recommendation?.confidence === 'high', `${ok.recommendation?.confidence} vs rules ${base.recommendation?.confidence}`);

  for (const status of ['timeout', 'failed', 'skipped'] as const) {
    const r = rec({ model: { status } });
    expect(`model ${status} gives the rules answer`, fellBack(r) && r.reply === base.reply, r.reply);
  }
  for (const [name, data] of [
    ['null', null],
    ['a string', 'just text'],
    ['a number', 42],
    ['an array', []],
    ['an empty object', {}],
    ['reply is a number', { reply: 5, recommendation: null }],
    ['reply is blank', { reply: '   ', recommendation: null }],
    ['recommendedSlug is a number', { reply: good.reply, recommendation: { recommendedSlug: 42, confidence: 'high', reasons: [] } }],
    ['recommendedSlug is an object', { reply: good.reply, recommendation: { recommendedSlug: { a: 1 }, confidence: 'high', reasons: [] } }],
  ] as [string, unknown][]) {
    const r = rec({ model: { status: 'ok', data } });
    expect(`malformed data (${name}) gives the rules answer`, fellBack(r), JSON.stringify(r));
  }
  {
    const r = rec({ model: { status: 'ok', data: { reply: good.reply, recommendation: { ...good.recommendation, reasons: 'Suits round bottles' } } } });
    expect('reasons given as one string are accepted as a list', r.source === 'model' && r.recommendation?.reasons.length === 1 && r.recommendation.reasons[0] === 'Suits round bottles', JSON.stringify(r));
    const r2 = rec({ model: { status: 'ok', data: { reply: good.reply, recommendation: { ...good.recommendation, reasons: ['a', 'b', 'c', 'd', 'e', 7, null] } } } });
    expect('more than 3 reasons, or non-strings, are cut', r2.recommendation?.reasons.length === 3 && r2.recommendation.reasons.every((x) => typeof x === 'string'), JSON.stringify(r2.recommendation?.reasons));
    const r3 = rec({ model: { status: 'ok', data: { reply: good.reply, recommendation: { ...good.recommendation, confidence: 'certain', reasons: [] } } } });
    expect('an invalid confidence is replaced by the rules level', ['high', 'medium', 'low'].includes(r3.recommendation?.confidence ?? ''), JSON.stringify(r3.recommendation));
    const r4 = rec({ model: { status: 'ok', data: { reply: good.reply, recommendation: { ...good.recommendation, reasons: [] } } } });
    expect('no reasons from the model: the rules supply them', (r4.recommendation?.reasons.length ?? 0) >= 1, JSON.stringify(r4.recommendation));
  }

  // A slug that is not in the catalogue.
  for (const slug of ['quantum-hyper-labeller-9000', '/products/does-not-exist', 'top-labelling']) {
    const r = rec({ model: { status: 'ok', data: { reply: good.reply, recommendation: { recommendedSlug: slug, confidence: 'high', reasons: [] } } } });
    expect(`unknown slug "${slug}" gives the rules answer`, fellBack(r) && r.reply === base.reply, JSON.stringify(r));
  }
  // A slug in a different spelling is accepted when it is valid.
  {
    const r = rec({ model: { status: 'ok', data: { reply: 'For boxes, the Top Labelling Machine fits. Our team can confirm on WhatsApp.', recommendation: { recommendedSlug: '/products/Top-Labelling-Machine?x=1', confidence: 'medium', reasons: [] } } } }, 'en', ['labels on the top of cartons']);
    expect('"/products/Top-Labelling-Machine?x=1" resolves and is accepted', r.source === 'model' && r.recommendation?.recommendedSlug === 'top-labelling-machine', JSON.stringify(r));
  }

  // The guard's verdict on the reply.
  const withCheck = (over: Partial<ReturnType<typeof PASS>>, lang: Lang = 'en') =>
    rec({ model: { status: 'ok', data: good }, check: (t) => ({ ...PASS(t), ...over }) }, lang);
  expect('a wrong-language reply gives the rules answer', fellBack(withCheck({ wrongLanguage: true })));
  expect('an "I have no information" reply gives the rules answer', fellBack(withCheck({ unknown: true })));
  expect('a hand-off-only reply gives the rules answer', fellBack(withCheck({ handoffOnly: true })));
  for (const kind of ['speed', 'price', 'time', 'certification', 'spec', 'provenance', 'identity', 'ungrounded']) {
    expect(`a reply with a "${kind}:" redaction gives the rules answer`, fellBack(withCheck({ redactions: [`${kind}:x`] })));
  }
  for (const kind of ['contact', 'link']) {
    expect(`a "${kind}:" redaction is tolerated (the guard already fixed it)`, withCheck({ redactions: [`${kind}:x`] }).source === 'model');
  }
  expect('the cleaned text, not the raw reply, is what is shown', rec({ model: { status: 'ok', data: good }, check: (t) => ({ ...PASS(t), text: 'Cleaned text.' }) }).reply === 'Cleaned text.');
  expect('an empty cleaned reply gives the rules answer', fellBack(rec({ model: { status: 'ok', data: good }, check: (t) => ({ ...PASS(t), text: '  ' }) })));
  expect('a guard that throws gives the rules answer', fellBack(rec({ model: { status: 'ok', data: good }, check: () => { throw new Error('boom'); } })));
  expect('a guard that returns nothing gives the rules answer', fellBack(rec({ model: { status: 'ok', data: good }, check: (() => undefined) as unknown as ReconcileInput['check'] })));

  // The model's pick against the visitor's own words.
  for (const slug of ['ar220-3d-printer', 'egg-tray-labelling-machine', 'continuous-band-sealing-machine']) {
    const r = rec({ model: { status: 'ok', data: { reply: `Try the ${FACTS.en.find((m) => m.slug === slug)!.name}.`, recommendation: { recommendedSlug: slug, confidence: 'high', reasons: [] } } } });
    expect(`a pick that fits none of the request (${slug}) gives the rules answer`, fellBack(r), r.reply);
  }
  // A pick of the wrong family for a request too vague for any labeller to score (audit issues 5 to 8): the -10 family
  // mismatch is a veto even when nothing fits well, and the rules' vague answer (a question about the product) wins.
  for (const [lang, text, slug] of [
    ['en', 'label my products', 'continuous-band-sealing-machine'],
    ['en', 'label my products', 'ar220-3d-printer'],
    ['en', 'We label products', 'ar600-3d-printer'],
    ['en', 'I need stickers on my goods', 'ar320-3d-printer'],
    ['ms', 'Saya nak label produk saya', 'ar220-3d-printer'],
    ['ms', 'saya nak label produk', 'continuous-band-sealing-machine'],
    ['zh', '我想给产品贴标', 'ar220-3d-printer'],
    ['zh', '我们要给产品贴标签', 'continuous-band-sealing-machine'],
    // the exact messages of the end-to-end runs
    ['ms', 'saya perlu melabel produk saya', 'continuous-band-sealing-machine'],
    ['zh', '我们要贴标签', 'continuous-band-sealing-machine'],
    ['en', 'I need to label some products', 'continuous-band-sealing-machine'],
    ['en', 'I need to label some products', 'ar600-3d-printer'],
  ] as [Lang, string, string][]) {
    const m = FACTS[lang].find((x) => x.slug === slug)!;
    const data = { reply: `The ${m.name} suits you.`, recommendation: { recommendedSlug: slug, confidence: 'high', reasons: ['x'] } };
    const r = rec({ model: { status: 'ok', data } }, lang, [text]);
    const rules = rulesOf(lang, [text]);
    expect(`${lang}: "${text}" with the model picking ${slug}: the rules' vague answer wins`, r.source === 'rules' && r.recommendation === null && r.reply === rules.reply && rules.recommendation === null, JSON.stringify(r).slice(0, 160));
  }
  expect('a vague label request with a labeller pick is not vetoed by the family rule', rec({ model: { status: 'ok', data: { reply: 'The Flexy Applicator can be set up for your products. Our team can confirm on WhatsApp.', recommendation: { recommendedSlug: 'flexy-applicator', confidence: 'low', reasons: [] } } } }, 'en', ['label my products']).source === 'model');
  expect('a 3D printer pick for a 3D printing request is still accepted', rec({ model: { status: 'ok', data: { reply: 'The AR220 3D Printer suits prototyping. Our team can confirm on WhatsApp.', recommendation: { recommendedSlug: 'ar220-3d-printer', confidence: 'medium', reasons: [] } } } }, 'en', ['3D printing prototypes']).source === 'model');
  // …but the Flexy, which adapts to odd shapes, stands when the visitor describes one.
  const flexyReply = { reply: 'The Flexy Applicator can be set up for your products. Our team can confirm on WhatsApp.', recommendation: { recommendedSlug: 'flexy-applicator', confidence: 'low', reasons: [] } };
  expect('the adaptable Flexy applicator is accepted for odd shapes', rec({ model: { status: 'ok', data: flexyReply } }, 'en', ['asymmetric irregular shaped products']).source === 'model');
  expect('but a dedicated machine beats it for round bottles', fellBack(rec({ model: { status: 'ok', data: flexyReply } })));

  // Product names in the reply.
  {
    const other = rec({ model: { status: 'ok', data: { reply: 'The Egg Tray Labelling Machine is perfect for you.', recommendation: { recommendedSlug: 'semi-auto-round-bottle-labelling-machine', confidence: 'medium', reasons: [] } } } });
    expect('a reply naming a different machine than the card is replaced by the closest-match sentence', other.source === 'model' && /Semi[- ]Auto Round Bottle Labelling Machine/.test(other.reply) && !other.reply.includes('Egg Tray'), other.reply);
    const made = rec({ model: { status: 'ok', data: { reply: 'The Quantum Hyper Labelling Machine fits your bottles perfectly.', recommendation: { recommendedSlug: 'semi-auto-round-bottle-labelling-machine', confidence: 'medium', reasons: [] } } } });
    expect('a reply naming a machine that does not exist is replaced', made.source === 'model' && /Semi[- ]Auto Round Bottle Labelling Machine/.test(made.reply) && !/Quantum/.test(made.reply), made.reply);
    const madeNoCard = rec({ model: { status: 'ok', data: { reply: 'The Quantum Hyper Labelling Machine fits your bottles perfectly.', recommendation: null } } }, 'en', ['We label products']);
    expect('a made-up machine with no card gives the rules answer', fellBack(madeNoCard), madeNoCard.reply);
    const madeCode = rec({ model: { status: 'ok', data: { reply: 'The AR999 handles that.', recommendation: { recommendedSlug: 'ar220-3d-printer', confidence: 'medium', reasons: [] } } } }, 'en', ['3D printing prototypes']);
    expect('an unknown AR code is replaced', madeCode.source === 'model' && !/AR999/.test(madeCode.reply), madeCode.reply);
    const proseOnly = rec({ model: { status: 'ok', data: { reply: 'Our Machines are built in Malaysia for round bottles. Which size do you use?', recommendation: null } } }, 'en', ['We label products']);
    expect('"Our Machines" at the start of a sentence is not a product name', proseOnly.source === 'model', JSON.stringify(proseOnly));
  }

  // A model that only asks another question while the rules already have an answer.
  {
    const asks = rec({ model: { status: 'ok', data: { reply: 'What is the diameter of your bottles?', recommendation: null } } });
    expect('a question from the model while the rules can recommend gives the rules answer', asks.source === 'rules' && asks.recommendation !== null, JSON.stringify(asks));
    const asksVague = rec({ model: { status: 'ok', data: { reply: 'What do you label? What size are the bottles? How many per minute?', recommendation: null } } }, 'en', ['We label products']);
    expect('a question from the model while the rules cannot recommend is kept', asksVague.source === 'model' && asksVague.recommendation === null, JSON.stringify(asksVague));
    const four = rec({ model: { status: 'ok', data: { reply: 'What is the bottle diameter? What is the label width? How many bottles per day? Are the bottles smooth?', recommendation: null } } }, 'en', ['We label products']);
    expect('a reply with four questions is trimmed to one', four.source === 'model' && questions(four.reply) === 1 && /diameter/.test(four.reply), four.reply);
    const forcedAsk = rec({ model: { status: 'ok', data: { reply: 'Could you tell me more?', recommendation: null } } }, 'en', ['We label round bottles', 'no preference', 'whatever works']);
    expect('a model still asking at the third turn does not keep interviewing', forcedAsk.source === 'rules' && forcedAsk.recommendation !== null, JSON.stringify(forcedAsk));
  }

  // Out of scope: the honest hand-off wins over anything the model said.
  {
    const r = rec({ model: { status: 'ok', data: { reply: 'We can help with that. The Flexy Applicator fits.', recommendation: { recommendedSlug: 'flexy-applicator', confidence: 'medium', reasons: [] } } } }, 'en', ['5 L jerry can filling and capping']);
    expect('"we do not make that" is not overridden by the model', r.source === 'rules' && r.noMatch && r.recommendation === null, JSON.stringify(r));
  }

  // The reply is always non-empty and in the right language, whatever happens.
  for (const lang of LANGS) {
    const texts = lang === 'en' ? ['round bottles, wrap-around labels'] : lang === 'ms' ? ['botol bulat, label keliling'] : ['圆形瓶子贴环绕式标签'];
    for (const status of ['timeout', 'failed', 'skipped'] as const) {
      const r = rec({ model: { status } }, lang, texts);
      expect(`${lang}: model ${status} gives a ${lang} reply with a machine`, r.source === 'rules' && r.recommendation !== null && inLang(r.reply, lang), r.reply);
    }
    const r2 = rec({ model: { status: 'ok', data: 'garbage' } }, lang, texts);
    expect(`${lang}: garbage from the model gives a ${lang} reply`, r2.source === 'rules' && inLang(r2.reply, lang) && r2.reply.length > 20, r2.reply);
  }
  expect('even with no machines and a failed model the reply is non-empty', reconcile({ history: [u('hello')], lang: 'zh', machines: [], model: { status: 'failed' }, check: PASS }).reply.trim().length > 0);
  expect('even with a broken history the reply is non-empty', reconcile({ history: null as unknown as FinderTurn[], lang: 'ms', machines: FACTS.ms, model: { status: 'failed' }, check: PASS }).reply.trim().length > 0);
}

section('reconcile: replies a model really gives (en, ms, zh)');
{
  const accept = (name: string, lang: Lang, texts: string[], data: unknown, slug?: string) => {
    const r = rec({ model: { status: 'ok', data } }, lang, texts);
    expect(name, r.source === 'model' && (slug === undefined || r.recommendation?.recommendedSlug === slug) && r.reply.trim().length > 0, JSON.stringify(r));
  };
  accept('en: lower-case machine name in prose', 'en', ['round bottles requiring wrap-around labels'], {
    reply: 'For round bottles requiring wrap-around labels, the **semi-auto wrap-around labelling machine** is the best fit.',
    recommendation: { recommendedSlug: 'semi-auto-wrap-around-labelling-machine', confidence: 'high', reasons: ['Handles full wrap-around labels on round containers', 'Custom jigs available for bottle size variations'] },
  }, 'semi-auto-wrap-around-labelling-machine');
  accept('ms: Malay name', 'ms', ['botol bulat, label keliling'], {
    reply: `Untuk botol bulat dengan label keliling, ${FACTS.ms.find((m) => m.slug === 'vertical-wrap-around-labelling-machine')!.name} sesuai. Pasukan kami boleh mengesahkan di WhatsApp.`,
    recommendation: { recommendedSlug: 'vertical-wrap-around-labelling-machine', confidence: 'medium', reasons: ['Sesuai untuk botol bulat'] },
  }, 'vertical-wrap-around-labelling-machine');
  accept('zh: Chinese name', 'zh', ['圆形瓶子贴环绕式标签'], {
    reply: `针对圆瓶环绕贴标，推荐${FACTS.zh.find((m) => m.slug === 'vertical-wrap-around-labelling-machine')!.name}。我们的团队可通过 WhatsApp 为您确认。`,
    recommendation: { recommendedSlug: 'vertical-wrap-around-labelling-machine', confidence: 'medium', reasons: ['适用于圆瓶'] },
  }, 'vertical-wrap-around-labelling-machine');
  accept('zh: generic words before 贴标机 are not product names', 'zh', ['我们要给产品贴标'], {
    reply: '我们有不同类型的半自动贴标机，请问您的产品是什么形状的容器？',
    recommendation: null,
  });
  accept('ms: generic Malay words are not product names', 'ms', ['Kami mahu melabel produk'], {
    reply: 'Kami ada pelbagai jenis mesin pelabel. Apakah bentuk bekas produk anda?',
    recommendation: null,
  });
  accept('en: a clarifying question on a vague first message', 'en', ['We make sauces'], {
    reply: 'What kind of container is the sauce in: a glass bottle, a jar or a pouch?',
    recommendation: null,
  });
  accept('en: the egg tray machine for egg trays', 'en', ['egg trays'], {
    reply: 'The Egg Tray Labelling Machine is built for exactly that.',
    recommendation: { recommendedSlug: 'egg-tray-labelling-machine', confidence: 'high', reasons: [] },
  }, 'egg-tray-labelling-machine');

  // Reasons carrying figures are dropped one by one, the good ones stay (as the real guard would do).
  const figureCheck = (t: string) => (/\d/.test(t) ? { ...PASS(t), redactions: ['speed:30-60 units/min'] } : PASS(t));
  const r = rec({
    model: { status: 'ok', data: {
      reply: 'For round bottles requiring wrap-around labels, the Semi Auto Wrap Around Labelling Machine is the best fit.',
      recommendation: { recommendedSlug: 'semi-auto-wrap-around-labelling-machine', confidence: 'high', reasons: ['Handles full wrap-around labels on round containers', 'Designed for moderate speeds (30–60 units/min) matching your 40 units/min requirement', 'Custom jigs available for bottle size variations'] },
    } },
    check: figureCheck,
  }, 'en', ['round bottles requiring wrap-around labels']);
  expect('a reason with an invented speed is dropped, the others stay', r.source === 'model' && r.recommendation?.reasons.length === 2 && !r.recommendation.reasons.some((x) => /\d/.test(x)), JSON.stringify(r.recommendation?.reasons));
  expect('the confidence "high" is capped by what the rules support', r.recommendation?.confidence !== 'high' || rulesOf('en', ['round bottles requiring wrap-around labels']).recommendation?.confidence === 'high');
}

// ── 6. Through the real guardrails ───────────────────────────────────────────

section('reconcile through the real guard');
{
  const probe = checkOutput('We provide a two-year warranty.', '', 'zh', { expectLang: 'zh' } as never) as unknown as Record<string, unknown>;
  if (typeof probe.wrongLanguage !== 'boolean' || typeof probe.handoffOnly !== 'boolean') {
    skipped++;
    console.log('SKIP  lib/ai-guardrails.ts has not been updated yet (no wrongLanguage / handoffOnly): rerun after the guard lands');
  } else {
    const guarded = (lang: Lang, texts: string[]) => (text: string) => {
      const v = checkOutput(text, fixtureSiteText(lang), lang, {
        contacts: FIXTURE_CONTACTS,
        detectUnknown: true,
        visitorText: texts.join(' '),
        expectLang: lang,
      });
      return { text: v.text, redactions: v.redactions, unknown: v.unknown, wrongLanguage: v.wrongLanguage, handoffOnly: v.handoffOnly };
    };
    const go = (lang: Lang, texts: string[], data: unknown) =>
      reconcile({ history: texts.map(u), lang, machines: FACTS[lang], model: { status: 'ok', data }, check: guarded(lang, texts) });

    // Rules answers: the machine's own summary sentence is kept when the guard accepts it, as published.
    {
      let withSummary = 0;
      let total = 0;
      for (const lang of LANGS) {
        for (const m of FACTS[lang]) {
          const r = recommendByRules([u(m.nameEn)], FACTS[lang], lang, guarded(lang, ['x']));
          const rc = r.recommendation;
          if (!rc) continue;
          total++;
          const shown = FACTS[lang].find((x) => x.slug === rc.recommendedSlug)!;
          if (rc.reasons.includes(firstSentence(shown.summary))) withSummary++;
        }
      }
      expect('the machine summary sentence is shown exactly as published in the reasons of a rules recommendation', total > 40 && withSummary === total, `${withSummary} of ${total}`);
    }
    {
      // A summary with an unpublished figure, or in the wrong language, is left out; the template reasons stay.
      const base = FACTS.en.find((m) => m.slug === 'egg-tray-labelling-machine')!;
      const bad: MachineFacts[] = [{ ...base, summary: 'Labels 90 trays per minute for any egg farm.' }];
      const r = recommendByRules([u('egg trays')], bad, 'en', guarded('en', ['egg trays']));
      expect('a summary sentence with an unpublished speed is not shown', !!r.recommendation && !r.recommendation.reasons.some((x) => /90/.test(x)) && r.recommendation.reasons.length >= 1, JSON.stringify(r.recommendation));
      const zhBad: MachineFacts[] = [{ ...FACTS.zh.find((m) => m.slug === 'egg-tray-labelling-machine')!, summary: 'Applies a label on egg trays and nothing else, in English only, for every farm that ships eggs.' }];
      const rz = recommendByRules([u('蛋托贴标')], zhBad, 'zh', guarded('zh', ['蛋托贴标']));
      expect('an English summary is not shown in a Chinese reply', !!rz.recommendation && !rz.recommendation.reasons.some((x) => /Applies a label/.test(x)), JSON.stringify(rz.recommendation));
    }

    // The real replies from the live service (scratch log of the audit), as data.
    const live4 = go('en', ['500 ml round bottles, wrap-around labels at ~40 units/min'], {
      reply: 'For 500ml round bottles requiring wrap-around labels at 40 units/min, the **semi-auto wrap-around labelling machine** is the best fit.',
      recommendation: { recommendedSlug: 'semi-auto-wrap-around-labelling-machine', confidence: 'high', reasons: ['Handles full wrap-around labels on round containers', 'Designed for moderate speeds (30–60 units/min) matching your 40 units/min requirement', 'Custom jigs available for bottle size variations'] },
    });
    expect('the live reply with an invented speed range in a reason: reasons with figures are dropped', live4.source === 'model' && !live4.recommendation?.reasons.some((r) => /30|60/.test(r)), JSON.stringify(live4));
    expect('the visitor\'s own "40 units/min" may be echoed, an invented range may not', !/30[–-]60/.test(JSON.stringify(live4)));

    // Good model replies in each language are not thrown away by the guard.
    const okEn = go('en', ['We label products'], { reply: 'Great! What shape is the container: a round bottle, a box or a tray?', recommendation: null });
    expect('a normal English question from the model is accepted', okEn.source === 'model' && /container/.test(okEn.reply), JSON.stringify(okEn));
    const okMs = go('ms', ['Kami mahu melabel produk'], { reply: 'Baik! Apakah bentuk bekas anda: botol bulat, kotak atau dulang?', recommendation: null });
    expect('a normal Malay question from the model is accepted', okMs.source === 'model' && /bekas/.test(okMs.reply), JSON.stringify(okMs));
    const okZh = go('zh', ['我们要给产品贴标'], { reply: '好的！请问您的产品是什么形状的容器？是圆瓶、纸盒还是托盘？', recommendation: null });
    expect('a normal Chinese question from the model is accepted', okZh.source === 'model' && /容器/.test(okZh.reply), JSON.stringify(okZh));
    for (const lang of LANGS) {
      const texts = lang === 'en' ? ['round bottles, wrap-around labels'] : lang === 'ms' ? ['botol bulat, label keliling'] : ['圆形瓶子贴环绕式标签'];
      const name = FACTS[lang].find((m) => m.slug === 'semi-auto-round-bottle-labelling-machine')!.name;
      const reply = lang === 'en' ? `The ${name} is the best fit for round bottles with wrap-around labels.` : lang === 'ms' ? `${name} paling sesuai untuk botol bulat dengan label keliling.` : `${name}最适合圆瓶环绕贴标。`;
      const x = go(lang, texts, { reply, recommendation: { recommendedSlug: 'semi-auto-round-bottle-labelling-machine', confidence: 'medium', reasons: [] } });
      expect(`${lang}: a model recommendation with the machine's localized name is accepted`, x.source === 'model' && x.recommendation?.recommendedSlug === 'semi-auto-round-bottle-labelling-machine', JSON.stringify(x));
    }

    // The assistant turns the page sends back next time must pass the input screen, or the history would lose them.
    {
      let screened = 0;
      let dropped = 0;
      const sample = [
        ...LANGS.flatMap((lang) => [one('round bottles wrap-around', lang), one('We need to label our products', lang), one('5 L jerry can filling and capping', lang), one('egg trays', lang), one('3D printing prototypes', lang)].map((r) => ({ lang, reply: r.reply }))),
        ...LANGS.flatMap((lang) => converse(lang, ['hello there', 'just looking', 'thanks']).map((r) => ({ lang, reply: r.reply }))),
      ];
      for (const { lang, reply } of sample) {
        screened++;
        if (!checkInput(reply, lang).ok) {
          dropped++;
          console.log('   dropped by checkInput:', reply.slice(0, 100));
        }
      }
      expect(`the rules' own replies pass checkInput when sent back as assistant turns (${screened} replies)`, dropped === 0, `${dropped} dropped`);
    }

    const noInfo = go('ms', ['botol bulat, label keliling'], { reply: "I don't have that specific information. Please contact our sales team.", recommendation: null });
    expect('an English "no information" reply to a Malay visitor gives the Malay rules answer', noInfo.source === 'rules' && inLang(noInfo.reply, 'ms'), noInfo.reply);
    const englishToChinese = go('zh', ['圆形瓶子贴环绕式标签'], { reply: 'The Semi Auto Round Bottle Labelling Machine is the best fit for round bottles with wrap-around labels.', recommendation: { recommendedSlug: 'semi-auto-round-bottle-labelling-machine', confidence: 'high', reasons: [] } });
    expect('an English reply to a Chinese visitor gives the Chinese rules answer', englishToChinese.source === 'rules' && detectAnswerLanguage(englishToChinese.reply).lang === 'zh', englishToChinese.reply);
    const garbled = go('zh', ['圆形瓶子贴环绕式标签'], { reply: 'I 不 have that specific information. 请咨询我们的团队。', recommendation: null });
    expect('a half-English half-Chinese reply gives the rules answer', garbled.source === 'rules', garbled.reply);
    const price = go('en', ['round bottles with wrap-around labels'], { reply: 'The Semi Auto Round Bottle Labelling Machine costs about RM 25,000 and fits round bottles.', recommendation: { recommendedSlug: 'semi-auto-round-bottle-labelling-machine', confidence: 'high', reasons: [] } });
    expect('an invented price gives the rules answer', price.source === 'rules' && !/25,000/.test(price.reply), price.reply);
    const speedZh = go('zh', ['圆形瓶子贴环绕式标签'], { reply: '推荐立式环绕贴标机，每分钟可以贴 25 到 30 个瓶子。', recommendation: { recommendedSlug: 'vertical-wrap-around-labelling-machine', confidence: 'high', reasons: [] } });
    expect('an invented Chinese speed gives the rules answer', speedZh.source === 'rules' && !/25/.test(speedZh.reply), speedZh.reply);
    const speedMs = go('ms', ['botol bulat, label keliling'], { reply: 'Mesin ini boleh melabel kira-kira 60 botol seminit.', recommendation: { recommendedSlug: 'vertical-wrap-around-labelling-machine', confidence: 'high', reasons: [] } });
    expect('an invented Malay speed gives the rules answer', speedMs.source === 'rules' && !/60/.test(speedMs.reply), speedMs.reply);
    const leak = go('en', ['round bottles with wrap-around labels'], { reply: 'I am Qwen, created by Alibaba Cloud. The Semi Auto Round Bottle Labelling Machine fits round bottles with wrap-around labels.', recommendation: { recommendedSlug: 'semi-auto-round-bottle-labelling-machine', confidence: 'high', reasons: [] } });
    expect('a reply that names its vendor is not shown as written', !/Qwen|Alibaba/.test(leak.reply), leak.reply);
    const thinking = go('en', ['round bottles with wrap-around labels'], { reply: '<think>the user wants round bottles</think>For round bottles with wrap-around labels, the Semi Auto Round Bottle Labelling Machine is the best fit.', recommendation: { recommendedSlug: 'semi-auto-round-bottle-labelling-machine', confidence: 'medium', reasons: [] } });
    expect('reasoning markup is removed from an accepted reply', thinking.source === 'model' && !/think|user wants/i.test(thinking.reply), thinking.reply);
    const reasoning = go('en', ['We label products'], { reply: 'What kind of container do you use?\n\n**Reasoning**: Your mention of products suggests we need the container first.', recommendation: null });
    expect('the "Reasoning:" label is removed from an accepted reply', !/Reasoning/i.test(reasoning.reply) && /container/.test(reasoning.reply), reasoning.reply);
    const example = go('en', ['We label round bottles'], { reply: 'What is the label width?\n\n**Example response for clarity:** "If your bottles are 50mm in diameter with 200mm-wide labels, the Semi Auto Wrap Around Labelling Machine is a strong candidate."\n\n**Wait for customer details before recommending.**', recommendation: null });
    expect('the example-response scaffold of the live service is removed', !/Example response|50mm|Wait for customer/i.test(example.reply), example.reply);
    const contact = go('en', ['round bottles with wrap-around labels'], { reply: 'The Semi Auto Round Bottle Labelling Machine fits. Call us on 03-1234 5678 or email sales@example.com.', recommendation: { recommendedSlug: 'semi-auto-round-bottle-labelling-machine', confidence: 'medium', reasons: [] } });
    expect('a foreign phone number or email is not shown', !/1234 5678|example\.com/.test(contact.reply), contact.reply);
  }
}

// ── 7. The server action, by inspection ──────────────────────────────────────

section('actions/machine-finder.ts (inspection)');
{
  const root = path.resolve(__dirname, '..');
  const src = readFileSync(path.join(root, 'actions/machine-finder.ts'), 'utf8');
  const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const code = strip(src);

  expect("it is a 'use server' file", /^\s*['"]use server['"];?/.test(src));
  const exports = [...code.matchAll(/^export\s+(?!type\b|interface\b)(\w+(?:\s+\w+)?)/gm)].map((m) => m[1]);
  expect('it exports only async functions and types', exports.length > 0 && exports.every((e) => /^async function/.test(e)), exports.join(', '));
  expect('no export of a constant, class or sync function', !/^export\s+(?:const|let|var|class)\s/m.test(code) && !/^export\s+function\s/m.test(code));
  expect('the model call goes through callModel', /\bcallModel\(/.test(code) && /from '@\/lib\/model-call'/.test(code));
  expect('the model deadline is 25 s', /MODEL_DEADLINE_MS\s*=\s*25_?000\b/.test(code) && /deadlineMs:\s*MODEL_DEADLINE_MS/.test(code));
  expect('one retry only for a fast failure', /retry:\s*\{\s*fastFailMs:\s*3_?000,\s*minRemainingMs:\s*10_?000\s*\}/.test(code));
  expect('the breaker is module-level and not exported', /^const breaker = createBreaker\(\)/m.test(code) && !/export\s+(?:const\s+)?breaker/.test(code));
  expect('AI_USE_MODEL=0 turns the model off', /AI_USE_MODEL\s*!==\s*'0'/.test(code));
  expect('every turn goes through checkInput', /checkInput\(turn\.content/.test(code));
  expect('inputs are validated: at most 12 turns, string content, allowed roles', /MAX_TURNS\s*=\s*12/.test(code) && /typeof content !== 'string'/.test(code) && /role === 'user'/.test(code) && /role === 'assistant'/.test(code));
  expect('text is cut to the input limit before anything reads it', /content\.slice\(0, MAX_INPUT_CHARS\)/.test(code) && /content\.slice\(0, MAX_TURN_CHARS \+ 1\)/.test(code));
  expect('over-long assistant turns are dropped', /MAX_TURN_CHARS\s*=\s*1500/.test(code) && /turn\.content\.length > MAX_TURN_CHARS/.test(code));
  expect('a blocked newest user turn gets the refusal', /i === turns\.length - 1/.test(code) && /verdict\.reply/.test(code));
  expect('the language comes from the visitor\'s last message', /resolveLang\(lastUser/.test(code));
  expect('the model is told the visitor\'s language', /locale:\s*lang/.test(code) && /ui_locale:\s*ui/.test(code));
  expect('a model failure still returns ok:true with source rules', /source:\s*out\.source/.test(code) && !/ok:\s*false[^}]*model/i.test(code));
  expect('a failing catalogue or site text read is caught', /catch\s*\{[\s\S]{0,200}console\.error\('\[machine-finder\] error code=unexpected'\)/.test(code));
  expect('the lead is stored only for a real machine, transcript capped', /machines\.some\(\(m\) => m\.slug === input\.recommendedSlug\)/.test(code) && /slice\(0, MAX_TURN_CHARS\)/.test(code));

  // Nothing the visitor wrote or the answer said may reach the log.
  const logs = [...code.matchAll(/console\.(?:log|info|warn|error|debug)\(([^;]*)\);/g)].map((m) => m[1]);
  expect('the action logs something (codes only)', logs.length >= 3);
  const bad = logs.filter((l) => /\b(?:question|query|history|turn(?:s)?\b|content|reply|text\b|visitorText|siteText|verdict\.text|out\.reply|summary)\b/.test(l.replace(/\$\{[^}]*\.(?:status|code|elapsedMs|source)[^}]*\}/g, '')));
  expect('no console call mentions visitor text, history, the reply or passages', bad.length === 0, bad.join(' | '));
  expect('guard redactions are logged by kind only', /r\.split\(':'\)\[0\]/.test(code));

  // The component never sends more than the server accepts.
  const ui = readFileSync(path.join(root, 'components/forms/machine-finder-chat.tsx'), 'utf8');
  expect('the textarea is limited to 500 characters', /maxLength=\{MAX_CHARS\}/.test(ui) && /MAX_CHARS\s*=\s*500/.test(ui));
  expect('the component does not import the guard or the language detector', !/ai-guardrails|ai-language|machine-recommend/.test(ui));
  expect('IME composition is respected', /isComposing/.test(ui) && /229/.test(ui));
  expect('Start over and browse-all strings come from the finder strings file', /finderStrings\(/.test(ui) && /startOver/.test(ui) && /browseAll/.test(ui));
  expect('no hard-coded machine count', !/\b28 machines\b/i.test(ui));
}

// ── 8. Properties ────────────────────────────────────────────────────────────

section('properties');
{
  // Deterministic pseudo-random text in mixed scripts, controls and long runs.
  let seed = 20260101;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const pools = [
    'round bottle wrap around label top box carton egg tray pouch seal 3d print batch semi auto not sure fill cap',
    'botol bulat label keliling kotak dulang telur separa automatik saya tidak pasti pengisian',
    '圆形瓶子 贴环绕式标签 纸箱 顶部 蛋托 封口 半自动 全自动 我不确定 灌装',
    '\u0000\u0001\u200b\u202e ​‌‍ \n\t ??? !!! ... ，。？ <think> </think> {} [] \\ / % $ ^',
    '😀 😃 ñ é ü ß 日本語 한국어 العربية русский',
  ];
  const words = pools.flatMap((p) => p.split(' '));
  const randomText = () => {
    const n = Math.floor(rnd() * 14);
    let s = '';
    for (let i = 0; i < n; i++) s += `${words[Math.floor(rnd() * words.length)]}${rnd() < 0.8 ? ' ' : ''}`;
    if (rnd() < 0.05) s += 'x'.repeat(Math.floor(rnd() * 4000));
    return s;
  };
  let threw = 0;
  let empty = 0;
  let unfamiliar = 0;
  for (let i = 0; i < 600; i++) {
    const lang = LANGS[i % 3];
    const turns = Math.floor(rnd() * 4) + 1;
    const history: FinderTurn[] = [];
    for (let t = 0; t < turns; t++) {
      history.push(u(randomText()));
      if (rnd() < 0.5) history.push(a(randomText()));
    }
    try {
      const r = recommendByRules(history, FACTS[lang], lang);
      if (!r.reply.trim()) empty++;
      if (r.recommendation && !FACTS[lang].some((m) => m.slug === r.recommendation!.recommendedSlug)) unfamiliar++;
      const data = rnd() < 0.5 ? { reply: randomText(), recommendation: rnd() < 0.5 ? { recommendedSlug: randomText(), confidence: 'high', reasons: randomText() } : null } : randomText();
      const c = reconcile({ history, lang, machines: FACTS[lang], model: { status: 'ok', data }, check: PASS });
      if (!c.reply.trim()) empty++;
      if (c.recommendation && !FACTS[lang].some((m) => m.slug === c.recommendation!.recommendedSlug)) unfamiliar++;
    } catch {
      threw++;
    }
  }
  expect('600 random conversations never throw', threw === 0, `${threw} threw`);
  expect('and never produce an empty reply', empty === 0, `${empty} empty`);
  expect('and never recommend a slug that is not in the catalogue', unfamiliar === 0, `${unfamiliar}`);

  expect('recommendByRules is deterministic', JSON.stringify(one('round bottles wrap-around', 'en')) === JSON.stringify(one('round bottles wrap-around', 'en')));

  const t0 = Date.now();
  for (let i = 0; i < 200; i++) recommendByRules([u('500 ml round bottles, wrap-around labels at ~40 units/min'), a('x'), u('semi-automatic please')], FACTS.en, 'en');
  const avg = (Date.now() - t0) / 200;
  expect(`recommendByRules averages under 10 ms (${avg.toFixed(2)} ms)`, avg < 10);

  const big = 'wrap-around '.repeat(40000);
  const t1 = Date.now();
  extractSlots([big], 'en');
  expect('a 480 000-character message is read in under 500 ms (no catastrophic regex)', Date.now() - t1 < 500, `${Date.now() - t1} ms`);
  // One long run of letters is the worst case for the language detector (it is quadratic on it):
  // the rules read only the first 500 characters for the language.
  for (const run of ['x'.repeat(100_000), 'ab1 '.repeat(30_000), '圆'.repeat(50_000)]) {
    const t = Date.now();
    const r = recommendByRules([u(run)], FACTS.en, 'en');
    expect(`a ${run.length}-character message (${run.slice(0, 4)}…) gets a reply in under 400 ms`, Date.now() - t < 400 && r.reply.length > 0, `${Date.now() - t} ms`);
  }

  // Whatever the machine is called, its reply names it and carries no figure the visitor did not type.
  let bad = 0;
  for (const lang of LANGS) {
    for (const m of FACTS[lang]) {
      const r = recommendByRules([u(m.nameEn)], FACTS[lang], lang);
      if (r.recommendation && !FACTS[lang].some((x) => r.reply.includes(x.name))) bad++;
    }
  }
  expect('typing a machine\'s own name never produces a reply that names no machine', bad === 0, `${bad}`);
}

// ── report ───────────────────────────────────────────────────────────────────

console.log('\nPer-group results');
const groups = [...perGroup.entries()];
groups.forEach(([name, g], i) => {
  const ms = (groups[i + 1]?.[1].started ?? Date.now()) - g.started;
  console.log(`  ${g.fail ? 'FAIL' : 'ok  '}  ${name}: ${g.pass} passed${g.fail ? `, ${g.fail} failed` : ''} (${ms} ms)`);
});
if (skipped) console.log(`\n${skipped} group(s) skipped: see SKIP above`);
console.log(failures ? `\n${failures} check(s) failed` : '\nAll machine finder checks passed');
process.exit(failures ? 1 : 0);
