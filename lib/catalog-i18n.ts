/**
 * Localized (ms/zh) overlay for the machine catalog.
 *
 * The canonical catalog (lib/catalog.ts) is English — it is the source of
 * truth for slugs, regex-derived tags (machineTags), and the SEO fallback.
 * This module provides Malay + Chinese translations of the *display* fields
 * (name, summary, spec labels/values) keyed by slug, applied at render time
 * via `localizeMachine`. English requests pass through unchanged.
 *
 * IMPORTANT: slugs/URLs never change; only display text does. `localizeMachine`
 * preserves the English name on `nameEn` so machineTags() keeps matching.
 */
import type { Machine, Category } from './catalog';

type Spec = { label: string; value: string; unit?: string };
type MachineI18n = { name?: string; summary?: string; specs?: Spec[] };

// Category-level summary fallback (mirrors CATEGORY_SUMMARY in catalog.ts) for
// the machines that carry no machine-specific summary.
const CATEGORY_SUMMARY_I18N: Record<string, Record<Category, string>> = {
  ms: {
    labelling:
      'Aplikator berpresisi yang direka untuk bentuk bekas ASEAN. Pemasangan dan sokongan alat ganti tempatan.',
    packaging:
      'Pengedapan operasi berterusan yang dibina untuk barisan pengeluaran Malaysia. Pemasangan dan sokongan alat ganti tempatan.',
    automation:
      'Pembuatan tambahan siri AR untuk prototaip, jig dan pengeluaran kuantiti kecil.',
  },
  zh: {
    labelling: '专为东盟容器形状设计的精密施贴器。提供本地安装与零件支持。',
    packaging: '为马来西亚生产线打造的连续作业封口设备。提供本地安装与零件支持。',
    automation: 'AR 系列增材制造，适用于原型、夹具与小批量生产。',
  },
};

const MS: Record<string, MachineI18n> = {
  'continuous-band-sealing-machine': {
    name: 'Mesin Pengedap Jalur Berterusan',
    summary: 'Mengedap pembungkusan plastik ringan pada jalur berterusan.',
  },
  'flexy-applicator': {
    name: 'Aplikator Flexy',
    summary: 'Flexy ialah aplikator label yang boleh disesuaikan untuk pelbagai bentuk produk dan kedudukan label, bukan hanya satu tugas tetap. Hantar sampel dan kami akan menyediakan serta mengujinya pada produk anda.',
  },
  'semi-auto-wrap-around-labelling-machine': {
    name: 'Mesin Pelabel Balut Keliling Separa Auto',
    summary: 'Mesin pelabel separa automatik ini sesuai untuk botol dan balang. Ia menampal label balut keliling penuh pada bekas bulat, atau label depan dan belakang yang berasingan pada botol bujur dan tidak simetri, dengan jig tersuai untuk bentuk luar biasa.',
  },
  'two-side-labelling-machine': {
    name: 'Mesin Pelabel Dua Sisi',
    summary: 'Melabel kedua-dua sisi produk dalam satu laluan. Ia digunakan untuk botol pembersih tangan dan penjagaan diri. Ia juga sesuai untuk botol, balang, tin dan kotak. Kepala pelabel, kelajuan dan konfigurasi disesuaikan dengan barisan anda.',
  },
  'custom-top-labelling-machine-with-checking-system': {
    name: 'Mesin Pelabel Atas Tersuai dengan Sistem Pemeriksaan',
    summary: 'Mesin pelabel atas tersuai dengan sistem pemeriksaan ini dibina untuk botol berbentuk tidak sekata. Jig penyamaan kendiri memastikan setiap botol rata supaya label ditampal di tempat yang sama, dan setiap produk berlabel diperiksa di barisan.',
  },
  'two-in-one-wrap-around-side-labelling-machine': {
    name: 'Mesin Pelabel Balut Keliling & Sisi 2 dalam 1',
    summary: 'Satu mesin melakukan dua tugas: label balut keliling penuh pada botol bulat dan label sisi pada bekas bersisi rata. Penentududukan orientasi memastikan label ditampal pada titik yang sama pada setiap produk.',
  },
  'print-apply-top-labelling-machine': {
    name: 'Mesin Pelabel Atas Cetak & Tampal',
    summary: 'Mencetak maklumat berubah seperti nombor kelompok, tarikh atau kod bar pada setiap label dan menampalnya di bahagian atas produk dalam laluan yang sama. Ia sesuai untuk barisan makanan, minuman, farmaseutikal, kosmetik dan logistik.',
  },
  'one-side-wrap-around-side-labelling-machine': {
    name: 'Mesin Pelabel Balut Keliling Satu Sisi',
    summary: 'Mesin pelabel satu sisi ini menampal label balut keliling penuh pada tin logam bujur kecil dan besar. Jig tersuai menentukan kedudukan setiap tin; tukar set jig untuk saiz dan bentuk lain. Label ditampal sejajar dalam had 1 mm.',
  },
  'top-labelling-machine-with-thermal-transfer-printer-auto-feeder': {
    name: 'Mesin Pelabel Atas dengan Pencetak Pindah Terma & Penyuap Auto',
    summary: 'Mesin pelabel atas ini mempunyai penyuap automatik yang memisahkan dan menyuap produk satu demi satu, serta pencetak pindah terma yang mencetak nombor kelompok dan tarikh pada setiap label sebelum ditampal.',
  },
  'bottom-labelling-machine': {
    name: 'Mesin Pelabel Bawah',
    summary: 'Menampal label pelekat pada bahagian bawah produk seperti karton, dulang, bekas dan pek.',
  },
  'print-apply-labeller': {
    name: 'Mesin Pelabel Cetak & Tampal',
    summary: 'Mesin pelabel cetak & tampal ini berasaskan pencetak TSC. Pad tekan pneumatik atau servo menekan setiap label yang baru dicetak pada bekas plastik, dulang clamshell dan punet untuk kemasan licin tanpa gelembung.',
  },
  'flat-labelling-machine': {
    name: 'Mesin Pelabel Rata',
    summary: 'Melabel permukaan rata produk, seperti bahagian atas kotak, karton, penutup, pek dan dulang. Label disapu rata tanpa gelembung semasa produk bergerak di atas konveyor.',
  },
  'top-labelling-machine': {
    name: 'Mesin Pelabel Atas',
    summary: 'Menampal label pada bahagian atas yang rata pada kotak unit atau karton beralun.',
  },
  'top-labelling-machine-with-thermal-transfer-printer-auto-feeder-v2': {
    name: 'Mesin Pelabel Atas dengan Pencetak Pindah Terma & Penyuap Auto V2',
    summary: 'Ini versi terkini mesin pelabel atas kami dengan pencetak pindah terma dan penyuap auto. Produk disuap, dikodkan dan dilabel di bahagian atas dalam satu laluan berterusan. Tanya kami perbezaannya dengan versi pertama untuk produk anda.',
  },
  'customized-bottom-labelling-machine': {
    name: 'Mesin Pelabel Bawah Tersuai',
    summary: 'Mesin pelabel bawah ini dibuat khas untuk produk anda, contohnya untuk pembungkusan sayur.',
  },
  'egg-tray-labelling-machine': {
    name: 'Mesin Pelabel Dulang Telur',
    summary: 'Menampal label pada dulang telur. Ia boleh dikonfigurasi untuk dulang 4, 6, 10, 15 atau 30 biji telur.',
  },
  'three-side-labelling-machine': {
    name: 'Mesin Pelabel Tiga Sisi',
    summary: 'Menampal label tiga sisi pada bekas segi empat sama atau segi empat tepat.',
  },
  'body-neck-labelling-machine': {
    name: 'Mesin Pelabel Badan & Leher',
    summary: 'Menampal label badan dan label leher pada botol bulat berleher tirus.',
  },
  'top-labelling-machine-with-corner-press-device': {
    name: 'Mesin Pelabel Atas dengan Peranti Tekan Sudut',
    summary: 'Mesin pelabel atas ini mempunyai peranti tekan sudut. Ia menampal label keselamatan anti-pemalsuan dan menekannya dengan kemas di atas sudut.',
  },
  'front-back-labelling-machine': {
    name: 'Mesin Pelabel Depan & Belakang',
    summary: 'Menampal label depan dan belakang pada bekas bujur atau segi empat tepat.',
  },
  'vertical-wrap-around-labelling-machine': {
    name: 'Mesin Pelabel Balut Keliling Menegak',
    summary: 'Mesin separa automatik ini menampal label balut keliling pada botol bulat.',
  },
  'two-side-labelling-machine-with-corner-press': {
    name: 'Mesin Pelabel Dua Sisi dengan Tekan Sudut',
    summary: 'Menampal label sudut sisi depan pada kotak unit atau karton beralun dan menekannya di sekeliling sudut.',
  },
  'customized-top-labelling-machine': {
    name: 'Mesin Pelabel Atas Tersuai',
    summary: 'Mesin pelabel atas ini disesuaikan untuk melabel produk berpermukaan tidak rata pada barisan pengeluaran anda.',
  },
  'semi-auto-round-bottle-labelling-machine': {
    name: 'Mesin Pelabel Botol Bulat Separa Auto',
    summary: 'Menampal label balut keliling pada bekas bulat.',
  },
  'standard-top-labelling-machine': {
    name: 'Mesin Pelabel Atas Standard',
    summary: 'Menampal label pada bahagian atas kotak unit yang rata. Ia digunakan untuk label hologram, penutup aiskrim dan pek.',
  },
  'ar600-3d-printer': {
    name: 'Pencetak 3D AR600',
    summary: 'AR600 ialah pencetak 3D yang dibina dan disokong secara tempatan, dengan penapisan HEPA dan pelarasan dulang automatik. Ia mempunyai fungsi sambung semula selepas gangguan kuasa, skrin sentuh warna dan penggera kehabisan filamen.',
    specs: [
      { label: 'Pelarasan dulang', value: 'Automatik (BLTouch)' },
      { label: 'Penapisan', value: 'HEPA' },
      { label: 'Sambung semula gangguan kuasa', value: 'Ya (LLRP)' },
      { label: 'Paparan', value: 'Skrin sentuh warna + USB' },
      { label: 'Filamen', value: 'Penggera kehabisan + suapan auto' },
    ],
  },
  'ar320-3d-printer': {
    name: 'Pencetak 3D AR320',
    summary: 'AR320 ialah pencetak 3D yang dibina dan disokong secara tempatan, dengan penapisan HEPA dan pelarasan dulang automatik. Ia mempunyai fungsi sambung semula selepas gangguan kuasa, skrin sentuh warna dan penggera kehabisan filamen.',
    specs: [
      { label: 'Pelarasan dulang', value: 'Automatik (BLTouch)' },
      { label: 'Penapisan', value: 'HEPA' },
      { label: 'Sambung semula gangguan kuasa', value: 'Ya (LLRP)' },
      { label: 'Paparan', value: 'Skrin sentuh warna + USB' },
      { label: 'Filamen', value: 'Penggera kehabisan + suapan auto' },
    ],
  },
  'ar220-3d-printer': {
    name: 'Pencetak 3D AR220',
    summary: 'AR220 ialah pencetak 3D yang dibina dan disokong secara tempatan, dengan fungsi jeda, muncung berpemanas, kipas penyejuk dan suapan filamen automatik.',
    specs: [
      { label: 'Jeda / sambung', value: 'Ya' },
      { label: 'Hujung panas', value: 'Muncung berpemanas + kipas penyejuk' },
      { label: 'Filamen', value: 'Suapan auto' },
    ],
  },
};

const ZH: Record<string, MachineI18n> = {
  'continuous-band-sealing-machine': {
    name: '连续封口机',
    summary: '在连续输送带上封合轻质塑料包装。',
  },
  'flexy-applicator': {
    name: 'Flexy 施贴器',
    summary: 'Flexy 是一款灵活的标签施贴器，可针对不同产品形状与贴标位置进行配置，而非只适用于单一用途。欢迎寄送样品，我们为您调试并实测。',
  },
  'semi-auto-wrap-around-labelling-machine': {
    name: '半自动环绕贴标机',
    summary: '适用于瓶子与罐子的半自动贴标机：可在圆形容器上贴整圈环绕标签，或在椭圆及不对称瓶上分别贴正反面标签，并以定制夹具固定异形瓶。',
  },
  'two-side-labelling-machine': {
    name: '双面贴标机',
    summary: '一次完成产品两侧贴标。已用于洗手液与个人护理瓶，也适用于瓶、罐、听与纸盒。贴标头、速度与配置均可按您的产线定制。',
  },
  'custom-top-labelling-machine-with-checking-system': {
    name: '带检测系统的定制顶部贴标机',
    summary: '为异形瓶定制、带检测系统的顶部贴标机。自平衡夹具让每个瓶子保持水平，标签每次都贴在同一位置，每件已贴标产品都在产线上接受检测。',
  },
  'two-in-one-wrap-around-side-labelling-machine': {
    name: '二合一环绕与侧面贴标机',
    summary: '一机两用：在圆瓶上贴整圈环绕标签，在侧面平直的容器上贴侧面标签，并具备定位功能，让每件产品的标签都贴在同一位置。',
  },
  'print-apply-top-labelling-machine': {
    name: '顶部打印贴标机',
    summary: '在每张标签上打印批号、日期或条码等可变信息，并在同一流程中贴于产品顶部。适用于食品、饮料、制药、化妆品与物流产线。',
  },
  'one-side-wrap-around-side-labelling-machine': {
    name: '单面环绕贴标机',
    summary: '单面贴标机，可在大小椭圆形金属罐上贴整圈环绕标签。定制夹具为每个罐体定位，更换夹具即可适配其他尺寸与异形容器，标签对位误差在 1 毫米以内。',
  },
  'top-labelling-machine-with-thermal-transfer-printer-auto-feeder': {
    name: '带热转印打印机与自动送料器的顶部贴标机',
    summary: '带自动送料器的顶部贴标机：逐件分离并输送产品，热转印打印机在贴标前将批号与日期打印在每张标签上。',
  },
  'bottom-labelling-machine': {
    name: '底部贴标机',
    summary: '将不干胶标签贴于纸箱、托盘、容器与袋装产品等的底部。',
  },
  'print-apply-labeller': {
    name: '压贴式打印贴标机',
    summary: '以 TSC 打印机为核心的打印贴标机，配备气动或伺服压贴头，将刚打印好的标签以均匀压力贴于塑料容器、翻盖盒与果蔬盒上，平整无气泡。',
  },
  'flat-labelling-machine': {
    name: '平面贴标机',
    summary: '用于平面贴标，例如纸盒、纸箱、盖子、袋装产品与托盘的顶部。产品在输送带上移动时将标签抚平，平整无气泡。',
  },
  'top-labelling-machine': {
    name: '顶部贴标机',
    summary: '用于在单件盒或瓦楞纸箱顶部的平面上贴标。',
  },
  'top-labelling-machine-with-thermal-transfer-printer-auto-feeder-v2': {
    name: '带热转印打印机与自动送料器的顶部贴标机 V2',
    summary: 'V2 是带热转印打印机与自动送料器的顶部贴标机的升级版：产品自动送料、打码并在一个连续流程中完成顶部贴标。欢迎咨询它与第一代机型的差异。',
  },
  'customized-bottom-labelling-machine': {
    name: '定制底部贴标机',
    summary: '按您的产品定制的底部贴标机，例如用于蔬菜包装。',
  },
  'egg-tray-labelling-machine': {
    name: '蛋托贴标机',
    summary: '用于在蛋托上贴标，可配置为 4、6、10、15 或 30 枚装蛋托。',
  },
  'three-side-labelling-machine': {
    name: '三面贴标机',
    summary: '用于在方形或矩形容器上贴三面标签。',
  },
  'body-neck-labelling-machine': {
    name: '瓶身瓶颈贴标机',
    summary: '用于在带锥形瓶颈的圆瓶上贴瓶身标签和瓶颈标签。',
  },
  'top-labelling-machine-with-corner-press-device': {
    name: '带压角装置的顶部贴标机',
    summary: '带压角装置的顶部贴标机，可贴附防伪安全标签，并沿边角平整压合。',
  },
  'front-back-labelling-machine': {
    name: '正反面贴标机',
    summary: '用于在椭圆形或矩形容器的正面和背面贴标。',
  },
  'vertical-wrap-around-labelling-machine': {
    name: '立式环绕贴标机',
    summary: '半自动机器，用于在圆瓶上贴环绕标签。',
  },
  'two-side-labelling-machine-with-corner-press': {
    name: '带压角装置的双面贴标机',
    summary: '用于在单件盒或瓦楞纸箱上贴前侧边角标签，并沿边角压合。',
  },
  'customized-top-labelling-machine': {
    name: '定制顶部贴标机',
    summary: '为您生产线上表面不平整的产品定制的顶部贴标机。',
  },
  'semi-auto-round-bottle-labelling-machine': {
    name: '半自动圆瓶贴标机',
    summary: '用于在圆形容器上贴环绕标签。',
  },
  'standard-top-labelling-machine': {
    name: '标准顶部贴标机',
    summary: '用于在单件盒顶部的平面上贴标，适用于全息标签、雪糕盖和软包袋。',
  },
  'ar600-3d-printer': {
    name: 'AR600 3D 打印机',
    summary: 'AR600 是本地制造并提供支持的 3D 打印机，配备 HEPA 过滤、自动调平、断电续打、彩色触摸屏及耗材用尽报警。',
    specs: [
      { label: '平台调平', value: '自动（BLTouch）' },
      { label: '过滤', value: 'HEPA' },
      { label: '断电续打', value: '支持（LLRP）' },
      { label: '显示屏', value: '彩色触摸屏 + USB' },
      { label: '耗材', value: '缺料报警 + 自动送料' },
    ],
  },
  'ar320-3d-printer': {
    name: 'AR320 3D 打印机',
    summary: 'AR320 是本地制造并提供支持的 3D 打印机，配备 HEPA 过滤、自动调平、断电续打、彩色触摸屏及耗材用尽报警。',
    specs: [
      { label: '平台调平', value: '自动（BLTouch）' },
      { label: '过滤', value: 'HEPA' },
      { label: '断电续打', value: '支持（LLRP）' },
      { label: '显示屏', value: '彩色触摸屏 + USB' },
      { label: '耗材', value: '缺料报警 + 自动送料' },
    ],
  },
  'ar220-3d-printer': {
    name: 'AR220 3D 打印机',
    summary: 'AR220 是本地制造并提供支持的 3D 打印机，具备暂停功能、加热喷嘴与冷却风扇，以及自动送料。',
    specs: [
      { label: '暂停 / 继续', value: '支持' },
      { label: '热端', value: '加热喷嘴 + 冷却风扇' },
      { label: '耗材', value: '自动送料' },
    ],
  },
};

const OVERLAYS: Record<string, Record<string, MachineI18n>> = { ms: MS, zh: ZH };

// Short category labels (mirror of products.categories.* in the message files)
// as a self-contained map so server components can localize the category chip
// without threading a translations function through every call site.
const CATEGORY_LABEL_I18N: Record<string, Record<Category, string>> = {
  en: { labelling: 'Labelling', packaging: 'Packaging', automation: 'Automation' },
  ms: { labelling: 'Pelabelan', packaging: 'Pembungkusan', automation: 'Automasi' },
  zh: { labelling: '贴标', packaging: '包装', automation: '自动化' },
};

// machineTags() returns English chips; these are their Malay and Chinese labels.
const TAG_I18N: Record<string, Record<string, string>> = {
  ms: {
    'Print & Apply': 'Cetak & Tampal',
    'Wrap-Around': 'Balut Keliling',
    Flat: 'Rata',
    '2-in-1': '2 dalam 1',
    'Two-Side': 'Dua Sisi',
    'Three-Side': 'Tiga Sisi',
    'Front & Back': 'Depan & Belakang',
    'Body & Neck': 'Badan & Leher',
    Top: 'Atas',
    Bottom: 'Bawah',
    Vertical: 'Menegak',
    Vision: 'Pemeriksaan Visi',
    'Thermal Transfer': 'Pindah Terma',
    'Corner Press': 'Tekan Sudut',
    'Round Bottle': 'Botol Bulat',
    'Egg Tray': 'Dulang Telur',
    'Auto Feeder': 'Penyuap Auto',
    'Semi-Auto': 'Separa Auto',
    Custom: 'Tersuai',
  },
  zh: {
    'Print & Apply': '打印贴标',
    'Wrap-Around': '环绕',
    Flat: '平面',
    '2-in-1': '二合一',
    'Two-Side': '双面',
    'Three-Side': '三面',
    'Front & Back': '正反面',
    'Body & Neck': '瓶身瓶颈',
    Top: '顶部',
    Bottom: '底部',
    Vertical: '立式',
    Vision: '视觉检测',
    'Thermal Transfer': '热转印',
    'Corner Press': '压角',
    'Round Bottle': '圆瓶',
    'Egg Tray': '蛋托',
    'Auto Feeder': '自动送料',
    'Semi-Auto': '半自动',
    Custom: '定制',
  },
};

/** Label for a machineTags() chip in the page's language; version tags ("v2") pass through. */
export function localizedMachineTag(tag: string, locale: string): string {
  return TAG_I18N[locale]?.[tag] ?? tag;
}

/** Locale-aware short category label ("Labelling" / "Pelabel" / "贴标"). */
export function localizedCategoryLabel(category: Category, locale: string): string {
  return CATEGORY_LABEL_I18N[locale]?.[category] ?? CATEGORY_LABEL_I18N.en[category];
}

/**
 * Return a machine with its display fields (name/summary/specs) translated for
 * `locale`. English (or any locale without an overlay) passes through, but the
 * canonical English name is always preserved on `nameEn` so machineTags() and
 * other name-parsing logic keep working regardless of the active locale.
 */
export function localizeMachine(m: Machine, locale: string): Machine {
  // Records from the content admin carry their own translations; an empty
  // Malay/Chinese field shows the English text, as the admin promises editors.
  if (m.i18n) {
    const t = locale === 'ms' || locale === 'zh' ? m.i18n[locale] : undefined;
    return {
      ...m,
      nameEn: m.nameEn ?? m.name,
      name: t?.name || m.name,
      summary: t?.summary || m.summary,
      specs: t?.specs?.length ? t.specs : m.specs,
    };
  }
  const overlay = OVERLAYS[locale]?.[m.slug];
  const localizedSummary =
    overlay?.summary ?? CATEGORY_SUMMARY_I18N[locale]?.[m.category] ?? m.summary;
  return {
    ...m,
    nameEn: m.nameEn ?? m.name,
    name: overlay?.name ?? m.name,
    summary: locale === 'en' ? m.summary : localizedSummary,
    specs: overlay?.specs ?? m.specs,
  };
}

/** Localize a list of machines. */
export function localizeMachines(list: Machine[], locale: string): Machine[] {
  return list.map((m) => localizeMachine(m, locale));
}
