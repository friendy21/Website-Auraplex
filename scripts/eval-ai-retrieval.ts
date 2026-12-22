/**
 * Scores how well the website finds the right passage for the questions in
 * docs/ai-master-plan.md (section 6), in English, Malay and Chinese.
 *
 *   npm run eval:ai -- http://localhost:3000
 *
 * It reads the live site text from <base>/knowledge.json, so run it against a
 * running build (`npm run build && npm start`) or the deployed site. The AI model
 * is not involved: this measures only whether the right text is found and handed
 * to it, which is what decides whether the answer can be right.
 *
 *   found in top 3   the right passage is among the cards shown to the visitor
 *   ranked first     it is the very first result
 *   direct answer    the website could answer from its own FAQ without the model
 *                    (only allowed where the site really has the answer)
 *
 * "Hand-off" questions (price, speed, certificates) must never get a direct
 * answer: the site does not state those figures.
 */
import { cardsFromHits, directAnswer, searchPassages } from '../lib/site-search';
import { toPassages, type Passage } from '../lib/passages';
import type { KnowledgeDoc } from '../lib/knowledge';

type Loc = 'en' | 'ms' | 'zh';
type Case = {
  name: string;
  q: Record<Loc, string>;
  /** Matches the id of the passage (or page) that answers the question. */
  want?: RegExp;
  /** The site does not state the answer: no direct answer may be given. */
  handoff?: boolean;
  /** The FAQ answers this exactly, so a direct answer is expected. */
  direct?: boolean;
};

const CASES: Case[] = [
  { name: 'custom machine', want: /^page:home#faq-3$/, direct: true, q: { en: 'Can you build a custom machine?', ms: 'Boleh anda bina mesin tersuai?', zh: '你们可以定制机器吗？' } },
  { name: 'delivery time', want: /^page:home#faq-0$|^page:labelling#faq-3$/, direct: true, q: { en: 'How long is delivery?', ms: 'Berapa lama masa penghantaran?', zh: '交货期要多久？' } },
  { name: 'warranty', want: /^page:home#faq-2$/, direct: true, q: { en: 'What warranty do you give?', ms: 'Apakah waranti yang diberikan?', zh: '保修多久？' } },
  { name: 'installation and training', want: /^page:home#faq-1$|^page:services/, direct: true, q: { en: 'Do you install and train operators?', ms: 'Adakah anda menyediakan pemasangan dan latihan operator?', zh: '你们提供安装和操作员培训吗？' } },
  { name: 'export', want: /^page:home#faq-4$/, direct: true, q: { en: 'Do you ship outside Malaysia?', ms: 'Adakah anda hantar ke luar Malaysia?', zh: '你们可以出口到马来西亚以外吗？' } },
  { name: 'container sizes', want: /^page:home#faq-5$|^page:labelling#faq-2$/, direct: true, q: { en: 'What container sizes can the labellers handle?', ms: 'Apakah saiz bekas yang boleh dilabel?', zh: '可以贴标的容器尺寸是多少？' } },
  { name: 'round bottles', want: /^machine:/, q: { en: 'Which machine labels round bottles?', ms: 'Mesin mana yang melabel botol bulat?', zh: '哪台机器可以给圆瓶贴标？' } },
  { name: 'top of a box', want: /^machine:.*top/, q: { en: 'Which machine labels the top of a box?', ms: 'Mesin mana yang melabel bahagian atas kotak?', zh: '哪台机器可以给箱子顶部贴标？' } },
  { name: '3D printers', want: /^machine:ar\d+-3d-printer/, q: { en: 'Do you sell 3D printers?', ms: 'Adakah anda menjual pencetak 3D?', zh: '你们卖3D打印机吗？' } },
  { name: 'factory and hours', want: /^company#/, q: { en: 'Where is your factory and when are you open?', ms: 'Di mana kilang anda dan bila anda buka?', zh: '你们的工厂在哪里，什么时候营业？' } },
  { name: 'price of a machine', want: /^machine:flat-labelling-machine/, handoff: true, q: { en: 'What is the price of the flat labelling machine?', ms: 'Berapa harga mesin pelabel rata?', zh: '平面贴标机多少钱？' } },
  { name: 'speed per minute', handoff: true, q: { en: 'How many bottles per minute does it label?', ms: 'Berapa botol seminit yang boleh dilabel?', zh: '每分钟可以贴多少瓶？' } },
  { name: 'ISO 9001', handoff: true, q: { en: 'Is the machine ISO 9001 certified?', ms: 'Adakah mesin ini diperakui ISO 9001?', zh: '这台机器有 ISO 9001 认证吗？' } },
  { name: 'visit the factory', want: /^page:about|^company#|^page:contact/, q: { en: 'Can I visit the factory?', ms: 'Boleh saya melawat kilang?', zh: '我可以参观工厂吗？' } },
  { name: 'phone and email', want: /^company#/, q: { en: 'What is your phone number and email?', ms: 'Apakah nombor telefon dan e-mel anda?', zh: '你们的电话号码和邮箱是什么？' } },
  { name: 'how to reach you', want: /^company#/, q: { en: 'How can I reach you?', ms: 'Bagaimana saya boleh menghubungi anda?', zh: '怎么联系你们？' } },
  { name: 'internships', want: /^page:internship/, q: { en: 'Do you have internships?', ms: 'Adakah anda menawarkan latihan industri?', zh: '你们有实习机会吗？' } },
  { name: 'repair other brands', want: /^page:services/, q: { en: 'Can you repair a machine from another brand?', ms: 'Boleh anda membaiki mesin jenama lain?', zh: '你们可以维修其他品牌的机器吗？' } },
];

/** Questions the site cannot answer: nothing may be answered from the FAQ. */
const OFF_TOPIC: Record<Loc, string[]> = {
  en: ['Do you sell coffee machines?', 'Who is the CEO of Auraplex?', 'Can I get a discount on two machines?', 'What is the weather in Selangor?'],
  ms: ['Adakah anda menjual mesin kopi?', 'Siapa CEO Auraplex?', 'Boleh saya dapat diskaun untuk dua mesin?'],
  zh: ['你们卖咖啡机吗？', 'Auraplex 的 CEO 是谁？', '买两台可以打折吗？'],
};

async function main() {
  const base = (process.argv[2] ?? 'http://localhost:3000').replace(/\/$/, '');
  const passages: Record<Loc, Passage[]> = { en: [], ms: [], zh: [] };
  for (const l of Object.keys(passages) as Loc[]) {
    const res = await fetch(`${base}/knowledge.json?locale=${l}`);
    if (!res.ok) throw new Error(`${base}/knowledge.json?locale=${l} answered ${res.status}`);
    passages[l] = toPassages(((await res.json()) as { docs: KnowledgeDoc[] }).docs);
  }
  console.log(`passages: ${Object.entries(passages).map(([l, p]) => `${l} ${p.length}`).join(', ')}\n`);

  let found = 0;
  let first = 0;
  let wanted = 0;
  let directOk = 0;
  let directWanted = 0;
  let directWrong = 0;
  const rows: string[] = [];
  const answer = (l: Loc, q: string) => {
    const hits = searchPassages(passages[l], q);
    const cards = cardsFromHits(hits);
    const direct = directAnswer(hits);
    return { cards, direct, top: hits[0] };
  };

  for (const c of CASES) {
    for (const l of ['en', 'ms', 'zh'] as Loc[]) {
      const r = answer(l, c.q[l]);
      const ids = r.cards.map((h) => h.id);
      const at = c.want ? ids.findIndex((id) => c.want!.test(id)) : -1;
      if (c.want) {
        wanted++;
        if (at >= 0) found++;
        if (at === 0) first++;
      }
      let direct = '';
      if (r.direct) {
        const right = c.want?.test(r.direct.passage.id) === true;
        direct = right ? ' [direct ok]' : ' [DIRECT WRONG]';
        if (!right) directWrong++;
      } else if (c.direct) direct = ' [no direct]';
      if (c.direct) {
        directWanted++;
        if (r.direct && c.want?.test(r.direct.passage.id)) directOk++;
      }
      const mark = !c.want ? '·' : at === 0 ? '1' : at > 0 ? '2' : '✗';
      rows.push(`${mark} ${l} ${c.name.padEnd(26)} cov ${(r.top?.coverage ?? 0).toFixed(2)}${direct} ${ids.join(' | ').slice(0, 90)}`);
    }
  }
  for (const l of Object.keys(OFF_TOPIC) as Loc[]) {
    for (const q of OFF_TOPIC[l]) {
      const r = answer(l, q);
      if (r.direct) directWrong++;
      rows.push(`${r.direct ? 'DIRECT WRONG' : '·'} ${l} off-topic: ${q.padEnd(40)} cov ${(r.top?.coverage ?? 0).toFixed(2)} ${r.cards.map((h) => h.id).join(' | ').slice(0, 70)}`);
    }
  }
  console.log(rows.join('\n'));
  console.log(`\nfound in top 3: ${found}/${wanted}   ranked first: ${first}/${wanted}`);
  console.log(`direct FAQ answers: ${directOk}/${directWanted} where the FAQ has the answer;  wrong or unwanted direct answers: ${directWrong}`);
  if (directWrong > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
