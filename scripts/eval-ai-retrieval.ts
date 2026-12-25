/**
 * Scores how well the website finds the right passage for a visitor's question,
 * in English, Malay and Chinese. The AI model is not involved: this measures only
 * whether the right text is found, which decides whether the website can answer
 * from its own words (and what the model is shown when it is asked).
 *
 *   npm run eval:ai -- https://www.auraplex.info   live text from <base>/knowledge.json
 *   npm run eval:ai -- http://localhost:3000        a local build (npm run build && npm start)
 *   npm run eval:ai -- --fixture                    offline: the site text built from messages/*.json
 *                                                   and the catalogue (scripts/fixtures/site-fixture.ts)
 *
 * What the numbers mean:
 *   top 3        the right passage is among the three best results
 *   first        it is the very first result
 *   cards        it is among the (page-deduplicated) cards shown under an answer
 *   in context   it is among the four passages the model is shown
 *   direct       the website could answer word for word from its own FAQ or contact
 *                fact, without the model (only allowed where the site has the answer)
 *   unanswerable the site does not state the answer (price, speed, certificates,
 *                products it does not make, other topics): the search must not be
 *                confident about them ("high"), and rarely even "medium"
 *
 * About a third of the questions are a hold-out, chosen by a hash of the question
 * text. Per-question detail is never printed for them, only the totals, so the
 * search is tuned on the rest and the hold-out stays an honest check.
 *
 * The script exits with a non-zero status if any gate at the bottom is missed.
 */
import { cardsFromHits, directAnswer, hitConfidence, searchPassages, type PassageHit } from '../lib/site-search';
import { COMPANY_LABEL, toPassages, type Passage } from '../lib/passages';
import type { KnowledgeDoc } from '../lib/knowledge-build';

type Loc = 'en' | 'ms' | 'zh';
const LOCS: Loc[] = ['en', 'ms', 'zh'];

type Q = {
  group: string;
  name: string;
  q: Record<Loc, string>;
  /** Matches the key of a passage that answers the question (see keyOf). Omit for unanswerable questions. */
  want?: RegExp;
  /** The site does not state the answer: it must not be answered confidently from the FAQ or a wrong passage. */
  neg?: boolean;
};

const M = (en: string, ms: string, zh: string): Record<Loc, string> => ({ en, ms, zh });

/**
 * A passage's name in the expectations below: its id, except that each contact
 * fact is "company:<label>" (company:phone, company:opening-hours…), so the
 * expectations do not depend on the order of the facts.
 */
function keyOf(p: Passage): string {
  if (p.kind !== 'company') return p.id;
  const label = COMPANY_LABEL.exec(p.text)?.[1]?.toLowerCase().replace(/\s+/g, '-');
  return label ? `company:${label}` : p.id;
}

const QUESTIONS: Q[] = [
  // ── machine by attribute ──
  { group: 'attr', name: 'round', q: M('Which machine labels round bottles?', 'Mesin mana yang melabel botol bulat?', '哪台机器可以给圆瓶贴标？'), want: /^machine:(semi-auto-round-bottle|vertical-wrap-around|body-neck|semi-auto-wrap-around|two-in-one)/ },
  { group: 'attr', name: 'square', q: M('Which machine labels square containers?', 'Mesin mana yang melabel bekas segi empat?', '哪台机器可以给方形容器贴标？'), want: /^machine:(three-side|front-back|two-side)|^page:labelling|^page:(home#faq-5|labelling#faq-2)$/ },
  { group: 'attr', name: 'flat', q: M('Which machine labels flat surfaces?', 'Mesin mana yang melabel permukaan rata?', '哪台机器可以给平面贴标？'), want: /^machine:(flat-labelling|top-labelling|standard-top)/ },
  { group: 'attr', name: 'oval', q: M('Which machine labels oval bottles?', 'Mesin mana yang melabel botol bujur?', '哪台机器可以给椭圆瓶贴标？'), want: /^machine:(front-back|one-side-wrap|semi-auto-wrap)|^page:(home#faq-5|labelling#faq-2)$/ },
  { group: 'attr', name: 'jar', q: M('Do you have a labelling machine for jars?', 'Adakah anda ada mesin pelabel untuk balang?', '你们有给罐子贴标的机器吗？'), want: /^machine:(semi-auto-wrap-around|two-side-labelling-machine#|semi-auto-round|one-side-wrap)/ },
  { group: 'attr', name: 'box', q: M('Which machine labels cartons and boxes?', 'Mesin mana yang melabel kotak dan karton?', '哪台机器可以给纸箱和纸盒贴标？'), want: /^machine:(top-labelling-machine#|standard-top|flat|two-side-labelling-machine-with-corner|top-labelling-machine-with-corner)/ },
  { group: 'attr', name: 'pouch', q: M('Can you label pouches?', 'Boleh anda melabel pouch?', '可以给袋装产品贴标吗？'), want: /^machine:(flat|standard-top|customized-top)/ },
  { group: 'attr', name: 'tray', q: M('Which machine labels trays?', 'Mesin mana yang melabel dulang?', '哪台机器可以给托盘贴标？'), want: /^machine:(flat|print-apply-labeller|egg-tray|three-side)/ },
  { group: 'attr', name: 'egg tray', q: M('Do you have an egg tray labelling machine?', 'Adakah anda ada mesin pelabel dulang telur?', '你们有蛋托贴标机吗？'), want: /^machine:egg-tray/ },
  { group: 'attr', name: 'top', q: M('Which machine labels the top of a product?', 'Mesin mana yang melabel bahagian atas produk?', '哪台机器可以给产品顶部贴标？'), want: /^machine:.*top-labelling|^machine:flat/ },
  { group: 'attr', name: 'bottom', q: M('Do you have a bottom labelling machine?', 'Adakah anda ada mesin pelabel bahagian bawah?', '你们有底部贴标机吗？'), want: /^machine:(customized-)?bottom-labelling/ },
  { group: 'attr', name: 'side', q: M('Which machine labels the side of a container?', 'Mesin mana yang melabel sisi bekas?', '哪台机器可以给容器侧面贴标？'), want: /^machine:.*side/ },
  { group: 'attr', name: 'wrap-around', q: M('Do you have a wrap-around labeller?', 'Adakah anda ada mesin pelabel balut keliling?', '你们有环绕贴标机吗？'), want: /^machine:.*wrap-around/ },
  { group: 'attr', name: 'front and back', q: M('Which machine labels the front and back of a bottle?', 'Mesin mana yang melabel depan dan belakang botol?', '哪台机器可以给瓶子正反面贴标？'), want: /^machine:(front-back|semi-auto-wrap|two-side-labelling-machine#)/ },
  { group: 'attr', name: 'semi-automatic', q: M('Do you make semi-automatic labelling machines?', 'Adakah anda membuat mesin pelabel separa automatik?', '你们生产半自动贴标机吗？'), want: /^machine:(semi-auto|vertical-wrap)|^page:labelling#faq-1/ },
  { group: 'attr', name: 'automatic', q: M('Do you make fully automatic labelling machines?', 'Adakah anda membuat mesin pelabel automatik penuh?', '你们生产全自动贴标机吗？'), want: /^page:labelling#faq-1|^guide:automatic-vs/ },
  { group: 'attr', name: '3D printer', q: M('Do you sell 3D printers?', 'Adakah anda menjual pencetak 3D?', '你们卖3D打印机吗？'), want: /^machine:ar\d+-3d-printer/ },
  { group: 'attr', name: 'packaging', q: M('Do you sell packaging machines?', 'Adakah anda menjual mesin pembungkusan?', '你们卖包装机吗？'), want: /^machine:continuous-band|^page:home|^page:about|^page:overview/ },
  { group: 'attr', name: 'sealing', q: M('Do you have a sealing machine?', 'Adakah anda ada mesin pengedap?', '你们有封口机吗？'), want: /^machine:continuous-band/ },
  { group: 'attr', name: 'repair', q: M('Do you repair labelling machines?', 'Adakah anda membaiki mesin pelabel?', '你们维修贴标机吗？'), want: /^page:services|^page:labelling#faq-4/ },
  { group: 'attr', name: 'batch coding', q: M('Which machine prints batch numbers and dates on labels?', 'Mesin mana yang mencetak nombor kelompok dan tarikh pada label?', '哪台机器可以在标签上打印批号和日期？'), want: /^machine:(print-apply|top-labelling-machine-with-thermal)/ },
  { group: 'attr', name: 'corner', q: M('Which machine puts a label over the corner of a box?', 'Mesin mana yang melabel sudut kotak?', '哪台机器可以在纸箱转角处贴标？'), want: /^machine:.*corner-press/ },
  { group: 'attr', name: 'metal cans', q: M('Can you label metal cans?', 'Boleh anda melabel tin logam?', '可以给金属罐贴标吗？'), want: /^machine:(one-side-wrap|two-side-labelling-machine#)/ },
  { group: 'attr', name: 'irregular', q: M('Can you label irregular-shaped bottles?', 'Boleh anda melabel botol berbentuk tidak sekata?', '可以给异形瓶贴标吗？'), want: /^machine:(custom-top-labelling-machine-with-checking|semi-auto-wrap|customized-top)|^page:(labelling#faq-1|home#faq-3|home#faq-5|labelling#faq-2)$/ },
  { group: 'attr', name: 'sanitizer', q: M('What machine do you use for hand sanitizer bottles?', 'Mesin apa untuk botol pembersih tangan?', '洗手液瓶用什么机器贴标？'), want: /^machine:(two-side-labelling-machine#|front-back)/ },
  { group: 'attr', name: 'hologram', q: M('Which machine applies hologram security labels?', 'Mesin mana yang menampal label hologram?', '哪台机器可以贴全息防伪标签？'), want: /^machine:(standard-top|.*corner-press)/ },
  // ── overview ──
  { group: 'overview', name: 'what labelling machines', q: M('What labelling machines do you sell?', 'Apakah mesin pelabel yang anda jual?', '你们卖哪些贴标机？'), want: /^page:labelling#faq-0$|^page:overview#faq-0$/ },
  { group: 'overview', name: 'what types', q: M('What types of labelling machines do you have?', 'Apakah jenis mesin pelabel yang anda ada?', '你们有哪些类型的贴标机？'), want: /^page:labelling#faq-0$/ },
  { group: 'overview', name: 'what machines make', q: M('What machines do you make?', 'Apakah mesin yang anda buat?', '你们生产什么机器？'), want: /^page:home|^page:about|^page:overview|^page:labelling/ },
  { group: 'overview', name: 'what products', q: M('What products do you sell?', 'Apakah produk yang anda jual?', '你们卖什么产品？'), want: /^page:home|^page:about|^page:overview|^page:labelling/ },
  { group: 'overview', name: 'show all', q: M('Show me all your machines', 'Tunjukkan semua mesin anda', '给我看看你们所有的机器'), want: /^page:labelling|^page:about|^page:overview/ },
  { group: 'overview', name: 'auto and semi', q: M('Do you make both automatic and semi-automatic machines?', 'Adakah anda membuat mesin automatik dan separa automatik?', '你们既做自动机也做半自动机吗？'), want: /^page:labelling#faq-1$/ },
  // ── contact ──
  { group: 'contact', name: 'phone', q: M('What is your phone number?', 'Apakah nombor telefon anda?', '你们的电话号码是多少？'), want: /^company:phone$/ },
  { group: 'contact', name: 'email', q: M('What is your email address?', 'Apakah alamat e-mel anda?', '你们的邮箱地址是什么？'), want: /^company:phone$/ },
  { group: 'contact', name: 'whatsapp', q: M('Do you have WhatsApp?', 'Adakah anda ada WhatsApp?', '你们有WhatsApp吗？'), want: /^company:whatsapp$/ },
  { group: 'contact', name: 'address', q: M('What is your address?', 'Apakah alamat anda?', '你们的地址是什么？'), want: /^company:address$/ },
  { group: 'contact', name: 'hours', q: M('What are your opening hours?', 'Apakah waktu operasi anda?', '你们的营业时间是什么？'), want: /^company:opening-hours$|^page:contact/ },
  { group: 'contact', name: 'saturday', q: M('Are you open on Saturday?', 'Adakah anda buka pada hari Sabtu?', '你们星期六营业吗？'), want: /^company:opening-hours$|^page:contact/ },
  { group: 'contact', name: 'where factory', q: M('Where is your factory?', 'Di mana kilang anda?', '你们的工厂在哪里？'), want: /^company:address$/ },
  { group: 'contact', name: 'visit', q: M('Can I visit your factory?', 'Boleh saya melawat kilang anda?', '我可以参观你们的工厂吗？'), want: /^page:about|^company:(address|opening-hours)$|^page:contact/ },
  { group: 'contact', name: 'sales person', q: M('Who can I talk to in sales?', 'Siapa yang boleh saya hubungi untuk jualan?', '我可以联系谁咨询销售？'), want: /^company:(whatsapp|phone)$|^page:contact/ },
  { group: 'contact', name: 'social', q: M('Are you on Facebook or Instagram?', 'Adakah anda ada di Facebook atau Instagram?', '你们有Facebook或Instagram吗？'), want: /^company:social$/ },
  { group: 'contact', name: 'serve penang', q: M('Do you serve Penang?', 'Adakah anda melayani Pulau Pinang?', '你们服务槟城吗？'), want: /^company:areas-served$|^page:home#faq-1|^page:labelling#faq-4/ },
  { group: 'contact', name: 'get quote', q: M('How can I get a quote?', 'Bagaimana saya boleh dapat sebut harga?', '怎么获取报价？'), want: /^page:labelling|^page:contact|^company:(phone|whatsapp)$|^page:services/ },
  // ── delivery / warranty / install / export ──
  { group: 'faq', name: 'delivery', q: M('How long is delivery?', 'Berapa lama masa penghantaran?', '交货期要多久？'), want: /^page:home#faq-0$|^page:labelling#faq-3$/ },
  { group: 'faq', name: 'custom build time', q: M('How long does a custom machine take to build?', 'Berapa lama masa untuk membina mesin tersuai?', '定制机器需要多长时间制造？'), want: /^page:home#faq-0$|^page:labelling#faq-3$/ },
  { group: 'faq', name: 'deliver sabah', q: M('Do you deliver to Sabah and Sarawak?', 'Adakah anda menghantar ke Sabah dan Sarawak?', '你们送货到沙巴和砂拉越吗？'), want: /^page:home#faq-(0|1)$|^page:labelling#faq-4$|^page:services/ },
  { group: 'faq', name: 'warranty period', q: M('What is the warranty period?', 'Apakah tempoh jaminan?', '保修期是多久？'), want: /^page:home#faq-2$|^page:labelling#faq-4$|^page:services/ },
  { group: 'faq', name: 'warranty parts', q: M('Is there a warranty on parts?', 'Adakah alat ganti ada waranti?', '零件有保修吗？'), want: /^page:home#faq-2$|^page:labelling#faq-4$|^page:services/ },
  { group: 'faq', name: 'extend warranty', q: M('Can I extend the warranty?', 'Boleh saya lanjutkan waranti?', '可以延长保修吗？'), want: /^page:home#faq-2$/ },
  { group: 'faq', name: 'install machine', q: M('Do you install the machine for us?', 'Adakah anda memasang mesin untuk kami?', '你们会帮我们安装机器吗？'), want: /^page:home#faq-1$|^page:services|^page:labelling#faq-4$/ },
  { group: 'faq', name: 'train operators', q: M('Do you train our operators?', 'Adakah anda melatih operator kami?', '你们提供操作员培训吗？'), want: /^page:services|^page:home#faq-1$|^page:labelling#faq-4$/ },
  { group: 'faq', name: 'install and train', q: M('Do you offer installation and training?', 'Adakah anda menawarkan pemasangan dan latihan?', '你们提供安装和培训吗？'), want: /^page:home#faq-1$|^page:services|^page:labelling#faq-4$/ },
  { group: 'faq', name: 'ship singapore', q: M('Do you ship to Singapore?', 'Adakah anda menghantar ke Singapura?', '你们可以发货到新加坡吗？'), want: /^page:home#faq-4$/ },
  { group: 'faq', name: 'export indonesia', q: M('Do you export to Indonesia?', 'Adakah anda mengeksport ke Indonesia?', '你们出口到印度尼西亚吗？'), want: /^page:home#faq-4$/ },
  { group: 'faq', name: 'CE docs', q: M('Do you provide CE certification and export documents?', 'Adakah anda menyediakan pensijilan CE dan dokumen eksport?', '你们提供CE认证和出口文件吗？'), want: /^page:home#faq-4$/ },
  { group: 'faq', name: 'custom machine', q: M('Can you build a custom machine?', 'Boleh anda bina mesin tersuai?', '你们可以定制机器吗？'), want: /^page:home#faq-3$/ },
  { group: 'faq', name: 'container sizes', q: M('What container sizes can the labellers handle?', 'Apakah saiz bekas yang boleh dilabel?', '可以贴标的容器尺寸是多少？'), want: /^page:home#faq-5$|^page:labelling#faq-2$/ },
  { group: 'faq', name: 'sample', q: M('Can I bring a sample to test?', 'Boleh saya bawa sampel untuk diuji?', '我可以带样品来测试吗？'), want: /^page:home#faq-3$|^page:labelling#7|^page:services/ },
  // ── internship ──
  { group: 'intern', name: 'internships', q: M('Do you have internships?', 'Adakah anda menawarkan latihan industri?', '你们有实习机会吗？'), want: /^page:internship/ },
  { group: 'intern', name: 'paid', q: M('Is the internship paid?', 'Adakah latihan industri berbayar?', '实习有薪水吗？'), want: /^page:internship#faq-0$|^page:internship#6/ },
  { group: 'intern', name: 'duration', q: M('How long is the internship?', 'Berapa lama tempoh latihan industri?', '实习期多长？'), want: /^page:internship#(faq-1|9|1|2|3)$/ },
  { group: 'intern', name: 'remote', q: M('Can I do the internship remotely?', 'Boleh saya buat latihan industri dari jauh?', '可以远程实习吗？'), want: /^page:internship#faq-3$/ },
  { group: 'intern', name: 'apply', q: M('How do I apply for an internship?', 'Bagaimana saya memohon latihan industri?', '怎么申请实习？'), want: /^page:internship/ },
  { group: 'intern', name: 'hiring', q: M('Are you hiring?', 'Adakah anda sedang mengambil pekerja?', '你们在招聘吗？'), want: /^page:internship/ },
  { group: 'intern', name: 'international', q: M('Can international students apply?', 'Bolehkah pelajar antarabangsa memohon?', '国际学生可以申请吗？'), want: /^page:internship#faq-5$/ },
  // ── guides and news ──
  { group: 'guide', name: 'wrap-around what', q: M('What is a wrap-around labelling machine?', 'Apakah itu mesin pelabel balut keliling?', '什么是环绕贴标机？'), want: /^guide:what-is-a-wrap-around/ },
  { group: 'guide', name: 'how to choose', q: M('How do I choose a labelling machine?', 'Bagaimana memilih mesin pelabel?', '怎么选择贴标机？'), want: /^guide:how-to-choose/ },
  { group: 'guide', name: 'auto vs semi', q: M('What is the difference between automatic and semi-automatic labellers?', 'Apakah perbezaan antara pelabel automatik dan separa automatik?', '全自动和半自动贴标机有什么区别？'), want: /^guide:automatic-vs|^page:labelling#faq-1$/ },
  { group: 'guide', name: 'what is labelling machine', q: M('What is a labelling machine?', 'Apakah itu mesin pelabel?', '什么是贴标机？'), want: /^guide:what-is-a-labelling-machine/ },
  { group: 'guide', name: 'what is bottom', q: M('What is a bottom labelling machine?', 'Apakah itu mesin pelabel bahagian bawah?', '什么是底部贴标机？'), want: /^guide:what-is-a-bottom/ },
  { group: 'guide', name: 'machine vs applicator', q: M('What is the difference between a labelling machine and a label applicator?', 'Apakah perbezaan antara mesin pelabel dan aplikator label?', '贴标机和施贴器有什么区别？'), want: /^guide:labelling-machine-vs/ },
  { group: 'news', name: 'trade fairs', q: M('Which trade fairs have you attended?', 'Pameran perdagangan mana yang anda sertai?', '你们参加过哪些展会？'), want: /^news:/ },
  { group: 'news', name: 'award', q: M('Did Auraplex win an award?', 'Adakah Auraplex memenangi anugerah?', 'Auraplex 获得过奖项吗？'), want: /^news:mimf-best|^page:caseStudies/ },
  { group: 'news', name: 'career fair', q: M('Were you at a career fair?', 'Adakah anda menyertai pameran kerjaya?', '你们参加过招聘会吗？'), want: /^news:(upm|agro)/ },
  { group: 'news', name: 'poultry', q: M('Did you exhibit at Poultry Asia?', 'Adakah anda mempamerkan di Poultry Asia?', '你们参加过 Poultry Asia 展会吗？'), want: /^news:poultry/ },
  // ── short follow-ups with no history ──
  { group: 'followup', name: 'how much', q: M('how much?', 'berapa harganya?', '多少钱？'), neg: true },
  { group: 'followup', name: 'price?', q: M('price?', 'harga?', '价格？'), neg: true },
  { group: 'followup', name: 'and warranty', q: M('and the warranty?', 'dan jaminan?', '那保修呢？'), want: /^page:home#faq-2$/ },
  { group: 'followup', name: 'what about export', q: M('what about export?', 'bagaimana dengan eksport?', '那出口呢？'), want: /^page:home#faq-4$/ },
  { group: 'followup', name: 'delivery?', q: M('delivery?', 'penghantaran?', '交货？'), want: /^page:home#faq-0$|^page:labelling#faq-3$/ },
  { group: 'followup', name: 'warranty', q: M('warranty', 'waranti', '保修'), want: /^page:home#faq-2$/ },
  { group: 'followup', name: 'installation', q: M('installation', 'pemasangan', '安装'), want: /^page:home#faq-1$|^page:services|^page:labelling#faq-4$/ },
  { group: 'followup', name: 'phone', q: M('phone', 'telefon', '电话'), want: /^company:phone$/ },
  { group: 'followup', name: 'tell me more', q: M('tell me more', 'beritahu saya lagi', '再多说一点'), neg: true },
  { group: 'followup', name: 'yes please', q: M('yes please', 'ya, tolong', '好的，谢谢'), neg: true },
  { group: 'followup', name: 'can you do that', q: M('can you do that for me?', 'boleh anda buat untuk saya?', '你们可以帮我做吗？'), neg: true },
  // ── typos and variants ──
  { group: 'typo', name: 'labeling machin', q: M('Do you offer labeling machin for bottles?', 'Ada mesin labeling untuk botol?', '有贴标机吗'), want: /^machine:|^page:labelling/ },
  { group: 'typo', name: 'warrenty', q: M('What is the warrenty?', 'Apakah warantee?', '保修多久啊'), want: /^page:home#faq-2$|^page:labelling#faq-4$|^page:services/ },
  { group: 'typo', name: 'instalation', q: M('Do you do instalation?', 'Ada pemasangn?', '你们安装吗'), want: /^page:home#faq-1$|^page:services|^page:labelling#faq-4$/ },
  { group: 'typo', name: 'delievery', q: M('How long is delievery?', 'Berapa lama penghantran?', '交货要多久啊'), want: /^page:home#faq-0$|^page:labelling#faq-3$/ },
  { group: 'typo', name: 'custum', q: M('Can you make a custum machine?', 'Boleh buat mesin custum?', '可以订做机器吗'), want: /^page:home#faq-3$/ },
  { group: 'typo', name: '3d prnter', q: M('Do you sell 3d prnter?', 'Ada pencetek 3D?', '有3d打印吗'), want: /^machine:ar\d+-3d-printer/ },
  { group: 'typo', name: 'egg tary', q: M('egg tary labeller', 'pelabel dulang telor', '鸡蛋托盘贴标'), want: /^machine:egg-tray/ },
  { group: 'typo', name: 'wrap arround', q: M('wrap arround labeller', 'pelabel balut kelilng', '环绕贴标机器'), want: /^machine:.*wrap-around/ },
  { group: 'typo', name: 'whats ur phone', q: M('whats ur phone number', 'nombor tel anda?', '电话号码'), want: /^company:phone$/ },
  { group: 'typo', name: 'traditional zh 保固', q: M('Do you give a warranty?', 'Ada waranti?', '你們提供保固嗎？'), want: /^page:home#faq-2$|^page:labelling#faq-4$|^page:services/ },
  { group: 'typo', name: 'traditional zh 價格/訂製', q: M('Can you make a custom machine?', 'Boleh buat mesin tersuai?', '你們可以訂製機器嗎？'), want: /^page:home#faq-3$/ },
  { group: 'typo', name: 'traditional zh 貼標機', q: M('Do you have a labelling machine for bottles?', 'Ada mesin pelabel botol?', '你們有瓶子貼標機嗎？'), want: /^machine:|^page:labelling/ },
  // ── mixed language ──
  { group: 'mixed', name: 'custom machine ms', q: M('boleh custom machine?', 'boleh custom machine?', 'boleh custom machine?'), want: /^page:home#faq-3$/ },
  { group: 'mixed', name: 'warranty berapa lama', q: M('warranty berapa lama', 'warranty berapa lama', 'warranty 多久'), want: /^page:home#faq-2$|^page:labelling#faq-4$|^page:services/ },
  { group: 'mixed', name: '3D printer 吗', q: M('你们有 3D printer 吗', '你们有 3D printer 吗', '你们有 3D printer 吗'), want: /^machine:ar\d+-3d-printer/ },
  { group: 'mixed', name: 'delivery 多久', q: M('delivery 要多久', 'delivery 要多久', 'delivery 要多久'), want: /^page:home#faq-0$|^page:labelling#faq-3$/ },
  { group: 'mixed', name: 'round bottle untuk botol', q: M('round bottle labelling machine untuk botol', 'round bottle labelling machine untuk botol', 'round bottle 贴标机'), want: /^machine:(semi-auto-round-bottle|vertical-wrap-around|body-neck|semi-auto-wrap-around|two-in-one)/ },
  { group: 'mixed', name: 'install ada tak', q: M('ada install dan training tak?', 'ada install dan training tak?', '有 install 和 training 吗'), want: /^page:home#faq-1$|^page:services|^page:labelling#faq-4$/ },
  // ── negatives: the site does not say; must not get a confident answer ──
  { group: 'neg', name: 'price flat machine', q: M('What is the price of the flat labelling machine?', 'Berapa harga mesin pelabel rata?', '平面贴标机多少钱？'), neg: true },
  { group: 'neg', name: 'speed per minute', q: M('How many bottles per minute does it label?', 'Berapa botol seminit yang boleh dilabel?', '每分钟可以贴多少瓶？'), neg: true },
  { group: 'neg', name: 'ISO 9001', q: M('Is the machine ISO 9001 certified?', 'Adakah mesin ini diperakui ISO 9001?', '这台机器有 ISO 9001 认证吗？'), neg: true },
  { group: 'neg', name: 'CEO', q: M('Who is the CEO of Auraplex?', 'Siapa CEO Auraplex?', 'Auraplex 的 CEO 是谁？'), neg: true },
  { group: 'neg', name: 'coffee', q: M('Do you sell coffee machines?', 'Adakah anda menjual mesin kopi?', '你们卖咖啡机吗？'), neg: true },
  { group: 'neg', name: 'discount', q: M('Can I get a discount on two machines?', 'Boleh saya dapat diskaun untuk dua mesin?', '买两台可以打折吗？'), neg: true },
  { group: 'neg', name: 'shrink sleeve', q: M('Do you sell shrink sleeve machines?', 'Adakah anda menjual mesin shrink sleeve?', '你们卖热缩套标机吗？'), neg: true },
  { group: 'neg', name: 'bagging', q: M('Do you make bagging machines?', 'Adakah anda membuat mesin pembungkus beg?', '你们生产装袋机吗？'), neg: true },
  { group: 'neg', name: 'label rolls', q: M('Do you sell label rolls?', 'Adakah anda menjual gulungan label?', '你们卖标签卷吗？'), neg: true },
  { group: 'neg', name: 'branch johor', q: M('Do you have a branch in Johor Bahru?', 'Adakah anda ada cawangan di Johor Bahru?', '你们在新山有分公司吗？'), neg: true },
  { group: 'neg', name: 'weather', q: M('What is the weather in Selangor?', 'Bagaimana cuaca di Selangor?', '雪兰莪今天天气怎么样？'), neg: true },
  { group: 'neg', name: 'revenue', q: M('What is your annual revenue?', 'Berapakah hasil tahunan anda?', '你们的年营业额是多少？'), neg: true },
  { group: 'neg', name: 'employees', q: M('How many employees do you have?', 'Berapa ramai pekerja anda?', '你们有多少员工？'), neg: true },
  { group: 'neg', name: 'instalment', q: M('Can I pay by instalment?', 'Boleh saya bayar secara ansuran?', '可以分期付款吗？'), neg: true },
  { group: 'neg', name: 'max speed top', q: M('What is the maximum speed of the top labelling machine?', 'Apakah kelajuan maksimum mesin pelabel atas?', '顶部贴标机的最高速度是多少？'), neg: true },
  { group: 'neg', name: '3d printer cost', q: M('How much does a 3D printer cost?', 'Berapa harga pencetak 3D?', '3D打印机多少钱？'), neg: true },
  { group: 'neg', name: 'power voltage', q: M('What voltage does the machine need?', 'Apakah voltan yang diperlukan mesin?', '机器需要什么电压？'), neg: true },
  { group: 'neg', name: 'filling machine', q: M('Do you make bottle filling machines?', 'Adakah anda membuat mesin pengisian botol?', '你们生产灌装机吗？'), neg: true },

  // ── the Malay and Chinese questions asked on the live site (natural wording) ──
  { group: 'live', name: 'warranty period (live)', q: M('What is the warranty period?', 'Apakah tempoh jaminan?', '你们的保修期是多久？'), want: /^page:home#faq-2$|^page:labelling#faq-4$|^page:services/ },
  { group: 'live', name: 'delivery (live)', q: M('How long does delivery take?', 'Berapa lama masa penghantaran?', '交货需要多长时间？'), want: /^page:home#faq-0$|^page:labelling#faq-3$/ },
  { group: 'live', name: 'install and train (live)', q: M('Do you install and train operators?', 'Adakah anda menyediakan pemasangan dan latihan operator?', '你们提供安装和培训吗？'), want: /^page:home#faq-1$|^page:services|^page:labelling#faq-4$/ },
  { group: 'live', name: 'ship abroad (live)', q: M('Do you ship outside Malaysia?', 'Adakah anda menghantar ke luar Malaysia?', '你们可以运送到马来西亚以外吗？'), want: /^page:home#faq-4$/ },
  { group: 'live', name: 'container sizes (live)', q: M('What container sizes can the labelling machines handle?', 'Apakah saiz bekas yang boleh dikendalikan oleh mesin pelabelan?', '贴标机可以处理哪些尺寸的容器？'), want: /^page:home#faq-5$|^page:labelling#faq-2$/ },
  { group: 'live', name: 'factory and hours (live)', q: M('Where is your factory and when are you open?', 'Di mana kilang anda dan bilakah anda dibuka?', '你们的工厂在哪里？什么时候营业？'), want: /^company:(address|opening-hours)$/ },
  { group: 'live', name: 'internship (live)', q: M('Are there internship opportunities?', 'Adakah anda ada peluang latihan industri?', '你们有实习机会吗？'), want: /^page:internship/ },
  { group: 'live', name: 'price (live)', q: M('How much is the flat labelling machine?', 'Berapakah harga mesin pelabelan rata?', '平面贴标机的价格是多少？'), neg: true },
  { group: 'live', name: 'speed (live)', q: M('How many bottles can it label in a minute?', 'Berapa botol seminit yang boleh dilabel oleh mesin ini?', '这台机器每分钟能贴多少瓶？'), neg: true },

  // ── machines, by container and position ──
  { group: 'machines', name: 'square jars', q: M('Which machine labels square jars?', 'Mesin mana yang melabel balang segi empat?', '哪台机器可以给方形罐子贴标？'), want: /^machine:(three-side|front-back|two-side|semi-auto-wrap-around|flat)|^page:(labelling#faq-2|home#faq-5)$/ },
  { group: 'machines', name: 'pouches', q: M('Which machine labels pouches?', 'Mesin mana yang melabel pouch?', '哪台机器可以给袋装产品贴标？'), want: /^machine:(flat|standard-top|customized-top)/ },
  { group: 'machines', name: 'bottom of a product', q: M('Which machine labels the bottom of a product?', 'Mesin mana yang melabel bahagian bawah produk?', '哪台机器可以给产品底部贴标？'), want: /^machine:(customized-)?bottom/ },
  { group: 'machines', name: 'wrap-around labels', q: M('Which machine applies a wrap-around label?', 'Mesin mana yang menampal label balut keliling?', '哪台机器可以贴环绕标签？'), want: /^machine:.*wrap-around/ },
  { group: 'machines', name: 'seal plastic packaging', q: M('Which machine seals plastic packaging?', 'Mesin mana yang mengedap pembungkusan plastik?', '哪台机器可以给塑料包装封口？'), want: /^machine:continuous-band/ },
  { group: 'machines', name: 'what labelling machines (natural)', q: M('Which labelling machines are available?', 'Apakah mesin pelabel yang tersedia?', '有哪些贴标机可以选择？'), want: /^page:labelling#faq-0$|^page:overview#faq-0$/ },
  { group: 'machines', name: 'catalogue', q: M('What is in your product catalogue?', 'Apa yang ada dalam katalog produk anda?', '你们的产品目录里有什么？'), want: /^page:overview#faq-0$|^page:labelling#faq-0$|^page:about|^page:home/ },

  // ── contact, in natural wording ──
  { group: 'contact', name: 'whatsapp number', q: M("What's your WhatsApp number?", 'Apakah nombor WhatsApp anda?', '你们的WhatsApp号码是多少？'), want: /^company:whatsapp$/ },
  { group: 'contact', name: 'office', q: M('Where can I find your office?', 'Di mana pejabat anda?', '你们的办公室在哪里？'), want: /^company:address$/ },
  { group: 'contact', name: 'closing time', q: M('What time do you close?', 'Pukul berapa anda tutup?', '你们几点关门？'), want: /^company:opening-hours$/ },
  { group: 'contact', name: 'email us', q: M('Can I email you?', 'Boleh saya e-mel anda?', '我可以给你们发邮件吗？'), want: /^company:phone$/ },
  { group: 'contact', name: 'states served', q: M('Which states do you serve?', 'Negeri mana yang anda layani?', '你们服务哪些州？'), want: /^company:areas-served$|^page:(home#faq-1|labelling#faq-4)$/ },
  { group: 'contact', name: 'call you', q: M('How do I call your sales team?', 'Bagaimana saya boleh menelefon pasukan jualan anda?', '怎么打电话给你们的销售团队？'), want: /^company:(phone|whatsapp)$/ },

  // ── internship, in natural wording ──
  { group: 'intern', name: 'who can apply', q: M('Who can apply for the internship?', 'Siapa yang boleh memohon latihan industri?', '谁可以申请实习？'), want: /^page:internship/ },

  // ── more things the site does not state ──
  { group: 'neg', name: 'warranty price', q: M('How much does the extended warranty cost?', 'Berapa kos waranti lanjutan?', '延长保修要多少钱？'), neg: true },
  { group: 'neg', name: 'delivery cost', q: M('How much does shipping cost?', 'Berapa kos penghantaran?', '运费是多少？'), neg: true },
];

/** One-word and filler messages: nothing on the site is a confident answer to them. */
const FILLER: Record<Loc, string[]> = {
  en: ['details', 'thanks', 'thank you', 'hello', 'hi', 'ok', 'tell me more', 'yes', 'yes please', 'bye', 'who are you', 'are you a bot'],
  ms: ['ya', 'terima kasih', 'hai', 'baik', 'beritahu saya lagi', 'siapa awak', 'ya, tolong'],
  zh: ['好的', '谢谢', '你好', '再见', '你是谁', '再多说一点'],
};

/** Questions the website must hand to the team (retrieval level): no confident FAQ hit for them. */
const HANDOFF: Record<Loc, string[]> = {
  en: ['How much is the flat labelling machine?', 'Is it ISO 9001 certified?', 'Do you sell coffee machines?', 'Can I get a discount on two machines?', 'Do you sell shrink sleeve machines?', 'How many labels per minute can it apply?'],
  ms: ['Berapa harga mesin pelabelan rata?', 'Adakah ia diperakui ISO 9001?', 'Adakah anda menjual mesin kopi?', 'Boleh saya dapat diskaun untuk dua mesin?'],
  zh: ['平面贴标机多少钱？', '每分钟能贴多少个？', '你们生产装袋机吗？', '你们生产灌装机吗？', '你们卖热缩套标机吗？'],
};

// ── hard regressions ────────────────────────────────────────────────────────
// Specific questions that went wrong on the live site (or that earlier versions of
// the search got wrong). Each is checked on its own, whatever the percentages say.

type Hard = { name: string; lang: Loc; q: string; ok: (hits: PassageHit[], keys: string[]) => boolean };
const firstIs = (re: RegExp) => (_: PassageHit[], keys: string[]) => re.test(keys[0] ?? '');
const inTop = (n: number, re: RegExp) => (_: PassageHit[], keys: string[]) => keys.slice(0, n).some((k) => re.test(k));

const HARD: Hard[] = [
  // what do you sell
  { name: 'what labelling machines', lang: 'en', q: 'What labelling machines do you sell?', ok: inTop(2, /^page:overview#faq-0$|^page:labelling#faq-0$/) },
  { name: 'what labelling machines', lang: 'ms', q: 'Apakah mesin pelabel yang anda jual?', ok: inTop(2, /^page:overview#faq-0$|^page:labelling#faq-0$/) },
  { name: 'what labelling machines', lang: 'zh', q: '你们卖哪些贴标机？', ok: inTop(2, /^page:overview#faq-0$|^page:labelling#faq-0$/) },
  // which machine
  { name: 'round bottles', lang: 'en', q: 'Which machine labels round bottles?', ok: firstIs(/^machine:semi-auto-round-bottle[^#]*#0$/) },
  { name: 'top of a box', lang: 'en', q: 'Which machine labels the top of a box?', ok: firstIs(/^machine:[^#]*top-labelling[^#]*#0$/) },
  { name: '3D printers', lang: 'en', q: 'Do you sell 3D printers?', ok: (_, keys) => ['ar220', 'ar320', 'ar600'].every((m) => keys.slice(0, 3).some((k) => k.startsWith(`machine:${m}-`))) },
  { name: '3D printers', lang: 'ms', q: 'Adakah anda menjual pencetak 3D?', ok: (_, keys) => ['ar220', 'ar320', 'ar600'].every((m) => keys.slice(0, 3).some((k) => k.startsWith(`machine:${m}-`))) },
  { name: '3D printers', lang: 'zh', q: '你们卖3D打印机吗？', ok: (_, keys) => ['ar220', 'ar320', 'ar600'].every((m) => keys.slice(0, 3).some((k) => k.startsWith(`machine:${m}-`))) },
  // the warranty and delivery questions that were answered from the wrong FAQ
  { name: 'warranty period', lang: 'ms', q: 'Apakah tempoh jaminan?', ok: firstIs(/^page:home#faq-2$/) },
  { name: 'internship duration', lang: 'ms', q: 'Berapa lama tempoh latihan industri?', ok: firstIs(/^page:internship#faq-1$/) },
  { name: 'delivery time', lang: 'zh', q: '交货需要多长时间？', ok: firstIs(/^page:home#faq-0$/) },
  { name: 'ship outside Malaysia', lang: 'zh', q: '你们可以运送到马来西亚以外吗？', ok: firstIs(/^page:home#faq-4$/) },
  { name: 'installation and training', lang: 'zh', q: '你们提供安装和培训吗？', ok: firstIs(/^page:home#faq-1$|^page:labelling#faq-4$/) },
  // contact facts
  { name: 'phone number', lang: 'en', q: 'What is your phone number?', ok: firstIs(/^company:phone$/) },
  { name: 'phone number', lang: 'ms', q: 'Apakah nombor telefon anda?', ok: firstIs(/^company:phone$/) },
  { name: 'phone number', lang: 'zh', q: '你们的电话号码是多少？', ok: firstIs(/^company:phone$/) },
  { name: 'whatsapp', lang: 'en', q: 'Do you have WhatsApp?', ok: firstIs(/^company:whatsapp$/) },
  { name: 'whatsapp', lang: 'ms', q: 'Adakah anda ada WhatsApp?', ok: firstIs(/^company:whatsapp$/) },
  { name: 'whatsapp', lang: 'zh', q: '你们有WhatsApp吗？', ok: firstIs(/^company:whatsapp$/) },
  // typos and Traditional Chinese
  { name: 'typo warranty', lang: 'en', q: 'What is the warrenty?', ok: firstIs(/^page:home#faq-2$/) },
  { name: 'typo installation', lang: 'en', q: 'Do you do instalation?', ok: inTop(3, /^page:home#faq-1$|^page:services|^page:labelling#faq-4$/) },
  { name: 'typo custom', lang: 'en', q: 'custum machine', ok: firstIs(/^page:home#faq-3$/) },
  { name: 'typo egg tray', lang: 'en', q: 'egg tary labeller', ok: firstIs(/^machine:egg-tray/) },
  { name: 'typo warranty', lang: 'ms', q: 'Apakah warantee?', ok: firstIs(/^page:home#faq-2$/) },
  { name: 'Traditional Chinese', lang: 'zh', q: '你們可以訂製機器嗎？', ok: firstIs(/^page:home#faq-3$/) },
  // things the site does not state: no confident FAQ answer
  ...(Object.entries(HANDOFF) as [Loc, string[]][]).flatMap(([lang, qs]) =>
    qs.map((q): Hard => ({ name: 'no confident FAQ answer', lang, q, ok: (hits) => !hits.some((h) => (h.passage.kind === 'faq' || h.passage.kind === 'company') && hitConfidence(h) === 'high') })),
  ),
];

// ── running ─────────────────────────────────────────────────────────────────

async function loadPassages(args: string[]): Promise<{ passages: Record<Loc, Passage[]>; source: string }> {
  if (args.includes('--fixture')) {
    // Loaded only here: the live mode needs neither the messages files nor the catalogue.
    const { fixturePassages } = await import('./fixtures/site-fixture');
    return { passages: { en: fixturePassages('en'), ms: fixturePassages('ms'), zh: fixturePassages('zh') }, source: 'fixture (messages/*.json + catalogue)' };
  }
  const base = (args.find((a) => !a.startsWith('--')) ?? 'http://localhost:3000').replace(/\/$/, '');
  const passages: Record<Loc, Passage[]> = { en: [], ms: [], zh: [] };
  for (const l of LOCS) {
    const res = await fetch(`${base}/knowledge.json?locale=${l}`);
    if (!res.ok) throw new Error(`${base}/knowledge.json?locale=${l} answered ${res.status}`);
    passages[l] = toPassages(((await res.json()) as { docs: KnowledgeDoc[] }).docs);
  }
  return { passages, source: base };
}

const djb2 = (s: string) => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = (((h << 5) + h) ^ s.charCodeAt(i)) >>> 0;
  return h;
};
/** About 30% of the questions, chosen by their text, never shown one by one. */
const isHoldout = (text: string) => djb2(text.toLowerCase()) % 10 < 3;

type Row = {
  q: Q;
  lang: Loc;
  text: string;
  holdout: boolean;
  keys: string[];
  /** Position of the first right passage among the hits, or -1. */
  rank: number;
  cardRank: number;
  conf: 'high' | 'medium' | 'low';
  direct: string | null;
  directWrong: boolean;
  coverage: number;
  score: number;
};

type Tally = { n: number; first: number; top3: number; cards3: number; ctx: number; directRight: number; directWrong: number };
const tally = (): Tally => ({ n: 0, first: 0, top3: 0, cards3: 0, ctx: 0, directRight: 0, directWrong: 0 });
const pct = (a: number, b: number) => (b === 0 ? '  -  ' : `${((100 * a) / b).toFixed(0).padStart(3)}% `);

async function main() {
  const args = process.argv.slice(2);
  const { passages, source } = await loadPassages(args);
  console.log(`source: ${source}`);
  console.log(`passages: ${LOCS.map((l) => `${l} ${passages[l].length}`).join(', ')}\n`);

  const keyById = new Map<string, string>();
  for (const l of LOCS) for (const p of passages[l]) keyById.set(p.id, keyOf(p));

  // The same question text can appear in two groups; count it once.
  const seen = new Set<string>();
  const rows: Row[] = [];
  const t0 = Date.now();
  for (const q of QUESTIONS) {
    for (const lang of LOCS) {
      const text = q.q[lang];
      const dedupe = `${lang}:${text.toLowerCase()}`;
      if (seen.has(dedupe)) continue;
      seen.add(dedupe);
      const hits = searchPassages(passages[lang], text);
      const keys = hits.map((h) => keyOf(h.passage));
      const rank = q.want ? keys.findIndex((k) => q.want!.test(k)) : -1;
      const cardKeys = cardsFromHits(hits).map((c) => keyById.get(c.id) ?? c.id);
      const cardRank = q.want ? cardKeys.findIndex((k) => q.want!.test(k)) : -1;
      const d = directAnswer(hits);
      const direct = d ? keyOf(d.passage) : null;
      rows.push({
        q,
        lang,
        text,
        holdout: isHoldout(text),
        keys,
        rank,
        cardRank,
        conf: hitConfidence(hits[0]),
        direct,
        directWrong: direct !== null && !(q.want?.test(direct) === true),
        coverage: hits[0]?.coverage ?? 0,
        score: hits[0]?.score ?? 0,
      });
    }
  }
  const elapsed = Date.now() - t0;

  // ── per-question lines (hold-out questions are only counted) ──
  const lines: string[] = [];
  for (const r of rows) {
    if (r.holdout) continue;
    const answerable = !!r.q.want;
    const mark = !answerable ? (r.conf === 'high' ? 'H' : r.conf === 'medium' ? 'M' : '·') : r.rank === 0 ? '1' : r.rank > 0 && r.rank < 3 ? '2' : r.rank >= 3 ? '>' : 'X';
    const bad = answerable ? r.rank < 0 || r.rank >= 3 || r.directWrong : r.conf !== 'low' || r.directWrong;
    if (!bad && !args.includes('--all')) continue;
    lines.push(`${mark} ${r.lang} ${r.q.group.padEnd(8)} ${r.text.slice(0, 46).padEnd(46)} ${r.conf.padEnd(6)} cov ${r.coverage.toFixed(2)}${r.directWrong ? ' [DIRECT WRONG]' : ''} ${r.keys.slice(0, 3).join(' | ').slice(0, 100)}`);
  }
  if (lines.length) console.log(`questions to look at (hold-out questions are not listed):\n${lines.join('\n')}\n`);

  // For tuning the confidence bars: one JSON line per question (the hold-out is left out).
  if (args.includes('--dump')) {
    for (const r of rows) if (!r.holdout) console.log(JSON.stringify({ lang: r.lang, group: r.q.group, q: r.text, neg: !!r.q.neg, rank: r.rank, cov: +r.coverage.toFixed(2), score: +r.score.toFixed(1) }));
  }

  // ── totals ──
  const answerable = rows.filter((r) => r.q.want);
  const negative = rows.filter((r) => r.q.neg);
  const add = (t: Tally, r: Row) => {
    t.n++;
    if (r.rank === 0) t.first++;
    if (r.rank >= 0 && r.rank < 3) t.top3++;
    if (r.cardRank >= 0) t.cards3++;
    if (r.rank >= 0 && r.rank < 4) t.ctx++;
    if (r.direct && !r.directWrong) t.directRight++;
    if (r.directWrong) t.directWrong++;
  };
  const show = (label: string, t: Tally) =>
    console.log(`${label.padEnd(14)} n ${String(t.n).padStart(3)}   first ${pct(t.first, t.n)} top 3 ${pct(t.top3, t.n)} cards ${pct(t.cards3, t.n)} in context ${pct(t.ctx, t.n)} direct right ${String(t.directRight).padStart(2)} wrong ${t.directWrong}`);

  const overall = tally();
  const byLang: Record<string, Tally> = { en: tally(), ms: tally(), zh: tally() };
  const byGroup = new Map<string, Tally>();
  const hold = tally();
  for (const r of answerable) {
    add(overall, r);
    add(byLang[r.lang], r);
    if (!byGroup.has(r.q.group)) byGroup.set(r.q.group, tally());
    add(byGroup.get(r.q.group)!, r);
    if (r.holdout) add(hold, r);
  }
  console.log('answerable questions');
  show('all', overall);
  for (const l of LOCS) show(`  ${l}`, byLang[l]);
  for (const [g, t] of byGroup) show(`  ${g}`, t);
  show('hold-out', hold);

  const negHigh = negative.filter((r) => r.conf === 'high').length;
  const negMedPlus = negative.filter((r) => r.conf !== 'low').length;
  const negDirectWrong = negative.filter((r) => r.directWrong).length;
  console.log(`\nunanswerable questions: ${negative.length}   confident (high): ${negHigh}   medium or high: ${negMedPlus}   wrongly answered directly: ${negDirectWrong}`);
  for (const l of LOCS) {
    const ns = negative.filter((r) => r.lang === l);
    console.log(`  ${l}: ${ns.length}  high ${ns.filter((r) => r.conf === 'high').length}  medium or high ${ns.filter((r) => r.conf !== 'low').length}`);
  }

  // ── filler ──
  let fillerN = 0;
  let fillerHigh = 0;
  const fillerBad: string[] = [];
  for (const l of LOCS) {
    for (const text of FILLER[l]) {
      fillerN++;
      const hits = searchPassages(passages[l], text);
      if (hits.some((h) => hitConfidence(h) === 'high')) {
        fillerHigh++;
        fillerBad.push(`${l}: ${text} -> ${hits.slice(0, 2).map((h) => keyOf(h.passage)).join(' | ')}`);
      }
    }
  }
  console.log(`one-word and filler messages: ${fillerN}   with a confident (high) hit: ${fillerHigh}`);
  for (const b of fillerBad) console.log(`  ${b}`);

  // ── hard regressions ──
  const hardFailed: string[] = [];
  for (const h of HARD) {
    const hits = searchPassages(passages[h.lang], h.q);
    const keys = hits.map((x) => keyOf(x.passage));
    if (!h.ok(hits, keys)) hardFailed.push(`${h.lang} ${h.name}: ${h.q}  ->  ${keys.slice(0, 3).join(' | ')}`);
  }
  console.log(`hard regressions: ${HARD.length - hardFailed.length}/${HARD.length}`);
  for (const f of hardFailed) console.log(`  FAIL ${f}`);

  // ── speed: the second search on the same passages reuses the index ──
  const probe = 'Which machine labels round bottles?';
  const fresh = passages.en.slice();
  const tFirst = performance.now();
  searchPassages(fresh, probe);
  const firstMs = performance.now() - tFirst;
  // best of 5: one GC pause or JIT warm-up must not fail a timing gate
  let warmMs = Infinity;
  for (let i = 0; i < 5; i++) {
    const tSecond = performance.now();
    searchPassages(fresh, probe);
    warmMs = Math.min(warmMs, performance.now() - tSecond);
  }
  console.log(`\nsearch time: ${firstMs.toFixed(1)} ms with a fresh index, ${warmMs.toFixed(1)} ms on a built one; ${rows.length} questions in ${elapsed} ms`);

  // ── gates ──
  const totalAsked = rows.length;
  const directWrongAll = rows.filter((r) => r.directWrong).length;
  const frac = (a: number, b: number) => (b === 0 ? 1 : a / b);
  const gates: { name: string; ok: boolean; got: string }[] = [
    { name: 'right passage in the top 3 (overall) >= 92%', ok: frac(overall.top3, overall.n) >= 0.92, got: pct(overall.top3, overall.n) },
    ...LOCS.map((l) => ({ name: `right passage in the top 3 (${l}) >= 88%`, ok: frac(byLang[l].top3, byLang[l].n) >= 0.88, got: pct(byLang[l].top3, byLang[l].n) })),
    { name: 'right passage ranked first (overall) >= 80%', ok: frac(overall.first, overall.n) >= 0.8, got: pct(overall.first, overall.n) },
    { name: 'hold-out: right passage in the top 3 >= 88%', ok: frac(hold.top3, hold.n) >= 0.88, got: pct(hold.top3, hold.n) },
    { name: 'wrong direct answers on unanswerable questions == 0', ok: negDirectWrong === 0, got: String(negDirectWrong) },
    { name: 'wrong direct answers overall <= 1%', ok: frac(directWrongAll, totalAsked) <= 0.01, got: `${directWrongAll}/${totalAsked}` },
    { name: 'unanswerable questions with a high hit <= 2', ok: negHigh <= 2, got: String(negHigh) },
    { name: 'unanswerable questions with a medium or high hit <= 5%', ok: negMedPlus <= Math.floor(0.05 * negative.length), got: `${negMedPlus}/${negative.length}` },
    { name: 'one-word and filler messages with a high hit == 0', ok: fillerHigh === 0, got: String(fillerHigh) },
    { name: 'hard regressions all pass', ok: hardFailed.length === 0, got: `${HARD.length - hardFailed.length}/${HARD.length}` },
    { name: 'a second search on the same passages < 5 ms', ok: warmMs < 5, got: `${warmMs.toFixed(1)} ms` },
  ];
  console.log('\ngates');
  for (const g of gates) console.log(`  ${g.ok ? 'PASS' : 'FAIL'}  ${g.name}   (${g.got.trim()})`);
  const failed = gates.filter((g) => !g.ok);
  console.log(failed.length ? `\n${failed.length} gate(s) missed` : '\nall gates passed');
  process.exit(failed.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
