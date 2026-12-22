/**
 * Words that mean the same thing to a visitor, in English, Malay and Chinese.
 * A question that uses one of them also finds text that uses another, so
 * "Can you build a bespoke machine?" reaches the FAQ that says "custom
 * configurations", and "保修多久" reaches "Two years parts and labour".
 *
 * Each line is one idea. Keep terms short and in the words visitors really type;
 * a multi-word term only counts when all its words are in the question.
 * lib/site-search.ts turns each line into one search "concept".
 */
export const SYNONYM_GROUPS: string[][] = [
  // custom / made to order
  ['custom', 'customised', 'customized', 'bespoke', 'tailor', 'tailored', 'made to order', 'build', 'tersuai', 'ubah suai', 'disesuaikan', 'khas', 'bina', '定制', '订制', '定做', '客制', '量身'],
  // price / quote
  ['price', 'pricing', 'cost', 'how much', 'quote', 'quotation', 'harga', 'kos', 'sebut harga', '价格', '价钱', '报价', '多少钱', '费用'],
  // delivery / lead time
  ['delivery', 'deliver', 'lead time', 'turnaround', 'how long', 'dispatch', 'penghantaran', 'tempoh', 'masa', 'berapa lama', 'minggu', '交货', '交付', '交期', '货期', '多久', '多长', '周期'],
  // warranty
  ['warranty', 'guarantee', 'coverage', 'waranti', 'jaminan', '保修', '质保', '保固', '保用'],
  // installation / training / commissioning
  ['install', 'installation', 'commissioning', 'set up', 'setup', 'training', 'train', 'pemasangan', 'pasang', 'memasang', 'latihan', '安装', '调试', '培训'],
  // export / outside Malaysia
  ['export', 'overseas', 'international', 'abroad', 'outside', 'asean', 'worldwide', '以外', '之外', 'eksport', 'luar negara', 'antarabangsa', 'merentas', 'hantar', 'menghantar', '出口', '海外', '国外', '国际', '东盟'],
  // container size and shape
  ['container', 'size', 'diameter', 'shape', 'dimension', 'bekas', 'saiz', 'bentuk', 'diameter', '容器', '尺寸', '直径', '形状'],
  // where / visiting
  ['factory', 'visit', 'tour', 'address', 'location', 'directions', 'kilang', 'lawat', 'melawat', 'lokasi', 'alamat', '工厂', '参观', '地址', '位置'],
  // opening hours
  ['hours', 'open', 'opening', 'schedule', 'waktu operasi', 'waktu', 'buka', '营业时间', '营业', '开放'],
  // 3D printers
  ['3d', 'printer', 'pencetak', '打印机'],
  // careers and internships
  ['internship', 'intern', 'career', 'careers', 'job', 'vacancy', 'hiring', 'latihan industri', 'kerjaya', 'jawatan', '实习', '招聘', '职位', '工作'],
  // repair / service / other brands
  ['repair', 'service', 'maintenance', 'maintain', 'fix', 'spare', 'third party', 'third-party', 'other brand', 'another brand', 'baiki', 'membaiki', 'servis', 'penyelenggaraan', 'jenama', '维修', '保养', '服务', '品牌', '第三方'],
  // product words, so a Malay or Chinese question finds the English-named machine and the reverse
  ['top', 'atas', '顶部', '顶面', '上面'],
  ['bottom', 'bawah', '底部', '底面'],
  ['side', 'sisi', 'sebelah', '侧面', '两侧'],
  ['round', 'bulat', '圆形', '圆瓶'],
  ['box', 'carton', 'kotak', 'karton', '纸箱', '箱子', '盒'],
  ['bottle', 'botol', '瓶子', '瓶'],
  ['flat', 'rata', '平面'],
  ['label', 'labelling', 'labeller', 'labeling', 'sticker', 'pelabel', 'pelabelan', 'melabel', '贴标', '标签'],
  // contact
  ['phone', 'telephone', 'call', 'contact', 'email', 'whatsapp', 'reach', 'telefon', 'hubungi', 'menghubungi', 'hubungan', 'e-mel', '电话', '联系', '邮箱'],
];
