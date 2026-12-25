/**
 * Words that mean the same thing to a visitor, in English, Malay and Chinese.
 * A question that uses one of them also finds text that uses another, so
 * "Can you build a bespoke machine?" reaches the FAQ that says "custom
 * configurations", and "保修多久" reaches "Two years parts and labour".
 *
 * Each line is one idea. Keep terms short and in the words visitors really type;
 * a multi-word term only counts when all its words are in the question.
 * lib/site-search.ts turns each line into one search "concept".
 *
 * Two things to keep in mind when adding a line:
 *  - an idea that is only a *modifier* ("how long", "tempoh") goes in its own line
 *    so the search can treat it as weak (see WEAK_FIRST_TERMS): "Apakah tempoh
 *    jaminan?" is about the warranty, not about delivery;
 *  - a word that means two things (Malay "tempoh" = period, "masa" = time) must not
 *    sit in a topic line, or it drags every question that uses it to that topic.
 */
export const SYNONYM_GROUPS: string[][] = [
  // custom / made to order
  ['custom', 'customised', 'customized', 'bespoke', 'tailor', 'tailored', 'made to order', 'build', 'tersuai', 'ubah suai', 'disesuaikan', 'khas', 'bina', '定制', '订制', '定做', '客制', '量身', '订做'],
  // price / quote
  ['price', 'pricing', 'cost', 'how much', 'quote', 'quotation', 'harga', 'kos', 'sebut harga', 'berapa harga', '价格', '价钱', '报价', '多少钱', '费用'],
  // discount
  ['discount', 'promotion', 'promo', 'cheaper', 'diskaun', 'potongan', '折扣', '打折', '优惠'],
  // delivery / lead time
  ['delivery', 'deliver', 'lead time', 'turnaround', 'dispatch', 'arrive', 'arrival', 'penghantaran', 'tempoh penghantaran', 'masa penghantaran', 'tempoh masa', 'sampai', 'tiba', 'siap', '交货', '交付', '交期', '货期', '周期', '到货', '能到', '几时到'],
  // duration is a weak modifier: "how long" says little about *what* is asked
  ['how long', 'berapa lama', 'tempoh', 'lama', 'how many weeks', 'berapa minggu', 'how many days', 'berapa hari', 'how soon', '多久', '多长', '多长时间', '多少天', '几周', '几天', '几个月'],
  // warranty ("warantee" is how it is often spelt; "garansi" is the Indonesian and everyday Malay word)
  ['warranty', 'guarantee', 'coverage', 'waranti', 'warantee', 'jaminan', 'garansi', '保修', '质保', '保固', '保用'],
  // installation / training / commissioning
  ['install', 'installation', 'commissioning', 'set up', 'setup', 'training', 'train', 'pemasangan', 'pasang', 'memasang', 'latihan', '安装', '调试', '培训'],
  // export / outside Malaysia (the FAQ says "we ship across ASEAN"). A country's name is not here: it would make every page that says "international" or "outside"
  // an answer to "I am from Singapore and need a labeller" (a question that is only about a place is answered by the export entry in lib/ai-answer.ts).
  ['export', 'overseas', 'international', 'abroad', 'outside', 'asean', 'worldwide', 'ship', 'shipping', 'eksport', 'mengeksport', 'luar', 'luar negara', 'antarabangsa', 'merentas', 'hantar', 'menghantar', '以外', '之外', '出口', '海外', '国外', '国际', '东盟', '发货', '出货', '运往', '运送', '运输', '送到', '发往'],
  // container size and shape
  ['container', 'size', 'diameter', 'shape', 'dimension', 'bekas', 'saiz', 'bentuk', 'diameter', '容器', '尺寸', '直径', '形状'],
  // factory visit
  ['factory', 'visit', 'tour', 'directions', 'kilang', 'lawat', 'melawat', 'kunjung', 'berkunjung', '工厂', '参观', '拜访'],
  // address and place
  ['address', 'location', 'located', 'alamat', 'lokasi', 'di mana', 'where', '地址', '位置', '在哪'],
  // opening hours
  ['hours', 'open', 'opening', 'close', 'closing', 'closed', 'schedule', 'saturday', 'sunday', 'waktu operasi', 'waktu', 'buka', 'tutup', 'sabtu', 'ahad', '营业时间', '营业', '开放', '开门', '关门', '星期六', '周六'],
  // 3D printers
  ['3d', 'printer', 'pencetak', '打印机'],
  // fairs and exhibitions ("career fair" is a fair first, a career second)
  ['fair', 'fairs', 'expo', 'exhibition', 'exhibitions', 'exhibit', 'pameran', 'mempamerkan', '展会', '展览', '招聘会'],
  // careers and internships
  ['internship', 'intern', 'career', 'careers', 'job', 'vacancy', 'hiring', 'latihan industri', 'latihan amali', 'amali', 'praktikal', 'kerjaya', 'jawatan', '实习', '招聘', '职位', '工作'],
  // internship pay
  ['paid', 'pay', 'stipend', 'allowance', 'salary', 'berbayar', 'elaun', 'gaji', '薪水', '薪资', '津贴', '补贴'],
  // applying
  ['apply', 'application', 'applicant', 'memohon', 'permohonan', 'daftar', '申请', '报名'],
  // remote
  ['remote', 'remotely', 'online', 'work from home', 'dari jauh', '远程', '在线'],
  // repair / service / other brands
  ['repair', 'service', 'maintenance', 'maintain', 'fix', 'spare', 'breakdown', 'baiki', 'membaiki', 'pembaikan', 'baik pulih', 'servis', 'penyelenggaraan', 'rosak', 'kerosakan', '维修', '修理', '保养', '服务', '故障', '售后', '坏了'],
  // another maker's machine: its own idea, so "repair a machine from another brand" needs both the repair and the third-party
  ['third party', 'third-party', 'other brand', 'other brands', 'another brand', 'another make', 'competitor', 'competitors', 'brand', 'brands', 'jenama', 'jenama lain', 'pihak ketiga', 'pesaing', '品牌', '其他品牌', '其它品牌', '别的品牌', '第三方', '竞争对手'],
  // tubes (cosmetic and food tubes are labelled like any other cylinder)
  ['tube', 'tubes', 'tiub', 'tub', '软管', '管状', '管子'],
  // sample / trial
  ['sample', 'trial', 'test', 'sampel', 'uji', 'ujian', '样品', '样本', '测试', '试机'],
  // label rolls (the site only mentions them in passing: it does not sell them)
  ['roll', 'rolls', 'reel', 'gulung', 'gulungan', '标签卷', '卷'],
  // product words, so a Malay or Chinese question finds the English-named machine and the reverse
  ['top', 'atas', '顶部', '顶面', '上面'],
  ['bottom', 'bawah', '底部', '底面'],
  ['side', 'sisi', 'sebelah', '侧面', '两侧'],
  ['round', 'bulat', '圆形', '圆瓶'],
  ['oval', 'bujur', 'elips', '椭圆'],
  ['square', 'rectangular', 'rectangle', 'segi empat', 'persegi', '方形', '长方形', '正方形'],
  ['box', 'carton', 'kotak', 'karton', '纸箱', '箱子', '盒'],
  ['bottle', 'botol', '瓶子', '瓶'],
  ['jar', 'cans', 'tin', 'balang', '罐子', '罐', '金属罐'],
  ['pouch', 'sachet', 'pek', 'uncang', '袋装', '袋子'],
  ['tray', 'clamshell', 'punnet', 'dulang', '托盘'],
  ['egg', 'telur', '鸡蛋', '蛋托'],
  ['flat', 'rata', '平面'],
  ['corner', 'sudut', '转角', '护角', '压角'],
  ['neck', 'leher', '瓶颈'],
  ['wraparound', 'wrap', 'around', 'balut', 'keliling', '环绕', '缠绕'],
  ['front', 'back', 'depan', 'belakang', '正面', '背面', '正反面'],
  ['curved', 'curve', 'curvy', 'cylindrical', 'cylinder', 'melengkung', 'silinder', '弧形', '曲面', '圆柱'],
  ['semi', 'separa', '半自动'],
  ['automatic', 'automatik', 'auto', '全自动'],
  ['label', 'labelling', 'labeller', 'labeling', 'sticker', 'pelabel', 'pelabelan', 'melabel', '贴标', '标签'],
  ['batch', 'expiry', 'barcode', 'kelompok', 'tarikh luput', '批号', '喷码', '条码'],
  ['seal', 'sealing', 'sealer', 'pengedap', 'mengedap', '封口'],
  ['machine', 'machinery', 'equipment', 'mesin', 'peralatan', '机器', '机型', '设备', '机械'],
  // contact: phone, email and WhatsApp are different facts, so they are different ideas
  ['phone', 'telephone', 'phone number', 'telephone number', 'call', 'tel', 'telefon', 'nombor telefon', '电话', '电话号码', '致电'],
  ['email', 'e-mail', 'e-mel', 'emel', '邮箱', '电邮', '邮件'],
  ['whatsapp', 'wa', 'whatapp', 'whats app'],
  ['contact', 'reach', 'get in touch', 'hubungi', 'menghubungi', 'hubungan', '联系', '联络'],
  // "what do you sell / what types do you make" reaches the catalogue overview
  ['type', 'types', 'kind', 'kinds', 'range', 'catalogue', 'catalog', 'lineup', 'jenis', 'julat', 'katalog', '类型', '种类', '系列', '目录'],
];

/** A group whose first term is one of these is a modifier, not a topic: it counts for little next to a real subject. */
export const WEAK_FIRST_TERMS = new Set(['how long']);

/**
 * Traditional → Simplified, for the characters visitors from Taiwan and Hong Kong
 * type in words this site uses ("你們提供保固嗎？"). The site's own text is
 * Simplified, so the question is converted before it is searched.
 */
const T2S_PAIRS =
  '們们 價价 錢钱 訂订 製制 機机 貼贴 標标 嗎吗 這这 為为 臺台 與与 認认 證证 運运 輸输 費费 戶户 業业 務务 經经 營营 時时 間间 點点 開开 關关 長长 買买 賣卖 產产 請请 問问 麼么 還还 裝装 訓训 練练 維维 護护 質质 規规 號号 碼码 郵邮 電电 話话 網网 絡络 聯联 繫系 廠厂 參参 觀观 區区 國国 際际 東东 歐欧 圓圆 橢椭 頂顶 層层 側侧 兩两 雙双 單单 動动 態态 發发 貨货 週周 從从 對对 應应 該该 會会 說说 讓让 給给 學学 實实 無无 設设 計计 術术 資资 訊讯 詢询 報报 優优 擁拥 種种 類类 項项 圖图 視视 頻频 現现 場场 館馆 競竞 賽赛 獎奖 議议 協协 傳传 統统 環环 繞绕 輪轮 帶带 檢检 測测 驗验 試试 樣样 灌灌 盤盘 紙纸 熱热 縮缩 籤签 條条 備备 個个 來来 過过 後后 裏里 體体 總总 見见 謝谢 誰谁 課课 調调 談谈 論论 許许 訪访 評评 詳详 語语 讀读 變变 貝贝 負负 財财 責责 賬账 購购 贈赠 轉转 農农 適适 選选 遠远 邊边 陽阳 隨随 險险 題题 預预 顯显 飛飞 馬马 驅驱 鳥鸟 麗丽 齊齐 龍龙 滿满 帳账 啟启 啓启 鍵键 鑑鉴 鏡镜 針针 釘钉 鐵铁 鋼钢 銷销 鎖锁 閉闭 閒闲 閱阅 陣阵 隻只 雖虽 雲云 靜静 頁页 領领 頻频 顆颗 願愿 顧顾 風风 飲饮 餐餐 館馆 馬马 鬆松 鮮鲜 黃黄 點点 齡龄 ' +
  // more of the words visitors from Taiwan and Hong Kong use in a question about a machine: 保養 貴 幾週 約 專業 直徑 諮詢 裡 壓 視覺 實習 職位 圍 組 線 範圍 覆蓋 比較 競爭 優勢
  '養养 貴贵 幾几 約约 專专 徑径 諮咨 裡里 壓压 覺觉 習习 職职 圍围 組组 線线 範范 蓋盖 較较 爭争 勢势 顏颜 準准 確确 價价 額额 續续 補补 鏈链 戶户 憑凭 隊队 構构 營营 帳账';

const T2S = new Map<string, string>(T2S_PAIRS.split(/\s+/).map((p) => [p[0], p[1]] as [string, string]));

/** The text with Traditional characters turned into Simplified; everything else is untouched. */
export function t2s(text: string): string {
  let out = '';
  for (const ch of text) out += T2S.get(ch) ?? ch;
  return out;
}
