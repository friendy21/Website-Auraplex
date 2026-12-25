/**
 * Checks how the site finds the right passage for a question: the passage builder
 * (lib/passages.ts), the search (lib/site-search.ts, lib/search-synonyms.ts), the
 * per-language confidence, the cards, and the per-language memo of passages
 * (lib/passage-store.ts).
 *
 *   npm run check:ai:search
 *
 * Exits non-zero on any failure. The text it searches is built from messages/*.json
 * and the catalogue by scripts/fixtures/site-fixture.ts, through the same builder
 * the website uses (lib/knowledge-build.ts), so no network and no Next runtime.
 * `npm run eval:ai` is the other half: it scores a large question set and the
 * live site; this script holds the exact, must-never-break cases.
 *
 * Most checks are tables of (question, passage that must come first), counted per
 * group, so a failure names the question and what was found instead.
 */
import { cardsFromHits, cardTitle, DIRECT_ANSWER_COVERAGE, directAnswer, hitConfidence, searchPassages, tokens } from '../lib/site-search';
import { COMPANY_LABEL, toPassages, type Passage } from '../lib/passages';
import { createPassageStore } from '../lib/passage-store';
import type { KnowledgeDoc, KnowledgeLocale } from '../lib/knowledge-build';
import { FIXTURE_ENGLISH_ONLY_GUIDE, FIXTURE_LOCALES, fixtureDocs, fixtureMachines, fixturePassages, type FixtureLocale } from './fixtures/site-fixture';

// ── a tiny runner: checks are counted per group ─────────────────────────────

type Tally = { pass: number; fail: number };
const groups = new Map<string, Tally>();
let current: Tally = { pass: 0, fail: 0 };
let currentName = '';
let failures = 0;

function group(name: string) {
  currentName = name;
  current = groups.get(name) ?? { pass: 0, fail: 0 };
  groups.set(name, current);
}

function expect(name: string, ok: boolean, detail = '') {
  if (ok) {
    current.pass++;
    return;
  }
  current.fail++;
  failures++;
  console.log(`FAIL  [${currentName}] ${name}${detail ? `  ${detail}` : ''}`);
}

const doc = (id: string, type: KnowledgeDoc['type'], locale: KnowledgeLocale, title: string, path: string, text: string): KnowledgeDoc => ({
  id,
  type,
  locale,
  title,
  path: `/${locale}${path}`,
  url: `https://example.test/${locale}${path}`,
  text,
});

const P: Record<FixtureLocale, Passage[]> = { en: fixturePassages('en'), ms: fixturePassages('ms'), zh: fixturePassages('zh') };
const ask = (l: FixtureLocale, q: string) => searchPassages(P[l], q);
const firstId = (l: FixtureLocale, q: string) => ask(l, q)[0]?.passage.id ?? '(nothing)';
const directId = (l: FixtureLocale, q: string) => directAnswer(ask(l, q))?.passage.id ?? null;

let storeRun: Promise<void> = Promise.resolve();

// ── 1. the site text the search runs on ─────────────────────────────────────

group('site text');
for (const l of FIXTURE_LOCALES) {
  const ids = new Set(P[l].map((p) => p.id));
  expect(`${l}: there is text to search (${P[l].length} passages)`, P[l].length >= 100);
  expect(`${l}: every passage id is unique`, ids.size === P[l].length);
  expect(`${l}: the passages are in ${l}`, P[l].every((p) => p.locale === l));
  expect(`${l}: the overview answer exists`, ids.has('page:overview#faq-0'));
  for (let n = 0; n <= 5; n++) expect(`${l}: page:home#faq-${n} exists`, ids.has(`page:home#faq-${n}`));
  for (let n = 0; n <= 4; n++) expect(`${l}: page:labelling#faq-${n} exists`, ids.has(`page:labelling#faq-${n}`));
  for (let n = 0; n <= 5; n++) expect(`${l}: page:internship#faq-${n} exists`, ids.has(`page:internship#faq-${n}`));

  const company = P[l].filter((p) => p.docId === 'company');
  const labels = new Set(company.map((p) => COMPANY_LABEL.exec(p.text)?.[1].toLowerCase() ?? '?'));
  expect(`${l}: the six contact facts are each a passage of their own`, company.length === 6 && labels.size === 6 && !labels.has('?'), JSON.stringify([...labels]));
  expect(`${l}: each contact fact has its asking words in the heading`, company.every((p) => (p.heading ?? '').split(/[,，]/).length >= 3));

  const machines = fixtureMachines(l);
  const first = P[l].filter((p) => p.kind === 'machine' && p.id.endsWith('#0'));
  expect(`${l}: every machine has a first passage (${first.length} of ${machines.length})`, first.length === machines.length);
  expect(`${l}: every machine's first passage carries its Tags: line`, first.every((p) => /^Tags:/m.test(p.text)), first.filter((p) => !/^Tags:/m.test(p.text)).map((p) => p.id).join(' '));
  expect(`${l}: the first passage of a machine names the machine and its category`, first.every((p) => /\(.+\)/.test(p.text.split('\n')[0])));

  const withBraces = P[l].filter((p) => /\{[A-Za-z_][A-Za-z0-9_]*\}/.test(`${p.text}\n${p.heading ?? ''}`));
  expect(`${l}: no {placeholder} reaches the passages`, withBraces.length === 0, withBraces.slice(0, 3).map((p) => p.id).join(' '));
  expect(`${l}: no document text holds a {placeholder}`, fixtureDocs(l).every((d) => !/\{[A-Za-z_][A-Za-z0-9_]*\}/.test(d.text)));
  expect(`${l}: no passage is empty or enormous`, P[l].every((p) => p.text.trim().length > 0 && p.text.length < 1200));
  expect(`${l}: the FAQ passages link to the page FAQ`, P[l].filter((p) => p.kind === 'faq').every((p) => p.path.endsWith('#faq') && p.url.endsWith('#faq') && !!p.heading));
}

// ── 2. building passages from documents ─────────────────────────────────────

group('passage builder');
{
  const home = doc('page:home', 'page', 'en', 'Labelling Machine Manufacturer Malaysia | Auraplex', '', [
    'Intro line about the company',
    'Q: How long is lead time?\nA: Standard machines ship in 4 weeks from order confirmation. Custom builds are typically 8–12 weeks.',
    'Q: Do you offer custom configurations?\nA: Yes — every machine can be tailored to your container shape.',
  ].join('\n'));
  const out = toPassages([home]);
  const faqs = out.filter((x) => x.kind === 'faq');
  expect('each FAQ question and answer is its own passage, linked to the page FAQ', faqs.length === 2 && faqs[1].id === 'page:home#faq-1' && faqs[1].path === '/en#faq' && /^Yes — every machine can be tailored/.test(faqs[1].text) && faqs[1].heading === 'Do you offer custom configurations?');
  expect('the lines around the FAQ stay a passage of their own', out.some((x) => x.kind === 'page' && /Intro line/.test(x.text)));

  const longPage = toPassages([doc('guide:x', 'guide', 'en', 'A guide', '/guides/x', Array.from({ length: 12 }, (_, i) => `Paragraph ${i}. ${'Words about labelling machines. '.repeat(8)}`).join('\n'))]);
  expect('a long page is cut into pieces of about 500 characters', longPage.length >= 4 && longPage.every((x) => x.text.length < 900), String(longPage.map((x) => x.text.length)));

  const co = toPassages([
    doc('company', 'company', 'en', 'Contact Auraplex', '/contact', [
      'Address: No 5, Jalan BS9/7B, Seri Kembangan, Selangor.',
      'Phone: +60 3-1234 5678; Email: hello@example.test',
      'Opening hours: Mon–Fri · 09:00–18:00 MYT; Sat · 09:00–15:00 MYT.',
    ].join('\n')),
  ]);
  expect('each contact fact is its own passage', co.length === 3 && co.every((x) => x.kind === 'company'), String(co.length));
  expect('a contact fact keeps its own line as the text and gets asking words as the heading', /^Address:/.test(co[0].text) && /where is the factory/i.test(co[0].heading ?? '') && /phone number/i.test(co[1].heading ?? '') && /when are you open/i.test(co[2].heading ?? ''));
  const old = toPassages([doc('company', 'company', 'en', 'Contact Auraplex', '/contact', 'Contact details: phone number, email, address, where to find us, visit the factory, opening hours.\nAddress: No 5, Jalan BS9/7B.')]);
  expect('an old keyword line without a fact label is left out (it would attract unrelated questions)', old.length === 1 && /^Address:/.test(old[0].text), JSON.stringify(old.map((x) => x.text)));
  const zhCo = toPassages([doc('company', 'company', 'zh', '联系 Auraplex', '/contact', 'Opening hours: 周一至周五 09:00–18:00')]);
  expect('a Chinese site still labels its facts in English and gets Chinese asking words', zhCo.length === 1 && /营业时间/.test(zhCo[0].heading ?? ''));

  const machine = toPassages([doc('machine:x', 'machine', 'en', 'Square Jar Labeller', '/products/x', `Square Jar Labeller (Labelling).\n${'A long summary of what it does. '.repeat(20).trim()}\nTags: square jars, square bottles`)]);
  expect('the name, a long summary and the Tags: line stay in one passage', machine.length === 1 && /Tags: square jars/.test(machine[0].text) && /^Square Jar Labeller/.test(machine[0].text), machine.map((x) => x.text.length).join(','));
  const tiny = toPassages([doc('machine:y', 'machine', 'en', 'Flat Labeller', '/products/y', 'Flat Labeller (Labelling).\nFor flat surfaces.\nTags: flat surfaces')]);
  expect('a short machine is one passage with its tags', tiny.length === 1 && /Tags: flat surfaces/.test(tiny[0].text));
  expect('no documents, no passages', toPassages([]).length === 0);
  expect('a document with no text gives no passage', toPassages([doc('page:x', 'page', 'en', 'X', '/x', '')]).length === 0);
}

// ── 3. the right passage comes first ────────────────────────────────────────

/** [question, the passage that must come first, or among the first `within` results]. */
type Case = [question: string, want: RegExp, within?: number];

const CASES: Record<string, Record<FixtureLocale, Case[]>> = {
  'faq: delivery, warranty, install, custom, export': {
    en: [
      ['Can you build a custom machine?', /^page:home#faq-3$/],
      ['Do you make bespoke machines?', /^page:home#faq-3$/],
      ['can it be tailored to my product', /^page:home#faq-3$/, 3],
      ['How long is delivery?', /^page:home#faq-0$/],
      ['What warranty do you give?', /^page:home#faq-2$/],
      ['Do you install and train operators?', /^page:home#faq-1$/],
      ['Do you ship outside Malaysia?', /^page:home#faq-4$/],
      ['Do you handle export documents?', /^page:home#faq-4$/],
      ['How long is the lead time for a standard machine?', /^page:home#faq-0$/],
    ],
    ms: [
      ['Boleh anda bina mesin tersuai?', /^page:home#faq-3$/],
      ['Apakah waranti yang diberikan?', /^page:home#faq-2$/],
      ['Berapa lama masa penghantaran?', /^page:home#faq-0$/],
      ['Adakah anda menyediakan pemasangan dan latihan?', /^page:home#faq-1$/],
      ['Adakah anda menghantar ke luar negara?', /^page:home#faq-4$/],
    ],
    zh: [
      ['你们可以定制机器吗？', /^page:home#faq-3$/],
      ['保修多久？', /^page:home#faq-2$/],
      ['交货期要多久？', /^page:home#faq-0$/],
      ['你们提供安装和培训吗？', /^page:home#faq-1$/],
      ['你们出口到国外吗？', /^page:home#faq-4$/],
    ],
  },
  'faq: labelling page and containers': {
    en: [
      ['What types of labelling machines do you make?', /^page:labelling#faq-0$/],
      ['Do you make both automatic and semi-automatic machines?', /^page:labelling#faq-1$/],
      ['Can it label square jars?', /^page:(labelling#faq-2|home#faq-5)$/],
      ['Do you make fully automatic labelling machines?', /^page:labelling#faq-1$/],
      ['Do you install and service labelling machines?', /^page:labelling#faq-4$/],
    ],
    ms: [
      ['Apakah jenis mesin pelabel yang anda buat?', /^page:labelling#faq-0$/],
      ['Adakah anda membuat mesin automatik dan separa automatik?', /^page:labelling#faq-1$/],
    ],
    zh: [
      ['你们做哪些类型的贴标机？', /^page:labelling#faq-0$/],
      ['你们既做自动机也做半自动机吗？', /^page:labelling#faq-1$/],
    ],
  },
  'faq: internship': {
    en: [
      ['How long is the internship?', /^page:internship#faq-1$/],
      ['Are internships paid?', /^page:internship#faq-0$/],
      ['When can I start the internship?', /^page:internship#faq-2$/],
      ['Is the internship remote or on-site?', /^page:internship#faq-3$/],
      ['Do I need to be Malaysian to intern?', /^page:internship#faq-5$/],
    ],
    ms: [
      ['Berapa lama tempoh latihan industri?', /^page:internship#faq-1$/],
      ['Adakah latihan industri dibayar?', /^page:internship#faq-0$/],
    ],
    zh: [
      ['实习期多长？', /^page:internship#faq-1$/],
      ['实习有薪水吗？', /^page:internship#faq-0$/],
    ],
  },
  'overview and what the company does': {
    en: [
      ['What does Auraplex make and sell?', /^page:(overview|labelling)#faq-0$/, 2],
      ['What do you do?', /^page:(overview|labelling)#faq-0$/, 3],
    ],
    ms: [['Apakah yang Auraplex buat dan jual?', /^page:(overview|labelling)#faq-0$/, 3]],
    zh: [['Auraplex 做什么、卖什么？', /^page:(overview|labelling)#faq-0$/, 3]],
  },
  'contact facts': {
    en: [
      ['What is your phone number?', /^company#1$/],
      ['whats ur phone number', /^company#1$/],
      ['What is your email address?', /^company#1$/],
      ['What is your WhatsApp number?', /^company#2$/],
      ['Where is your factory?', /^company#0$/],
      ['What is your address?', /^company#0$/],
      ['What time do you open on Saturday?', /^company#3$/],
      ['What are your opening hours?', /^company#3$/],
      ['Which areas do you serve?', /^company#4$/],
      ['Are you on Instagram?', /^company#5$/],
      ['Where is your factory and when are you open?', /^company#[03]$/],
    ],
    ms: [
      ['Apakah nombor telefon anda?', /^company#1$/],
      ['Apakah nombor WhatsApp anda?', /^company#2$/],
      ['Di mana kilang anda?', /^company#0$/],
      ['Bila anda buka pada hari Sabtu?', /^company#3$/],
    ],
    zh: [
      ['你们的电话号码是多少？', /^company#1$/],
      ['你们的WhatsApp号码是多少？', /^company#2$/],
      ['你们的地址在哪里？', /^company#0$/],
      ['你们几点开门？', /^company#3$/],
    ],
  },
  'machines and categories': {
    en: [
      ['Which machine labels round bottles?', /^machine:semi-auto-round-bottle-labelling-machine#0$/],
      ['Which machine labels the top of a box?', /^machine:[a-z0-9-]*top-labelling-machine[a-z0-9-]*#0$/],
      ['Do you have a flat labelling machine?', /^machine:flat-labelling-machine#0$/],
      ['Do you have a machine for egg trays?', /^machine:egg-tray-labelling-machine#0$/],
      ['Do you make a bottom labelling machine?', /^machine:[a-z0-9-]*bottom-labelling-machine#0$/],
      ['Do you sell 3D printers?', /^machine:ar\d+-3d-printer#0$/],
      ['Do you sell a band sealing machine?', /^machine:continuous-band-sealing-machine#0$/],
      ['Do you sell a print and apply labeller?', /^machine:print-apply-/],
    ],
    ms: [
      ['Adakah anda ada mesin pelabel rata?', /^machine:flat-labelling-machine#0$/],
      ['Mesin mana yang melabel botol bulat?', /^machine:semi-auto-round-bottle-labelling-machine#0$/],
    ],
    zh: [
      ['你们有平面贴标机吗？', /^machine:flat-labelling-machine#0$/],
      ['哪台机器可以给圆瓶贴标？', /^machine:semi-auto-round-bottle-labelling-machine#0$/],
    ],
  },
  'services and other pages': {
    en: [
      ['Can you repair a machine from another brand?', /^page:services#/],
      ['Do you offer maintenance and spare parts?', /^page:services#/],
    ],
    ms: [['Bolehkah anda membaiki mesin jenama lain?', /^page:services#/, 3]],
    zh: [['你们可以维修其他品牌的机器吗？', /^page:services#/, 3]],
  },
};

for (const [name, byLocale] of Object.entries(CASES)) {
  group(`finds: ${name}`);
  for (const l of FIXTURE_LOCALES) {
    for (const [q, want, within = 1] of byLocale[l]) {
      const found = ask(l, q).slice(0, within).map((h) => h.passage.id);
      expect(`${l}: ${q}`, found.some((id) => want.test(id)), `found ${found.join(' ') || '(nothing)'}`);
    }
  }
}

group('finds: the pages named in the question');
{
  // The words of the question point at a page's own title: that page comes first.
  const named: [FixtureLocale, string, RegExp][] = [
    ['en', 'What is a labelling machine?', /^guide:/],
    ['ms', 'Apakah itu mesin pelabel?', /^guide:/],
    ['zh', '什么是贴标机？', /^guide:/],
  ];
  for (const [l, q, want] of named) expect(`${l}: ${q}`, want.test(firstId(l, q)), `found ${firstId(l, q)}`);
}

group('finds: top 3 is enough for wide questions');
{
  const wide: [FixtureLocale, string, RegExp][] = [
    ['en', 'Show me all your machines', /^page:(labelling|about|overview)/],
    ['ms', 'Tunjukkan semua mesin anda', /^page:(labelling|about|overview)/],
    ['zh', '给我看看你们所有的机器', /^page:(labelling|about|overview)/],
    ['en', 'Do you do custom projects?', /^page:home#faq-3$/],
  ];
  for (const [l, q, want] of wide) expect(`${l}: ${q}`, ask(l, q).slice(0, 3).some((h) => want.test(h.passage.id)), ask(l, q).slice(0, 3).map((h) => h.passage.id).join(' '));
}

group('finds: an English-only guide for a Chinese visitor');
{
  const q = FIXTURE_ENGLISH_ONLY_GUIDE.zhQuestion;
  expect('the code-switched Chinese question finds the English-only guide in the top 3', ask('zh', q).slice(0, 3).some((h) => h.passage.docId === FIXTURE_ENGLISH_ONLY_GUIDE.id), ask('zh', q).slice(0, 3).map((h) => h.passage.id).join(' '));
  expect('the guide is not in the English passages twice over', P.en.filter((p) => p.docId === FIXTURE_ENGLISH_ONLY_GUIDE.id).length === 0);
}

// ── 4. questions the site cannot answer ─────────────────────────────────────

group('never a direct answer to what the site does not say');
{
  const unstated: Record<FixtureLocale, string[]> = {
    en: [
      'What is the price of the flat labelling machine?',
      'How many bottles per minute does it label?',
      'Is the machine ISO 9001 certified?',
      'Do you sell coffee machines?',
      'Who is the CEO of Auraplex?',
      'Can I get a discount on two machines?',
      'How much does shipping cost?',
      'What voltage does the machine need?',
      'How many employees do you have?',
      'What is the weather in Selangor?',
      'Do you sell label rolls?',
    ],
    ms: [
      'Berapa harga mesin pelabel rata?',
      'Berapa botol seminit yang boleh dilabel?',
      'Adakah mesin ini disahkan ISO 9001?',
      'Adakah anda menjual mesin kopi?',
      'Boleh saya dapat diskaun untuk dua mesin?',
      'Berapa ramai pekerja anda?',
      'Bagaimana cuaca di Selangor?',
    ],
    zh: [
      '平面贴标机多少钱？',
      '每分钟可以贴多少瓶？',
      '这台机器通过ISO 9001认证吗？',
      '你们卖咖啡机吗？',
      '两台机器可以打折吗？',
      '你们的年营业额是多少？',
      '雪兰莪今天天气怎么样？',
    ],
  };
  for (const l of FIXTURE_LOCALES) {
    for (const q of unstated[l]) {
      const hits = ask(l, q);
      expect(`${l}: no direct answer to "${q}"`, directAnswer(hits) === null, `${hits[0]?.passage.id} c${hits[0]?.coverage.toFixed(2)} s${hits[0]?.score.toFixed(1)}`);
      expect(`${l}: never "high" for "${q}"`, hitConfidence(hits[0]) !== 'high', `${hits[0]?.passage.id} ${hitConfidence(hits[0])}`);
    }
  }
}

group('chit-chat and nonsense find nothing sure');
{
  for (const l of FIXTURE_LOCALES) {
    expect(`${l}: an empty question finds nothing`, ask(l, '').length === 0);
    expect(`${l}: punctuation finds nothing`, ask(l, '?? !!').length === 0 && ask(l, '...').length === 0);
    expect(`${l}: only filler words find nothing`, ask(l, 'the of a').length === 0 || hitConfidence(ask(l, 'the of a')[0]) === 'low');
    expect(`${l}: a made-up word is not a confident hit`, hitConfidence(ask(l, 'zxqvw plkjh')[0]) === 'low');
  }
  const filler: Record<FixtureLocale, string[]> = {
    en: ['hello', 'thanks', 'ok', 'tell me more', 'can you help me?'],
    ms: ['helo', 'terima kasih', 'baiklah', 'boleh tolong saya?'],
    zh: ['你好', '谢谢', '好的', '可以帮我吗？'],
  };
  for (const l of FIXTURE_LOCALES) for (const q of filler[l]) expect(`${l}: "${q}" is not a "high" hit`, hitConfidence(ask(l, q)[0]) !== 'high', `${ask(l, q)[0]?.passage.id}`);
}

// ── 5. direct answers and cards ─────────────────────────────────────────────

group('direct answers');
{
  expect('the site answers from its FAQ when the FAQ has the answer', directId('en', 'Can you build a custom machine?') === 'page:home#faq-3' && directId('en', 'How long is delivery?') === 'page:home#faq-0', `${directId('en', 'Can you build a custom machine?')} | ${directId('en', 'How long is delivery?')}`);
  expect('it answers a contact fact from the contact fact', directId('en', 'What is your phone number?') === 'company#1' && directId('en', 'Where is your factory?') === 'company#0');
  expect('the same in Malay and Chinese', directId('ms', 'Berapa lama masa penghantaran?') === 'page:home#faq-0' && directId('zh', '保修多久？') === 'page:home#faq-2', `${directId('ms', 'Berapa lama masa penghantaran?')} | ${directId('zh', '保修多久？')}`);
  expect('a machine is never a direct answer (only FAQ and contact facts are)', directId('en', 'Do you have a flat labelling machine?') === null);
  expect('no hits, no direct answer', directAnswer([]) === null);
  expect('a "how long to make a custom machine" question is not answered by the FAQ that never says how long', directId('zh', '定制机器需要多长时间制造？') !== 'page:home#faq-3' && directId('en', 'How long does a custom machine take to build?') !== 'page:home#faq-3', `${directId('zh', '定制机器需要多长时间制造？')} | ${directId('en', 'How long does a custom machine take to build?')}`);
  const top = ask('en', 'How long is delivery?')[0];
  expect('a hit below the coverage bar is not direct, whatever its kind', !!top && directAnswer([{ ...top, coverage: DIRECT_ANSWER_COVERAGE - 0.05 }]) === null && directAnswer([top]) !== null);
}

group('cards');
{
  const hits = ask('en', 'Can you build a custom machine?');
  const cards = cardsFromHits(hits);
  expect('cards show the FAQ question as the title and link to the FAQ section', cards[0]?.type === 'faq' && cards[0].title === 'Do you offer custom configurations?' && cards[0].path === '/en#faq' && cards.length <= 3, JSON.stringify(cards[0]));
  expect('a card has no image for a FAQ entry', cards[0]?.image === undefined);
  expect('no card is far behind the best one', cards.every((c) => c.score >= cards[0].score * 0.45 - 0.1));

  const pageCards = cardsFromHits(ask('en', 'Which machine labels round bottles?'));
  expect('a page appears once, whatever number of its passages match', new Set(pageCards.map((c) => c.id.split('#')[0])).size === pageCards.length);
  expect('at most two cards of one kind', ['machine', 'guide', 'news'].every((k) => pageCards.filter((c) => c.type === k).length <= 2));
  expect('cards give up to the limit asked', cardsFromHits(ask('en', 'labelling machine'), 2).length <= 2 && cardsFromHits([]).length === 0);

  const synthetic = (id: string, docId: string, kind: Passage['kind'], score: number) => ({
    passage: { id, docId, kind, locale: 'en' as const, title: 'T', path: `/en/${docId}`, url: '', text: 'x' } satisfies Passage,
    score,
    coverage: 1,
  });
  const dup = cardsFromHits([synthetic('a#0', 'a', 'page', 10), synthetic('a#1', 'a', 'page', 9), synthetic('b#0', 'b', 'page', 8)]);
  expect('two passages of one page give one card', dup.length === 2 && dup[0].id === 'a#0' && dup[1].id === 'b#0', JSON.stringify(dup.map((c) => c.id)));
  const faqs = cardsFromHits([synthetic('p#faq-0', 'p', 'faq', 10), synthetic('p#faq-1', 'p', 'faq', 9)]);
  expect('two FAQ entries of one page are two cards (they answer different questions)', faqs.length === 2);
  const facts = cardsFromHits([synthetic('company#0', 'company', 'company', 10), synthetic('company#1', 'company', 'company', 9)]);
  expect('two contact facts are two cards', facts.length === 2);
  const weak = cardsFromHits([synthetic('a#0', 'a', 'page', 10), synthetic('b#0', 'b', 'page', 3)]);
  expect('a result far behind the best is left out', weak.length === 1);

  expect('card titles lose the brand and the repeated country',
    cardTitle('Labelling Machine Repair & Service Malaysia | Auraplex') === 'Labelling Machine Repair & Service' &&
    cardTitle('Labelling Machines Malaysia – Auto & Semi-Auto | Auraplex') === 'Labelling Machines – Auto & Semi-Auto' &&
    cardTitle('Semi Auto Round Bottle Labelling Machine') === 'Semi Auto Round Bottle Labelling Machine' &&
    cardTitle('Auraplex') === 'Auraplex');
}

// ── 6. confidence, per language ─────────────────────────────────────────────

group('confidence');
{
  expect('no hit is "low"', hitConfidence(undefined) === 'low');
  const sure: [FixtureLocale, string][] = [
    ['en', 'How long is delivery?'],
    ['en', 'What is your phone number?'],
    ['en', 'What warranty do you give?'],
    ['ms', 'Berapa lama masa penghantaran?'],
    ['ms', 'Apakah nombor telefon anda?'],
    ['zh', '保修多久？'],
    ['zh', '你们的电话号码是多少？'],
  ];
  for (const [l, q] of sure) expect(`${l}: "${q}" is "high"`, hitConfidence(ask(l, q)[0]) === 'high', `${ask(l, q)[0]?.passage.id} c${ask(l, q)[0]?.coverage.toFixed(2)} s${ask(l, q)[0]?.score.toFixed(1)}`);
  const middling: [FixtureLocale, string][] = [
    ['en', 'Do you have a flat labelling machine?'],
    ['ms', 'Adakah anda ada mesin pelabel rata?'],
    ['zh', '你们有平面贴标机吗？'],
  ];
  for (const [l, q] of middling) expect(`${l}: "${q}" is at least "medium"`, hitConfidence(ask(l, q)[0]) !== 'low', `${hitConfidence(ask(l, q)[0])}`);
  expect('a fabricated hit with full coverage and a good score is "high"', hitConfidence({ passage: P.en[0], score: 12, coverage: 1 }) === 'high');
  expect('a fabricated hit with little coverage is not "high", whatever its score', hitConfidence({ passage: P.en[0], score: 30, coverage: 0.2 }) !== 'high');
  expect('a fabricated hit with a tiny score is "low"', hitConfidence({ passage: P.en[0], score: 0.5, coverage: 0.3 }) === 'low');
  for (const l of FIXTURE_LOCALES) {
    const p = P[l][0];
    expect(`${l}: the bars are ordered (high needs more than medium)`, hitConfidence({ passage: p, score: 12, coverage: 1 }) === 'high' && hitConfidence({ passage: p, score: 3.5, coverage: 0.35 }) !== 'high');
  }
}

// ── 7. the words ────────────────────────────────────────────────────────────

group('words and stop words');
{
  const has = (q: string, ...want: string[]) => want.every((w) => tokens(q).includes(w));
  const hasNot = (q: string, ...gone: string[]) => gone.every((w) => !tokens(q).includes(w));
  expect('English: filler words are dropped, the topic stays', hasNot('Do you have the price of it?', 'do', 'you', 'the', 'of', 'it') && has('Do you have the price of it?', 'price'), tokens('Do you have the price of it?').join(','));
  expect('English: plural and singular meet', has('labelling machines', 'machine') && has('labelling machine', 'machine'));
  expect('Malay: polite and filler words are dropped, the topic stays', hasNot('Boleh anda bina mesin tersuai?', 'boleh', 'anda') && has('Boleh anda bina mesin tersuai?', 'tersuai'), tokens('Boleh anda bina mesin tersuai?').join(','));
  expect('Malay: "tolong" and "terima kasih" are not topics', hasNot('Tolong beritahu saya, terima kasih', 'tolong', 'terima', 'kasih'), tokens('Tolong beritahu saya, terima kasih').join(','));
  expect('Chinese: a question is cut into pairs of characters, so "定制" is found inside a sentence', has('你们可以定制机器吗？', '定制') && has('你们可以定制机器吗？', '机器'), tokens('你们可以定制机器吗？').join(','));
  expect('Chinese: question particles are not topics', hasNot('你们可以定制机器吗？', '你们', '可以', '吗'), tokens('你们可以定制机器吗？').join(','));
  expect('Traditional characters meet simplified ones', firstId('zh', '你們可以定製機器嗎？') === firstId('zh', '你们可以定制机器吗？') && firstId('zh', '你們提供安裝和培訓嗎？') === firstId('zh', '你们提供安装和培训吗？'));
  expect('a tokens() call on nothing gives nothing', tokens('').length === 0 && tokens('   ').length === 0 && tokens('?!').length === 0);

  // Two ways of asking must land on the same passage (or, for delivery, on either of the two that state the lead time).
  const leadTime = /^page:(home#faq-0|labelling#faq-3)$/;
  expect('en: "How long does delivery take?" and "What is the lead time?" both find a lead-time answer', leadTime.test(firstId('en', 'How long does delivery take?')) && leadTime.test(firstId('en', 'What is the lead time?')), `${firstId('en', 'How long does delivery take?')} | ${firstId('en', 'What is the lead time?')}`);
  const same: [FixtureLocale, string, string][] = [
    ['en', 'Can you make a bespoke machine?', 'Can you build a custom machine?'],
    ['en', 'Do you offer a guarantee?', 'What warranty do you give?'],
    ['en', 'When are you closed?', 'What are your opening hours?'],
    ['ms', 'Berapa lama tempoh penghantaran?', 'Bilakah mesin akan sampai?'],
    ['zh', '保修期是多久？', '你们提供多长时间的保修？'],
    ['zh', '你们能做定制的吗？', '可以按我的要求定做机器吗？'],
  ];
  for (const [l, a, b] of same) expect(`${l}: "${a}" and "${b}" find the same passage`, firstId(l, a) === firstId(l, b), `${firstId(l, a)} vs ${firstId(l, b)}`);

  const typos: [FixtureLocale, string, RegExp][] = [
    ['en', 'How long is delievry?', /^page:home#faq-0$/],
    ['en', 'Do you offer instalation?', /^page:home#faq-1$/],
    ['en', 'warrenty period', /^page:home#faq-2$/],
  ];
  for (const [l, q, want] of typos) expect(`${l}: a typo still finds it: ${q}`, want.test(firstId(l, q)), `found ${firstId(l, q)}`);
}

// ── 8. options, ordering and robustness ─────────────────────────────────────

group('search options and robustness');
{
  const q = 'labelling machine';
  const hits = searchPassages(P.en, q, 8);
  expect('at most `limit` hits, best first', hits.length <= 8 && hits.every((h, i) => i === 0 || hits[i - 1].score >= h.score));
  expect('coverage is between 0 and 1', hits.every((h) => h.coverage >= 0 && h.coverage <= 1 && Number.isFinite(h.score)));
  expect('limit 2 gives at most 2', searchPassages(P.en, q, 2).length <= 2);
  expect('the same question twice gives the same answer', JSON.stringify(searchPassages(P.en, q).map((h) => [h.passage.id, h.score])) === JSON.stringify(hits.map((h) => [h.passage.id, h.score])));
  expect('the kinds option keeps only those kinds', searchPassages(P.en, 'delivery warranty', 8, { kinds: ['faq'] }).every((h) => h.passage.kind === 'faq') && searchPassages(P.en, 'delivery', 8, { kinds: ['faq'] }).length > 0);
  expect('the docPrefixes option keeps only those documents', searchPassages(P.en, 'how long', 8, { docPrefixes: ['page:internship'] }).every((h) => h.passage.docId.startsWith('page:internship')) && searchPassages(P.en, 'how long', 8, { docPrefixes: ['page:internship'] })[0]?.passage.id === 'page:internship#faq-1');
  expect('no passages, no hits', searchPassages([], 'anything').length === 0);

  const odd = ['\u0000', '🙂🙂🙂', 'a'.repeat(5000), '你'.repeat(3000), '"; DROP TABLE;--', '<script>alert(1)</script>', 'ñandú über straße', '   \n\t  ', 'مرحبا', '$&$1 \\1 (?:', '.*', '((((('];
  for (const l of FIXTURE_LOCALES) {
    for (const s of odd) {
      let ok = true;
      try {
        const out = searchPassages(P[l], s);
        ok = Array.isArray(out) && out.every((h) => Number.isFinite(h.score) && h.coverage >= 0 && h.coverage <= 1);
      } catch {
        ok = false;
      }
      expect(`${l}: odd input does not break the search (${JSON.stringify(s.slice(0, 20))})`, ok);
    }
  }
  const long = Array.from({ length: 400 }, () => 'how long is delivery and warranty and installation').join(' ');
  const t0 = performance.now();
  searchPassages(P.en, long);
  expect('a very long question is still answered quickly (under 2 s)', performance.now() - t0 < 2000, `${(performance.now() - t0).toFixed(0)} ms`);
}

group('search index cache');
{
  // The index is built once per array of passages; asking again must not rebuild it.
  const copy = P.en.slice();
  const t0 = performance.now();
  const a = searchPassages(copy, 'How long is delivery?');
  const cold = performance.now() - t0;
  let warm = Infinity;
  let b = a;
  for (let i = 0; i < 5; i++) {
    const t1 = performance.now();
    b = searchPassages(copy, 'How long is delivery?');
    warm = Math.min(warm, performance.now() - t1);
  }
  expect('a second search on the same passages is under 5 ms', warm < 5, `${warm.toFixed(2)} ms (first ${cold.toFixed(1)} ms)`);
  expect('the cache changes nothing about the answer', JSON.stringify(a.map((h) => [h.passage.id, h.score, h.coverage])) === JSON.stringify(b.map((h) => [h.passage.id, h.score, h.coverage])));
  const other = P.en.slice(0, 40);
  expect('a different array of passages has its own index (no stale answers)', searchPassages(other, 'How long is delivery?').every((h) => other.includes(h.passage)));
  const reordered = P.en.slice().reverse();
  expect('the same passages in another order give the same best hit', searchPassages(reordered, 'How long is delivery?')[0]?.passage.id === a[0]?.passage.id);
  // The cache is per question as well: many different questions must not grow it without bound or slow down.
  const t2 = performance.now();
  for (let i = 0; i < 200; i++) searchPassages(copy, `delivery question number ${i} about warranty ${i % 7}`);
  expect('200 different questions on one index stay fast (under 3 s)', performance.now() - t2 < 3000, `${(performance.now() - t2).toFixed(0)} ms`);
}

// ── 9. the per-language memo of passages ────────────────────────────────────

group('passage store');
{
  const docsOf = (l: KnowledgeLocale, tag: string): KnowledgeDoc[] => [
    doc('page:home', 'page', l, 'Home', '', `Q: How long is delivery? (${tag})\nA: Four weeks (${tag}).`),
    doc('page:about', 'page', l, 'About', '/about', `We make labelling machines (${tag}).`),
  ];
  let clock = 1_000;
  const source: Record<KnowledgeLocale, KnowledgeDoc[]> = { en: docsOf('en', 'v1'), ms: docsOf('ms', 'v1'), zh: docsOf('zh', 'v1') };
  let reads = 0;
  let builds = 0;
  let fail = false;
  const store = createPassageStore({
    getKnowledge: async (l) => {
      reads++;
      if (fail) throw new Error('site text unavailable');
      return source[l];
    },
    toPassages: (d) => {
      builds++;
      return toPassages(d);
    },
    now: () => clock,
    ttlMs: 60_000,
  });

  const run = async () => {
    const a1 = await store.getPassages('en');
    const a2 = await store.getPassages('en');
    expect('the same locale gives the same array while nothing changed', a1 === a2 && builds === 1, `builds ${builds}`);
    expect('the passages are built from the site text', a1.some((p) => p.id === 'page:home#faq-0' && p.locale === 'en'));

    clock += 59_000;
    expect('still the same array just inside the time limit', (await store.getPassages('en')) === a1 && builds === 1);

    clock += 2_000;
    const a3 = await store.getPassages('en');
    expect('a new array once the entry is older than the time limit', a3 !== a1 && builds === 2, `builds ${builds}`);
    expect('the new array is then kept', (await store.getPassages('en')) === a3 && builds === 2);

    const before = a3;
    source.en = docsOf('en', 'v2');
    const a4 = await store.getPassages('en');
    expect('a change in the site text gives a new array at once, without waiting for the time limit', a4 !== before && builds === 3 && a4.some((p) => /v2/.test(p.text) || /v2/.test(p.heading ?? '')), `builds ${builds}`);

    // A cache that serialises its values (Next's "use cache") hands back a new copy of the same documents every call.
    source.en = structuredClone(source.en);
    const a5 = await store.getPassages('en');
    expect('a fresh copy of the same text keeps the same array (the index cache survives a serialising cache)', a5 === a4 && builds === 3, `builds ${builds}`);
    source.en = structuredClone(source.en);
    expect('and again', (await store.getPassages('en')) === a4 && builds === 3);

    const ms = await store.getPassages('ms');
    const zh = await store.getPassages('zh');
    expect('two locales never share an array', ms !== a4 && zh !== a4 && ms !== zh);
    expect('each locale holds its own language', ms.every((p) => p.locale === 'ms') && zh.every((p) => p.locale === 'zh') && a4.every((p) => p.locale === 'en'));
    expect('a locale is built once, however many times it is asked', (await store.getPassages('ms')) === ms && (await store.getPassages('zh')) === zh);

    const together = await Promise.all([store.getPassages('en'), store.getPassages('en'), store.getPassages('en')]);
    expect('questions arriving together share one array', together[0] === together[1] && together[1] === together[2]);

    // The same text, but one character different, must not be mistaken for the same site.
    const one = source.ms[0];
    source.ms = [{ ...one, text: `${one.text}.` }, ...source.ms.slice(1)];
    expect('one added character is a change', (await store.getPassages('ms')) !== ms);

    fail = true;
    clock += 120_000;
    let threw = false;
    try {
      await store.getPassages('en');
    } catch {
      threw = true;
    }
    expect('when the site text cannot be read the error is passed on, not swallowed', threw);
    fail = false;
    const back = await store.getPassages('en');
    expect('and the store works again afterwards', Array.isArray(back) && back.length > 0);
    expect('the site text is read on every call (the store never hides a change from the cache beneath it)', reads >= 12, `reads ${reads}`);
  };
  storeRun = run();
}

// ── result ──────────────────────────────────────────────────────────────────

storeRun
  .catch((e) => {
    failures++;
    console.log(`FAIL  [passage store] the checks stopped: ${e instanceof Error ? e.message : String(e)}`);
  })
  .then(() => {
    console.log('');
    for (const [name, t] of groups) console.log(`${t.fail ? 'FAIL' : 'PASS'}  ${name}  ${t.pass}/${t.pass + t.fail}`);
    const total = [...groups.values()].reduce((n, t) => n + t.pass + t.fail, 0);
    console.log(failures ? `\n${failures} of ${total} check(s) failed` : `\nAll ${total} search checks passed`);
    process.exit(failures ? 1 : 0);
  });
