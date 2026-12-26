/**
 * Labelling-machine guides — evergreen how-to articles at /[locale]/guides.
 *
 * Ported from the "Labelling Machines" category of the old Auraplex site
 * (auraplex.com.my/latestnews/nid/…), so their search value moves here when
 * that domain 301-redirects (deploy/redirects/). They live apart from
 * lib/news.ts because they are reference material, not dated events: they
 * carry inline links into the catalogue, an Article (not NewsArticle) schema,
 * and a related-machines block.
 *
 * Guides are edited in the content admin (friendy21/auraplex-cms) and read
 * through lib/content/guides.ts; this file is the built-in fallback (builds,
 * local dev, an unreachable admin, or an admin not live yet) and the source
 * `npm run seed:cms` copied into the admin. Once "Show admin content on the
 * website" is ticked in the admin, a change made here never reaches the live
 * site: edit guides in the admin.
 *
 * Editorial rules:
 *  - The text is Auraplex's own, tidied for grammar. Do not add specs, numbers
 *    or claims that the source didn't make.
 *  - All three locales are kept together per guide so a translator sees the
 *    whole article at once.
 *  - Inline markup (see GuideBlock): `**bold**` and `[label](/path)`. Paths are
 *    locale-less ('/products/…'); the page prefixes the active locale.
 *  - metaTitle ≤ 60 chars (brand included), metaDescription ≤ 155.
 */

import type { RichText } from './content/rich-text';

export type GuideLocale = 'en' | 'ms' | 'zh';

export type GuideBlock =
  | { type: 'p'; text: string }
  | { type: 'h2'; text: string }
  | { type: 'ol'; items: string[] }
  | { type: 'ul'; items: string[] };

export type GuideText = {
  /** H1 — the question the article answers. */
  title: string;
  /** <title> — ≤ 60 chars including the brand. */
  metaTitle: string;
  /** Meta description — ≤ 155 chars. */
  metaDescription: string;
  /** Lead paragraph and list-view summary. Plain text, no markup. */
  summary: string;
  imageAlt: string;
  body: GuideBlock[];
  /** Formatted body from the content admin; when present it replaces `body`. */
  rich?: RichText;
};

export type Guide = {
  slug: string;
  /** Article id on auraplex.com.my (/latestnews/nid/<id>/), for redirects. */
  legacyNid: number;
  /** ISO date the article was first published on the old site. */
  date: string;
  /** Hero image under /public. */
  image: string;
  /** Extra photos shown under the body. */
  gallery?: string[];
  /** Catalogue slugs for the related-machines block. */
  machines: string[];
  text: Record<GuideLocale, GuideText>;
  /** ISO time of the last edit in the admin (sitemap lastmod). */
  updatedAt?: string;
  /** Each photo's own alt text from the admin, keyed by the photo path as used
   *  in `image`/`gallery`. Renderers prefer photoAlt[path][locale], then
   *  photoAlt[path].en, then their generated text. */
  photoAlt?: Record<string, Partial<Record<'en' | 'ms' | 'zh', string>>>;
};

const HUB = '/products/labelling-machines';

export const GUIDES: Guide[] = [
  // ─────────────────────────────────────────────────────────────────────────
  {
    slug: 'what-is-a-labelling-machine',
    legacyNid: 200951,
    date: '2026-08-25',
    image: '/guides/what-is-a-labelling-machine.webp',
    machines: [
      'top-labelling-machine',
      'two-side-labelling-machine',
      'front-back-labelling-machine',
      'semi-auto-round-bottle-labelling-machine',
    ],
    text: {
      en: {
        title: 'What is a labelling machine and how does it work?',
        metaTitle: 'What Is a Labelling Machine and How Does It Work? | Auraplex',
        metaDescription:
          'A labelling machine applies labels to products automatically or semi-automatically. How it works, where labels go and how to choose one in Malaysia.',
        summary:
          'A labelling machine applies labels to products, containers or packaging automatically or semi-automatically, more efficiently, consistently and precisely than labelling by hand.',
        imageAlt: 'Auraplex labelling machine with touchscreen control and label roll',
        body: [
          {
            type: 'p',
            text: 'A labelling machine is equipment that applies labels to products, containers or packaging, either automatically or semi-automatically. It helps manufacturers label efficiently, consistently and precisely compared with applying labels by hand.',
          },
          { type: 'h2', text: 'Where can a labelling machine apply labels?' },
          {
            type: 'p',
            text: `Depending on the product and the labelling requirements, a labelling machine can apply labels to the **top, side, front, back or circumference** of a product. Typical applications are plastic bags, pouches, bottles, cans, jars, boxes, cartons, trays and other packaging. See our [top](${HUB}#top), [side](${HUB}#side) and [wrap-around](${HUB}#wrap) labelling machines.`,
          },
          { type: 'h2', text: 'How does a labelling machine work?' },
          { type: 'p', text: 'A labelling machine generally works like this:' },
          {
            type: 'ol',
            items: [
              'The product is loaded onto the machine.',
              'A product sensor detects its position.',
              'A label is dispensed from the label roll and applied accurately to the designated surface.',
              'The labelled product continues to the next stage of the production or packaging line.',
            ],
          },
          { type: 'h2', text: 'How we build our labelling machines' },
          {
            type: 'p',
            text: "Our process covers machine design, parts fabrication, machine assembly, programming, wiring and soldering, test runs, delivery, installation and after-sales support. Our in-house mechanical designers, programmers and wiring technicians work closely together to make sure each labelling machine fits the customer's requirements.",
          },
          { type: 'h2', text: 'Choosing the right labelling machine' },
          {
            type: 'p',
            text: `The right labelling machine depends on **product shape and size, label dimensions, labelling position, production speed and level of automation**. Auraplex provides a range of [labelling machines](${HUB}) and customized labelling solutions for different products and production requirements in Malaysia. Read more: [how to choose the right labelling machine](/guides/how-to-choose-a-labelling-machine).`,
          },
        ],
      },
      ms: {
        title: 'Apakah mesin pelabel dan bagaimana ia berfungsi?',
        metaTitle: 'Apakah Mesin Pelabel & Bagaimana Ia Berfungsi? | Auraplex',
        metaDescription:
          'Mesin pelabel menampal label pada produk secara automatik atau separa automatik. Ketahui cara ia berfungsi, kedudukan label dan cara memilihnya.',
        summary:
          'Mesin pelabel menampal label pada produk, bekas atau pembungkusan secara automatik atau separa automatik, dengan lebih cekap, konsisten dan tepat berbanding pelabelan secara manual.',
        imageAlt: 'Mesin pelabel Auraplex dengan skrin sentuh dan gulungan label',
        body: [
          {
            type: 'p',
            text: 'Mesin pelabel ialah peralatan yang menampal label pada produk, bekas atau pembungkusan, sama ada secara automatik atau separa automatik. Ia membantu pengeluar melabel dengan cekap, konsisten dan tepat berbanding menampal label dengan tangan.',
          },
          { type: 'h2', text: 'Di manakah mesin pelabel boleh menampal label?' },
          {
            type: 'p',
            text: `Bergantung pada produk dan keperluan pelabelan, mesin pelabel boleh menampal label pada **bahagian atas, sisi, depan, belakang atau keliling** produk. Aplikasi biasa termasuk beg plastik, pek, botol, tin, balang, kotak, karton, dulang dan pembungkusan lain. Lihat mesin pelabel [atas](${HUB}#top), [sisi](${HUB}#side) dan [balut keliling](${HUB}#wrap) kami.`,
          },
          { type: 'h2', text: 'Bagaimanakah mesin pelabel berfungsi?' },
          { type: 'p', text: 'Secara umumnya, mesin pelabel berfungsi seperti berikut:' },
          {
            type: 'ol',
            items: [
              'Produk dimuatkan ke atas mesin.',
              'Sensor produk mengesan kedudukannya.',
              'Label dikeluarkan daripada gulungan label dan ditampal dengan tepat pada permukaan yang ditetapkan.',
              'Produk yang telah dilabel bergerak ke peringkat seterusnya dalam barisan pengeluaran atau pembungkusan.',
            ],
          },
          { type: 'h2', text: 'Cara kami membina mesin pelabel' },
          {
            type: 'p',
            text: 'Proses kami merangkumi reka bentuk mesin, fabrikasi komponen, pemasangan mesin, penulisan program, pendawaian dan pematerian, ujian larian, penghantaran, pemasangan di tapak dan sokongan selepas jualan. Pereka mekanikal, pengaturcara dan juruteknik pendawaian dalaman kami bekerjasama rapat untuk memastikan setiap mesin pelabel sesuai dengan keperluan pelanggan.',
          },
          { type: 'h2', text: 'Memilih mesin pelabel yang sesuai' },
          {
            type: 'p',
            text: `Mesin pelabel yang sesuai bergantung pada **bentuk dan saiz produk, dimensi label, kedudukan label, kelajuan pengeluaran dan tahap automasi**. Auraplex menyediakan pelbagai [mesin pelabel](${HUB}) dan penyelesaian pelabelan tersuai untuk produk dan keperluan pengeluaran yang berbeza di Malaysia. Baca lanjut: [cara memilih mesin pelabel yang sesuai](/guides/how-to-choose-a-labelling-machine).`,
          },
        ],
      },
      zh: {
        title: '什么是贴标机？它如何工作？',
        metaTitle: '什么是贴标机？贴标机工作原理 | Auraplex',
        metaDescription:
          '贴标机以全自动或半自动方式将标签贴到产品、容器或包装上。了解贴标机的工作原理、可贴标位置，以及在马来西亚如何选择合适的贴标机。',
        summary:
          '贴标机以全自动或半自动方式将标签贴到产品、容器或包装上，比人工贴标更高效、更一致、更精准。',
        imageAlt: 'Auraplex 贴标机，配备触摸屏与标签卷',
        body: [
          {
            type: 'p',
            text: '贴标机是一种以全自动或半自动方式将标签贴到产品、容器或包装上的设备。与人工贴标相比，它能帮助制造商实现高效、一致且精准的贴标。',
          },
          { type: 'h2', text: '贴标机可以把标签贴在哪里？' },
          {
            type: 'p',
            text: `根据产品与贴标要求，贴标机可将标签贴在产品的**顶部、侧面、正面、背面或圆周**。典型应用包括塑料袋、袋装产品、瓶子、罐头、广口瓶、盒子、纸箱、托盘及其他包装。查看我们的[顶部](${HUB}#top)、[侧面](${HUB}#side)与[环绕](${HUB}#wrap)贴标机。`,
          },
          { type: 'h2', text: '贴标机如何工作？' },
          { type: 'p', text: '贴标机的一般工作流程如下：' },
          {
            type: 'ol',
            items: [
              '将产品送入机器。',
              '产品传感器检测产品位置。',
              '从标签卷上剥离标签，并准确贴到指定表面。',
              '贴好标签的产品继续进入生产线或包装线的下一道工序。',
            ],
          },
          { type: 'h2', text: '我们如何打造贴标机' },
          {
            type: 'p',
            text: '我们的流程涵盖机器设计、零件加工、整机装配、程序编写、布线与焊接、试运行、交付、安装及售后支持。我们的内部机械设计师、程序员与布线技术人员紧密合作，确保每台贴标机都符合客户需求。',
          },
          { type: 'h2', text: '如何选择合适的贴标机' },
          {
            type: 'p',
            text: `合适的贴标机取决于**产品形状与尺寸、标签尺寸、贴标位置、生产速度及自动化程度**。Auraplex 在马来西亚为不同产品与生产需求提供多种[贴标机](${HUB})及定制贴标方案。延伸阅读：[如何为您的产品选择合适的贴标机](/guides/how-to-choose-a-labelling-machine)。`,
          },
        ],
      },
    },
  },

  // ─────────────────────────────────────────────────────────────────────────
  {
    slug: 'how-to-choose-a-labelling-machine',
    legacyNid: 200961,
    date: '2026-08-25',
    image: '/guides/how-to-choose-a-labelling-machine.webp',
    machines: [
      'top-labelling-machine',
      'semi-auto-wrap-around-labelling-machine',
      'two-side-labelling-machine',
      'customized-top-labelling-machine',
    ],
    text: {
      en: {
        title: 'How to choose the right labelling machine for your product',
        metaTitle: 'How to Choose the Right Labelling Machine | Auraplex',
        metaDescription:
          'Choose a labelling machine by product shape and size, label specs, labelling position, speed and automation level. A practical guide from Auraplex.',
        summary:
          'The right labelling machine depends on your product shape and dimensions, label specifications, labelling position, production speed and level of automation.',
        imageAlt: 'Auraplex labelling machine with conveyor',
        body: [
          {
            type: 'p',
            text: 'Choosing the right labelling machine depends on your **product shape, product dimensions, label specifications, labelling position, production speed and level of automation**. The first step is to identify the surface of the product that needs the label: the top, side, front, back or circumference.',
          },
          { type: 'h2', text: 'Match the machine to your product' },
          {
            type: 'ul',
            items: [
              `**Flat products:** a [top labelling machine](/guides/what-is-a-top-labelling-machine) or [side labelling machine](${HUB}#side) may be suitable.`,
              '**Round or cylindrical products:** a [wrap-around labelling machine](/guides/what-is-a-wrap-around-labelling-machine) can apply the label around the product surface.',
              '**Labels on the front and back:** a [two-side labelling machine](/guides/what-is-a-two-side-labelling-machine) may be more appropriate.',
              '**Special or irregularly shaped products:** may need a [customized labelling machine](/products/customized-top-labelling-machine).',
            ],
          },
          { type: 'h2', text: 'Other things to consider' },
          {
            type: 'p',
            text: 'Also consider the **label size and material, product size, required labelling accuracy, production speed and the space available on your production line**. If your production volume is high, an automatic labelling machine can improve efficiency and reduce reliance on labour. For lower production volumes, a semi-automatic labelling machine may be the better choice. See [automatic vs semi-automatic labelling machines](/guides/automatic-vs-semi-automatic-labelling-machine).',
          },
          { type: 'h2', text: 'Get a recommendation' },
          {
            type: 'p',
            text: 'Auraplex offers **labelling machine consultation and customized solutions in Malaysia**. Send us your product samples, label samples, product dimensions and production requirements, and our team can recommend a suitable labelling machine for your application. You can also describe your line in the [Machine Finder](/machine-finder).',
          },
        ],
      },
      ms: {
        title: 'Cara memilih mesin pelabel yang sesuai untuk produk anda',
        metaTitle: 'Cara Memilih Mesin Pelabel yang Sesuai | Auraplex',
        metaDescription:
          'Pilih mesin pelabel mengikut bentuk dan saiz produk, spesifikasi label, kedudukan label, kelajuan dan tahap automasi. Panduan praktikal daripada Auraplex.',
        summary:
          'Mesin pelabel yang sesuai bergantung pada bentuk dan dimensi produk, spesifikasi label, kedudukan label, kelajuan pengeluaran dan tahap automasi.',
        imageAlt: 'Mesin pelabel Auraplex dengan konveyor',
        body: [
          {
            type: 'p',
            text: 'Memilih mesin pelabel yang sesuai bergantung pada **bentuk produk, dimensi produk, spesifikasi label, kedudukan label, kelajuan pengeluaran dan tahap automasi**. Langkah pertama ialah mengenal pasti permukaan produk yang perlu dilabel: bahagian atas, sisi, depan, belakang atau keliling.',
          },
          { type: 'h2', text: 'Padankan mesin dengan produk anda' },
          {
            type: 'ul',
            items: [
              `**Produk rata:** [mesin pelabel atas](/guides/what-is-a-top-labelling-machine) atau [mesin pelabel sisi](${HUB}#side) mungkin sesuai.`,
              '**Produk bulat atau silinder:** [mesin pelabel balut keliling](/guides/what-is-a-wrap-around-labelling-machine) boleh menampal label mengelilingi permukaan produk.',
              '**Label di depan dan belakang:** [mesin pelabel dua sisi](/guides/what-is-a-two-side-labelling-machine) mungkin lebih sesuai.',
              '**Produk berbentuk khas atau tidak sekata:** mungkin memerlukan [mesin pelabel tersuai](/products/customized-top-labelling-machine).',
            ],
          },
          { type: 'h2', text: 'Perkara lain yang perlu dipertimbangkan' },
          {
            type: 'p',
            text: 'Pertimbangkan juga **saiz dan bahan label, saiz produk, ketepatan pelabelan yang diperlukan, kelajuan pengeluaran dan ruang yang ada di barisan pengeluaran**. Jika jumlah pengeluaran tinggi, mesin pelabel automatik boleh meningkatkan kecekapan dan mengurangkan kebergantungan pada tenaga kerja. Untuk jumlah pengeluaran yang lebih rendah, mesin pelabel separa automatik mungkin pilihan yang lebih wajar. Lihat [mesin pelabel automatik vs separa automatik](/guides/automatic-vs-semi-automatic-labelling-machine).',
          },
          { type: 'h2', text: 'Dapatkan cadangan' },
          {
            type: 'p',
            text: 'Auraplex menawarkan **khidmat nasihat mesin pelabel dan penyelesaian tersuai di Malaysia**. Hantarkan sampel produk, sampel label, dimensi produk dan keperluan pengeluaran anda, dan pasukan kami boleh mencadangkan mesin pelabel yang sesuai untuk aplikasi anda. Anda juga boleh menerangkan barisan pengeluaran anda dalam [Pencari Mesin](/machine-finder).',
          },
        ],
      },
      zh: {
        title: '如何为您的产品选择合适的贴标机',
        metaTitle: '如何选择合适的贴标机 | Auraplex',
        metaDescription:
          '根据产品形状与尺寸、标签规格、贴标位置、生产速度和自动化程度选择贴标机。Auraplex 为马来西亚客户提供实用选购指南。',
        summary: '合适的贴标机取决于产品形状与尺寸、标签规格、贴标位置、生产速度及自动化程度。',
        imageAlt: '带输送带的 Auraplex 贴标机',
        body: [
          {
            type: 'p',
            text: '选择合适的贴标机取决于**产品形状、产品尺寸、标签规格、贴标位置、生产速度及自动化程度**。第一步是确定产品需要贴标的表面：顶部、侧面、正面、背面或圆周。',
          },
          { type: 'h2', text: '根据产品选择机型' },
          {
            type: 'ul',
            items: [
              `**平面产品：**可选用[顶部贴标机](/guides/what-is-a-top-labelling-machine)或[侧面贴标机](${HUB}#side)。`,
              '**圆形或圆柱形产品：**[环绕贴标机](/guides/what-is-a-wrap-around-labelling-machine)可将标签贴绕在产品表面。',
              '**需要正反面贴标的产品：**[双面贴标机](/guides/what-is-a-two-side-labelling-machine)可能更合适。',
              '**特殊或不规则形状的产品：**可能需要[定制贴标机](/products/customized-top-labelling-machine)。',
            ],
          },
          { type: 'h2', text: '其他需要考虑的因素' },
          {
            type: 'p',
            text: '您还应考虑**标签尺寸与材质、产品尺寸、所需贴标精度、生产速度以及生产线可用空间**。如果产量较高，全自动贴标机有助于提升效率、减少对人工的依赖；产量较低时，半自动贴标机可能更为合适。参阅[全自动与半自动贴标机对比](/guides/automatic-vs-semi-automatic-labelling-machine)。',
          },
          { type: 'h2', text: '获取选型建议' },
          {
            type: 'p',
            text: 'Auraplex 在马来西亚提供**贴标机咨询与定制方案**。请向我们提供产品样品、标签样品、产品尺寸及生产要求，我们的团队便可为您的应用推荐合适的贴标机方案。您也可以在[机型推荐](/machine-finder)中描述您的生产线。',
          },
        ],
      },
    },
  },

  // ─────────────────────────────────────────────────────────────────────────
  {
    slug: 'automatic-vs-semi-automatic-labelling-machine',
    legacyNid: 200963,
    date: '2026-08-25',
    image: '/guides/automatic-vs-semi-automatic-labelling-machine.webp',
    machines: [
      'semi-auto-wrap-around-labelling-machine',
      'semi-auto-round-bottle-labelling-machine',
      'vertical-wrap-around-labelling-machine',
      'top-labelling-machine-with-thermal-transfer-printer-auto-feeder',
    ],
    text: {
      en: {
        title: 'Automatic vs semi-automatic labelling machine: which is better?',
        metaTitle: 'Automatic vs Semi-Automatic Labelling Machine | Auraplex',
        metaDescription:
          'Automatic or semi-automatic labelling machine? Compare by production volume, product type, speed, labour and automation plans. Neither suits every line.',
        summary:
          'Neither option is better for every application. The choice depends on production volume, product type, labelling speed, available labour and how far you want to automate.',
        imageAlt: 'An automatic labelling machine beside a semi-automatic labelling machine',
        body: [
          {
            type: 'p',
            text: 'Choosing between an automatic and a semi-automatic labelling machine depends largely on your **production volume, product type, required labelling speed, available labour and level of automation**. Neither option is better for every application.',
          },
          { type: 'h2', text: 'Automatic labelling machines' },
          {
            type: 'p',
            text: 'An **automatic labelling machine** is designed to run with minimal operator intervention and can be integrated into an existing production line. It generally suits **medium to high production volumes**, where consistent labelling speed and efficiency are vital. An automatic system can also be integrated with filling machines, capping machines, sealing machines, expiry-date printers and other production-line equipment.',
          },
          { type: 'h2', text: 'Semi-automatic labelling machines' },
          {
            type: 'p',
            text: 'A **semi-automatic labelling machine** typically needs an operator to position or load the product by hand before the label is applied. It can be a practical solution for **small to medium production volumes**, products that need manual handling, or businesses that are not yet ready for full production-line automation. Examples include our [semi-auto wrap-around](/products/semi-auto-wrap-around-labelling-machine) and [semi-auto round bottle](/products/semi-auto-round-bottle-labelling-machine) labelling machines.',
          },
          { type: 'h2', text: 'How to decide' },
          {
            type: 'p',
            text: 'When selecting a machine, consider your **product shape and size, label specifications, production quantity, required speed, budget and future automation plans**. Auraplex can help evaluate your application and propose an automatic or semi-automatic labelling solution based on your actual production requirements.',
          },
        ],
      },
      ms: {
        title: 'Mesin pelabel automatik vs separa automatik: mana lebih baik?',
        metaTitle: 'Mesin Pelabel Automatik vs Separa Automatik | Auraplex',
        metaDescription:
          'Automatik atau separa automatik? Bandingkan mesin pelabel mengikut jumlah pengeluaran, jenis produk, kelajuan, tenaga kerja dan rancangan automasi.',
        summary:
          'Tiada pilihan yang terbaik untuk semua aplikasi. Ia bergantung pada jumlah pengeluaran, jenis produk, kelajuan pelabelan, tenaga kerja yang ada dan tahap automasi.',
        imageAlt: 'Mesin pelabel automatik di sebelah mesin pelabel separa automatik',
        body: [
          {
            type: 'p',
            text: 'Pilihan antara mesin pelabel automatik dan separa automatik sangat bergantung pada **jumlah pengeluaran, jenis produk, kelajuan pelabelan yang diperlukan, tenaga kerja yang ada dan tahap automasi**. Tiada pilihan yang lebih baik untuk setiap aplikasi.',
          },
          { type: 'h2', text: 'Mesin pelabel automatik' },
          {
            type: 'p',
            text: '**Mesin pelabel automatik** direka untuk beroperasi dengan campur tangan operator yang minimum dan boleh diintegrasikan ke dalam barisan pengeluaran sedia ada. Ia secara amnya sesuai untuk **jumlah pengeluaran sederhana hingga tinggi**, di mana kelajuan dan kecekapan pelabelan yang konsisten amat penting. Sistem automatik juga boleh diintegrasikan dengan mesin pengisian, mesin penutup, mesin pengedap, pencetak tarikh luput dan peralatan barisan pengeluaran yang lain.',
          },
          { type: 'h2', text: 'Mesin pelabel separa automatik' },
          {
            type: 'p',
            text: '**Mesin pelabel separa automatik** biasanya memerlukan operator untuk meletakkan atau memuatkan produk secara manual sebelum label ditampal. Ia boleh menjadi penyelesaian praktikal untuk **jumlah pengeluaran kecil hingga sederhana**, produk yang perlu dikendalikan secara manual, atau perniagaan yang belum bersedia untuk automasi barisan pengeluaran sepenuhnya. Contohnya, [Mesin Pelabel Balut Keliling Separa Auto](/products/semi-auto-wrap-around-labelling-machine) dan [Mesin Pelabel Botol Bulat Separa Auto](/products/semi-auto-round-bottle-labelling-machine) kami.',
          },
          { type: 'h2', text: 'Cara membuat keputusan' },
          {
            type: 'p',
            text: 'Semasa memilih mesin, pertimbangkan **bentuk dan saiz produk, spesifikasi label, kuantiti pengeluaran, kelajuan yang diperlukan, bajet dan rancangan automasi masa depan**. Auraplex boleh membantu menilai aplikasi anda dan mencadangkan penyelesaian pelabelan automatik atau separa automatik berdasarkan keperluan pengeluaran sebenar anda.',
          },
        ],
      },
      zh: {
        title: '全自动与半自动贴标机：哪种更好？',
        metaTitle: '全自动与半自动贴标机：哪种更好？| Auraplex',
        metaDescription:
          '全自动还是半自动贴标机？从产量、产品类型、贴标速度、人力与自动化规划进行比较。没有一种机型适合所有应用。',
        summary: '没有一种选择适合所有应用。关键在于产量、产品类型、贴标速度、可用人力以及自动化程度。',
        imageAlt: '全自动贴标机与半自动贴标机',
        body: [
          {
            type: 'p',
            text: '在全自动与半自动贴标机之间做选择，很大程度上取决于您的**产量、产品类型、所需贴标速度、可用人力及自动化程度**。没有一种选择适合所有应用。',
          },
          { type: 'h2', text: '全自动贴标机' },
          {
            type: 'p',
            text: '**全自动贴标机**设计为在极少人工干预下运行，并可集成到现有生产线中。它通常适用于**中高产量**、对贴标速度与效率一致性要求较高的场合。全自动系统还可与灌装机、旋盖机、封口机、日期打码机及其他生产线设备集成。',
          },
          { type: 'h2', text: '半自动贴标机' },
          {
            type: 'p',
            text: '**半自动贴标机**通常需要操作员在贴标前手动放置或上料。对于**中小产量**、需要人工处理的产品，或尚未准备好全面实现生产线自动化的企业，它是一种实用的方案。例如我们的[半自动环绕贴标机](/products/semi-auto-wrap-around-labelling-machine)与[半自动圆瓶贴标机](/products/semi-auto-round-bottle-labelling-machine)。',
          },
          { type: 'h2', text: '如何做出选择' },
          {
            type: 'p',
            text: '选择机器时，应综合考虑**产品形状与尺寸、标签规格、生产数量、所需速度、预算及未来的自动化计划**。Auraplex 可协助评估您的应用，并根据您的实际生产需求推荐全自动或半自动贴标方案。',
          },
        ],
      },
    },
  },

  // ─────────────────────────────────────────────────────────────────────────
  {
    slug: 'what-is-a-wrap-around-labelling-machine',
    legacyNid: 200965,
    date: '2026-08-25',
    image: '/guides/what-is-a-wrap-around-labelling-machine.webp',
    machines: [
      'semi-auto-round-bottle-labelling-machine',
      'semi-auto-wrap-around-labelling-machine',
      'vertical-wrap-around-labelling-machine',
      'two-in-one-wrap-around-side-labelling-machine',
    ],
    text: {
      en: {
        title: 'What is a wrap-around labelling machine?',
        metaTitle: 'What Is a Wrap-Around Labelling Machine? | Auraplex',
        metaDescription:
          'A wrap-around labelling machine applies a self-adhesive label around round bottles, jars, cans and tubes. How it works, where it is used and the options.',
        summary:
          'A wrap-around labelling machine applies a self-adhesive label around the circumference of a round or cylindrical product.',
        imageAlt: 'Auraplex wrap-around labelling machine',
        body: [
          {
            type: 'p',
            text: 'A wrap-around labelling machine applies a self-adhesive label around the circumference of a **round or cylindrical product**. The label wraps around the product surface for consistent, accurate positioning.',
          },
          { type: 'h2', text: 'Where it is used' },
          {
            type: 'p',
            text: 'Wrap-around labelling machines are commonly used for **round bottles, jars, cans, tubes and cylindrical containers** in food and beverages, cosmetics, pharmaceuticals, personal care, chemicals and other manufacturing.',
          },
          { type: 'h2', text: 'How it works' },
          {
            type: 'p',
            text: 'Once a product sensor detects the product, the machine dispenses the label from the label roll and applies it as the product rotates or is guided through the labelling mechanism. This positions the label accurately around the product.',
          },
          { type: 'h2', text: 'Configuration options' },
          {
            type: 'p',
            text: 'A wrap-around labelling machine can be configured for **product diameter, product height, label dimensions, labelling position and production speed**. Additional features such as a product separator or coding and printing systems can also be integrated to suit your requirements.',
          },
          {
            type: 'p',
            text: `Auraplex provides **wrap-around labelling machines and customized labelling solutions** for different cylindrical products and production requirements. We can run a labelling test on your product and offer a free consultation, so that we recommend the most suitable labelling solution. See all our [wrap-around labelling machines](${HUB}#wrap).`,
          },
        ],
      },
      ms: {
        title: 'Apakah mesin pelabel balut keliling?',
        metaTitle: 'Apakah Mesin Pelabel Balut Keliling? | Auraplex',
        metaDescription:
          'Mesin pelabel balut keliling menampal label pelekat mengelilingi botol bulat, balang, tin dan tiub. Cara ia berfungsi, kegunaan dan pilihan konfigurasi.',
        summary:
          'Mesin pelabel balut keliling menampal label pelekat mengelilingi lilitan produk yang bulat atau berbentuk silinder.',
        imageAlt: 'Mesin pelabel balut keliling Auraplex',
        body: [
          {
            type: 'p',
            text: 'Mesin pelabel balut keliling ialah mesin pelabel yang direka untuk menampal label pelekat mengelilingi lilitan **produk bulat atau berbentuk silinder**. Label dibalut mengelilingi permukaan produk untuk kedudukan yang konsisten dan tepat.',
          },
          { type: 'h2', text: 'Di mana ia digunakan' },
          {
            type: 'p',
            text: 'Mesin pelabel balut keliling biasa digunakan untuk **botol bulat, balang, tin, tiub dan bekas silinder** dalam industri makanan dan minuman, kosmetik, farmaseutikal, penjagaan diri, bahan kimia dan pembuatan lain.',
          },
          { type: 'h2', text: 'Cara ia berfungsi' },
          {
            type: 'p',
            text: 'Selepas sensor produk mengesan produk, mesin mengeluarkan label daripada gulungan label dan menampalnya pada produk semasa produk berputar atau dikawal melalui mekanisme pelabelan. Ini membolehkan label diletakkan dengan tepat mengelilingi produk.',
          },
          { type: 'h2', text: 'Pilihan konfigurasi' },
          {
            type: 'p',
            text: 'Mesin pelabel balut keliling boleh dikonfigurasikan mengikut **diameter produk, ketinggian produk, dimensi label, kedudukan label dan kelajuan pengeluaran**. Ciri tambahan seperti pemisah produk atau sistem pengekodan dan pencetakan juga boleh diintegrasikan mengikut keperluan.',
          },
          {
            type: 'p',
            text: `Auraplex menyediakan **mesin pelabel balut keliling dan penyelesaian pelabelan tersuai** untuk pelbagai produk silinder dan keperluan pengeluaran. Kami boleh menjalankan ujian pelabelan pada produk anda dan memberikan khidmat nasihat percuma bagi memastikan penyelesaian pelabelan yang paling sesuai dicadangkan. Lihat semua [mesin pelabel balut keliling](${HUB}#wrap) kami.`,
          },
        ],
      },
      zh: {
        title: '什么是环绕贴标机？',
        metaTitle: '什么是环绕贴标机？圆瓶贴标机介绍 | Auraplex',
        metaDescription:
          '环绕贴标机将不干胶标签贴绕在圆瓶、广口瓶、罐头与软管等圆柱形产品的圆周上。了解其工作原理、应用与配置选项。',
        summary: '环绕贴标机将不干胶标签贴绕在圆形或圆柱形产品的圆周上。',
        imageAlt: 'Auraplex 环绕贴标机',
        body: [
          {
            type: 'p',
            text: '环绕贴标机是一种将不干胶标签贴绕在**圆形或圆柱形产品**圆周上的贴标机。标签环绕贴合产品表面，定位一致且准确。',
          },
          { type: 'h2', text: '应用范围' },
          {
            type: 'p',
            text: '环绕贴标机常用于**圆瓶、广口瓶、罐头、软管及圆柱形容器**等产品，覆盖食品饮料、化妆品、制药、个人护理、化工及其他制造行业。',
          },
          { type: 'h2', text: '工作原理' },
          {
            type: 'p',
            text: '产品传感器检测到产品后，机器从标签卷上剥离标签，并在产品旋转或经贴标机构引导时将标签贴上，使标签准确地环绕定位在产品上。',
          },
          { type: 'h2', text: '配置选项' },
          {
            type: 'p',
            text: '环绕贴标机可根据**产品直径、产品高度、标签尺寸、贴标位置及生产速度**进行配置，并可按要求集成分瓶装置、打码或打印系统等附加功能。',
          },
          {
            type: 'p',
            text: `Auraplex 为各类圆柱形产品与生产需求提供**环绕贴标机及定制贴标方案**。我们可为您的产品进行贴标测试并提供免费咨询，确保为您推荐最合适的贴标方案。查看我们全部的[环绕贴标机](${HUB}#wrap)。`,
          },
        ],
      },
    },
  },

  // ─────────────────────────────────────────────────────────────────────────
  {
    slug: 'what-is-a-top-labelling-machine',
    legacyNid: 200966,
    date: '2026-08-25',
    image: '/guides/what-is-a-top-labelling-machine.webp',
    machines: [
      'top-labelling-machine',
      'standard-top-labelling-machine',
      'top-labelling-machine-with-thermal-transfer-printer-auto-feeder',
      'print-apply-top-labelling-machine',
    ],
    text: {
      en: {
        title: 'What is a top labelling machine?',
        metaTitle: 'What Is a Top Labelling Machine? | Auraplex',
        metaDescription:
          'A top labelling machine applies self-adhesive labels to the top of boxes, trays, lids and pouches. What it labels, how it works and line integration.',
        summary:
          'A top labelling machine applies self-adhesive labels to the top surface of products or packaging: flat, rectangular, square or other products with a suitable top surface.',
        imageAlt: 'Auraplex top labelling machine',
        body: [
          {
            type: 'p',
            text: 'A top labelling machine applies self-adhesive labels to the **top surface of products or packaging**. It is commonly used for flat, rectangular, square or other products with a top surface suitable for labelling.',
          },
          { type: 'h2', text: 'Products and labels' },
          {
            type: 'p',
            text: 'Top labelling machines are used for **carton boxes, trays, lids, pouches, plastic bags, food containers and other flat or semi-flat products**, across food and beverage, pharmaceutical, cosmetics, personal care and general manufacturing. Labels can include all types of self-adhesive stickers, holograms, barcodes and more.',
          },
          { type: 'h2', text: 'How it works' },
          {
            type: 'p',
            text: 'When a product sensor detects the product, the top labelling machine dispenses a label from the label roll and applies it accurately to the top surface. The system can be customized for different product sizes, label dimensions and production speeds to suit customer requirements.',
          },
          { type: 'h2', text: 'Production-line integration' },
          {
            type: 'p',
            text: 'A top labelling machine can also be integrated with **conveyor systems, coding or expiry-date printers and other production-line equipment** for a more efficient packaging process. For example, our [top labelling machine with thermal transfer printer and auto feeder](/products/top-labelling-machine-with-thermal-transfer-printer-auto-feeder) prints batch numbers and dates onto each label before applying it.',
          },
          {
            type: 'p',
            text: `Auraplex provides **top labelling machines and customized labelling solutions**. The right configuration depends on product shape and dimensions, label specifications, labelling position, production speed and automation requirements. See all our [top labelling machines](${HUB}#top).`,
          },
        ],
      },
      ms: {
        title: 'Apakah mesin pelabel atas?',
        metaTitle: 'Apakah Mesin Pelabel Atas? | Auraplex',
        metaDescription:
          'Mesin pelabel atas menampal label pelekat pada permukaan atas kotak, dulang, penutup dan pek. Kegunaan, cara ia berfungsi dan integrasi barisan.',
        summary:
          'Mesin pelabel atas menampal label pelekat pada permukaan atas produk atau pembungkusan: produk rata, segi empat tepat, segi empat sama atau yang mempunyai permukaan atas yang sesuai.',
        imageAlt: 'Mesin pelabel atas Auraplex',
        body: [
          {
            type: 'p',
            text: 'Mesin pelabel atas ialah mesin pelabel yang direka untuk menampal label pelekat pada **permukaan atas produk atau pembungkusan**. Ia biasa digunakan untuk produk rata, segi empat tepat, segi empat sama atau produk lain dengan permukaan atas yang sesuai untuk pelabelan.',
          },
          { type: 'h2', text: 'Produk dan label' },
          {
            type: 'p',
            text: 'Mesin pelabel atas boleh digunakan untuk **kotak karton, dulang, penutup, pek, beg plastik, bekas makanan dan produk rata atau separa rata yang lain**, dalam industri makanan dan minuman, farmaseutikal, kosmetik, penjagaan diri dan pembuatan am. Label boleh merangkumi semua jenis pelekat, hologram, kod bar dan lain-lain.',
          },
          { type: 'h2', text: 'Cara ia berfungsi' },
          {
            type: 'p',
            text: 'Apabila sensor produk mengesan produk, mesin pelabel atas mengeluarkan label daripada gulungan label dan menampalnya dengan tepat pada permukaan atas. Sistem ini boleh disesuaikan untuk pelbagai saiz produk, dimensi label dan kelajuan pengeluaran mengikut keperluan pelanggan.',
          },
          { type: 'h2', text: 'Integrasi barisan pengeluaran' },
          {
            type: 'p',
            text: 'Mesin pelabel atas juga boleh diintegrasikan dengan **sistem konveyor, pencetak kod atau tarikh luput dan peralatan barisan pengeluaran yang lain** untuk proses pembungkusan yang lebih cekap. Contohnya, [Mesin Pelabel Atas dengan Pencetak Pindah Terma & Penyuap Auto](/products/top-labelling-machine-with-thermal-transfer-printer-auto-feeder) kami mencetak nombor kelompok dan tarikh pada setiap label sebelum label ditampal.',
          },
          {
            type: 'p',
            text: `Auraplex menyediakan **mesin pelabel atas dan penyelesaian pelabelan tersuai**. Konfigurasi yang sesuai bergantung pada bentuk dan dimensi produk, spesifikasi label, kedudukan label, kelajuan pengeluaran dan keperluan automasi. Lihat semua [mesin pelabel atas](${HUB}#top) kami.`,
          },
        ],
      },
      zh: {
        title: '什么是顶部贴标机？',
        metaTitle: '什么是顶部贴标机（平面贴标机）？| Auraplex',
        metaDescription:
          '顶部贴标机将不干胶标签贴在纸箱、托盘、盖子与袋装产品的顶面。了解其适用产品、工作原理与生产线集成。',
        summary:
          '顶部贴标机将不干胶标签贴在产品或包装的顶面，适用于平面、长方形、方形或其他顶面适合贴标的产品。',
        imageAlt: 'Auraplex 顶部贴标机',
        body: [
          {
            type: 'p',
            text: '顶部贴标机是一种将不干胶标签贴在**产品或包装顶面**的贴标机，常用于平面、长方形、方形或其他顶面适合贴标的产品。',
          },
          { type: 'h2', text: '适用产品与标签' },
          {
            type: 'p',
            text: '顶部贴标机适用于**纸箱、托盘、盖子、袋装产品、塑料袋、食品容器及其他平面或半平面产品**，覆盖食品饮料、制药、化妆品、个人护理及一般制造行业。标签可包括各类不干胶贴纸、全息防伪标、条形码等。',
          },
          { type: 'h2', text: '工作原理' },
          {
            type: 'p',
            text: '当产品传感器检测到产品时，顶部贴标机从标签卷上剥离标签，并准确贴到产品顶面。系统可根据客户要求，针对不同产品尺寸、标签尺寸与生产速度进行定制。',
          },
          { type: 'h2', text: '生产线集成' },
          {
            type: 'p',
            text: '顶部贴标机还可与**输送系统、打码或日期打印机及其他生产线设备**集成，使包装流程更高效。例如我们的[带热转印打印机与自动送料器的顶部贴标机](/products/top-labelling-machine-with-thermal-transfer-printer-auto-feeder)，会在贴标前将批号与日期打印到每张标签上。',
          },
          {
            type: 'p',
            text: `Auraplex 提供**顶部贴标机及定制贴标方案**，可根据产品形状与尺寸、标签规格、贴标位置、生产速度及自动化要求选择合适的配置。查看我们全部的[顶部贴标机](${HUB}#top)。`,
          },
        ],
      },
    },
  },

  // ─────────────────────────────────────────────────────────────────────────
  {
    slug: 'what-is-a-two-side-labelling-machine',
    legacyNid: 202598,
    date: '2026-09-01',
    image: '/guides/what-is-a-two-side-labelling-machine.webp',
    gallery: [
      '/guides/what-is-a-two-side-labelling-machine-2.webp',
      '/guides/what-is-a-two-side-labelling-machine-3.webp',
    ],
    machines: [
      'two-side-labelling-machine',
      'front-back-labelling-machine',
      'two-side-labelling-machine-with-corner-press',
      'three-side-labelling-machine',
    ],
    text: {
      en: {
        title: 'What is a two-side labelling machine?',
        metaTitle: 'What Is a Two-Side Labelling Machine? | Auraplex',
        metaDescription:
          'A two-side labelling machine applies separate front and back labels to bottles, jars, containers and jerry cans at the same time. Uses and options.',
        summary:
          'A two-side labelling machine applies two separate self-adhesive labels to the front and back of the same product.',
        imageAlt: 'Auraplex two-side labelling machine',
        body: [
          {
            type: 'p',
            text: 'A two-side labelling machine is an automatic or semi-automatic labelling system that applies **two separate self-adhesive labels to the front and back of the same product**. It is commonly used when the packaging needs information, branding or regulatory details on both sides.',
          },
          { type: 'h2', text: 'Suitable products' },
          {
            type: 'p',
            text: 'This type of labelling machine suits **bottles, jars, containers, jerry cans and other products with suitable front and back surfaces**. Common applications include food and beverages, cosmetics, pharmaceuticals, personal care and chemical products.',
          },
          { type: 'h2', text: 'How it works' },
          {
            type: 'p',
            text: 'When the product sensor detects a product, the machine applies the front and back labels at the same time. Depending on the product shape and machine configuration, the system can be adjusted to keep **label position, spacing and alignment** consistent throughout production.',
          },
          { type: 'h2', text: 'Options' },
          {
            type: 'p',
            text: 'A two-side labelling machine can be customized for **product dimensions, label size, label position, production speed and automation requirements**. Additional systems such as product alignment devices, coding printers, barcode or QR-code systems and inspection or reject systems can also be integrated.',
          },
          {
            type: 'p',
            text: 'Auraplex provides **two-side labelling machines and customized labelling solutions in Malaysia**, serving customers across **West and East Malaysia**. We can assess your product and label samples to recommend a suitable configuration for your production requirements. See our [two-side labelling machine](/products/two-side-labelling-machine) and [front & back labelling machine](/products/front-back-labelling-machine).',
          },
        ],
      },
      ms: {
        title: 'Apakah mesin pelabel dua sisi?',
        metaTitle: 'Apakah Mesin Pelabel Dua Sisi? | Auraplex',
        metaDescription:
          'Mesin pelabel dua sisi menampal label depan dan belakang yang berasingan pada botol, balang, bekas dan tong jerry secara serentak. Kegunaan dan pilihan.',
        summary:
          'Mesin pelabel dua sisi menampal dua label pelekat yang berasingan pada bahagian depan dan belakang produk yang sama.',
        imageAlt: 'Mesin pelabel dua sisi Auraplex',
        body: [
          {
            type: 'p',
            text: 'Mesin pelabel dua sisi ialah sistem pelabelan automatik atau separa automatik yang menampal **dua label pelekat yang berasingan pada permukaan depan dan belakang produk yang sama**. Ia biasa digunakan apabila pembungkusan produk memerlukan maklumat, penjenamaan atau butiran peraturan pada kedua-dua belah.',
          },
          { type: 'h2', text: 'Produk yang sesuai' },
          {
            type: 'p',
            text: 'Mesin pelabel jenis ini sesuai untuk **botol, balang, bekas, tong jerry dan produk lain yang mempunyai permukaan depan dan belakang yang sesuai**. Aplikasi biasa termasuk makanan dan minuman, kosmetik, farmaseutikal, penjagaan diri dan produk kimia.',
          },
          { type: 'h2', text: 'Cara ia berfungsi' },
          {
            type: 'p',
            text: 'Apabila sensor produk mengesan produk, mesin menampal label depan dan belakang secara serentak. Bergantung pada bentuk produk dan konfigurasi mesin, sistem boleh dilaraskan untuk mengekalkan **kedudukan, jarak dan penjajaran label** yang konsisten sepanjang pengeluaran.',
          },
          { type: 'h2', text: 'Pilihan' },
          {
            type: 'p',
            text: 'Mesin pelabel dua sisi boleh disesuaikan mengikut **dimensi produk, saiz label, kedudukan label, kelajuan pengeluaran dan keperluan automasi**. Sistem tambahan seperti peranti penjajaran produk, pencetak kod, sistem kod bar atau kod QR serta sistem pemeriksaan atau penolakan juga boleh diintegrasikan.',
          },
          {
            type: 'p',
            text: 'Auraplex menyediakan **mesin pelabel dua sisi dan penyelesaian pelabelan tersuai di Malaysia**, untuk pelanggan di seluruh **Semenanjung dan Malaysia Timur**. Kami boleh menilai sampel produk dan label anda untuk mencadangkan konfigurasi yang sesuai dengan keperluan pengeluaran anda. Lihat [Mesin Pelabel Dua Sisi](/products/two-side-labelling-machine) dan [Mesin Pelabel Depan & Belakang](/products/front-back-labelling-machine) kami.',
          },
        ],
      },
      zh: {
        title: '什么是双面贴标机？',
        metaTitle: '什么是双面贴标机（正反面贴标）？| Auraplex',
        metaDescription:
          '双面贴标机在瓶子、广口瓶、容器与塑料桶的正面和背面同时贴上两张独立标签。了解其适用产品、工作原理与定制选项。',
        summary: '双面贴标机在同一产品的正面和背面贴上两张独立的不干胶标签。',
        imageAlt: 'Auraplex 双面贴标机',
        body: [
          {
            type: 'p',
            text: '双面贴标机是一种全自动或半自动贴标系统，用于**在同一产品的正面与背面贴上两张独立的不干胶标签**。当产品包装需要在两面标示信息、品牌或法规内容时，常会使用双面贴标机。',
          },
          { type: 'h2', text: '适用产品' },
          {
            type: 'p',
            text: '此类贴标机适用于**瓶子、广口瓶、容器、塑料桶及其他具有合适正反面的产品**，常见应用包括食品饮料、化妆品、制药、个人护理及化工产品。',
          },
          { type: 'h2', text: '工作原理' },
          {
            type: 'p',
            text: '产品传感器检测到产品后，机器同时贴上正面与背面标签。根据产品形状与机器配置，系统可调整以在整个生产过程中保持**标签位置、间距与对齐**的一致性。',
          },
          { type: 'h2', text: '配置选项' },
          {
            type: 'p',
            text: '双面贴标机可根据**产品尺寸、标签大小、贴标位置、生产速度及自动化要求**进行定制，并可集成产品对齐装置、打码机、条形码或二维码系统，以及检测或剔除系统等附加系统。',
          },
          {
            type: 'p',
            text: 'Auraplex 在马来西亚提供**双面贴标机及定制贴标方案**，服务**西马与东马**客户。我们可评估您的产品与标签样品，为您的生产需求推荐合适的配置。查看我们的[双面贴标机](/products/two-side-labelling-machine)与[正反面贴标机](/products/front-back-labelling-machine)。',
          },
        ],
      },
    },
  },

  // ─────────────────────────────────────────────────────────────────────────
  {
    slug: 'what-is-a-bottom-labelling-machine',
    legacyNid: 202609,
    date: '2026-09-01',
    image: '/guides/what-is-a-bottom-labelling-machine.webp',
    machines: ['bottom-labelling-machine', 'customized-bottom-labelling-machine'],
    text: {
      en: {
        title: 'What is a bottom labelling machine?',
        metaTitle: 'What Is a Bottom Labelling Machine? | Auraplex',
        metaDescription:
          'A bottom labelling machine applies self-adhesive labels to the underside of cartons, trays, containers and produce, for barcodes, batch codes and dates.',
        summary:
          'A bottom labelling machine applies a self-adhesive label to the bottom or underside of a product.',
        imageAlt: 'Auraplex bottom labelling machine',
        body: [
          {
            type: 'p',
            text: 'A bottom labelling machine is an automatic labelling system that applies a **self-adhesive label to the bottom or underside of a product**. It is commonly used when product information, identification, pricing, barcodes or other details need to go on the underside of the packaging.',
          },
          { type: 'h2', text: 'Suitable products and labels' },
          {
            type: 'p',
            text: 'Bottom labelling machines suit **carton boxes, trays, containers, pouches, vegetables, fruits and other products with a flat or accessible bottom surface**. They are used in food and beverages, cosmetics, pharmaceuticals, personal care and general manufacturing. Label information can include barcodes, batch codes, freshness dates, expiry dates, logistics marks and more.',
          },
          { type: 'h2', text: 'How it works' },
          {
            type: 'p',
            text: 'The bottom labelling machine dispenses a label from the label roll and applies it precisely to the underside of the product. Sensors and positioning mechanisms can be used to keep label placement consistent and accurate.',
          },
          { type: 'h2', text: 'Customization' },
          {
            type: 'p',
            text: 'A bottom labelling machine is customized around **product dimensions, product shape, label size, label position, production speed and the level of automation required**. Additional equipment such as coding printers, barcode or QR-code printers and inspection or reject systems can be integrated to suit the application.',
          },
          {
            type: 'p',
            text: 'Auraplex provides **bottom labelling machines and customized labelling solutions**. We can evaluate your product and label specifications and recommend a suitable labelling machine for your production requirements. See our [bottom labelling machine](/products/bottom-labelling-machine) and [customized bottom labelling machine](/products/customized-bottom-labelling-machine).',
          },
        ],
      },
      ms: {
        title: 'Apakah mesin pelabel bawah?',
        metaTitle: 'Apakah Mesin Pelabel Bawah? | Auraplex',
        metaDescription:
          'Mesin pelabel bawah menampal label pelekat pada bahagian bawah kotak, dulang, bekas dan hasil tani, untuk kod bar, kod kelompok dan tarikh.',
        summary: 'Mesin pelabel bawah menampal label pelekat pada bahagian bawah atau tapak produk.',
        imageAlt: 'Mesin pelabel bawah Auraplex',
        body: [
          {
            type: 'p',
            text: 'Mesin pelabel bawah ialah sistem pelabelan automatik yang menampal **label pelekat pada bahagian bawah atau tapak produk**. Ia biasa digunakan apabila maklumat produk, pengenalan, harga, kod bar atau butiran lain perlu diletakkan di bahagian bawah pembungkusan.',
          },
          { type: 'h2', text: 'Produk dan label yang sesuai' },
          {
            type: 'p',
            text: 'Mesin pelabel bawah sesuai untuk **kotak karton, dulang, bekas, pek, sayur-sayuran, buah-buahan dan produk lain dengan permukaan bawah yang rata atau mudah dicapai**. Ia digunakan dalam industri makanan dan minuman, kosmetik, farmaseutikal, penjagaan diri dan pembuatan am. Maklumat label boleh merangkumi kod bar, kod kelompok, tarikh kesegaran, tarikh luput, tanda logistik dan lain-lain.',
          },
          { type: 'h2', text: 'Cara ia berfungsi' },
          {
            type: 'p',
            text: 'Mesin pelabel bawah mengeluarkan label daripada gulungan label dan menampalnya dengan tepat pada bahagian bawah produk. Sensor dan mekanisme penentududukan boleh digunakan untuk memastikan kedudukan label yang konsisten dan tepat.',
          },
          { type: 'h2', text: 'Penyesuaian' },
          {
            type: 'p',
            text: 'Penyesuaian mesin pelabel bawah bergantung pada **dimensi produk, bentuk produk, saiz label, kedudukan label, kelajuan pengeluaran dan tahap automasi yang diperlukan**. Peralatan tambahan seperti pencetak kod, pencetak kod bar atau kod QR serta sistem pemeriksaan atau penolakan boleh diintegrasikan mengikut aplikasi pelanggan.',
          },
          {
            type: 'p',
            text: 'Auraplex menyediakan **mesin pelabel bawah dan penyelesaian pelabelan tersuai**. Kami boleh menilai spesifikasi produk dan label anda untuk mencadangkan mesin pelabel yang sesuai dengan keperluan pengeluaran anda. Lihat [Mesin Pelabel Bawah](/products/bottom-labelling-machine) dan [Mesin Pelabel Bawah Tersuai](/products/customized-bottom-labelling-machine) kami.',
          },
        ],
      },
      zh: {
        title: '什么是底部贴标机？',
        metaTitle: '什么是底部贴标机？| Auraplex',
        metaDescription:
          '底部贴标机将不干胶标签贴在纸箱、托盘、容器与蔬果等产品的底部，用于条形码、批号与日期标示。了解其应用与定制选项。',
        summary: '底部贴标机将不干胶标签贴在产品的底部或底面。',
        imageAlt: 'Auraplex 底部贴标机',
        body: [
          {
            type: 'p',
            text: '底部贴标机是一种全自动贴标系统，用于**将不干胶标签贴在产品底部或底面**。当产品信息、标识、价格、条形码或其他内容需要标示在包装底部时，常会使用底部贴标机。',
          },
          { type: 'h2', text: '适用产品与标签' },
          {
            type: 'p',
            text: '底部贴标机适用于**纸箱、托盘、容器、袋装产品、蔬菜、水果及其他底面平整或便于贴标的产品**，可用于食品饮料、化妆品、制药、个人护理及一般制造行业。标签内容可包括条形码、批号、保鲜日期、有效期、物流标记等。',
          },
          { type: 'h2', text: '工作原理' },
          {
            type: 'p',
            text: '底部贴标机从标签卷上剥离标签，并精准贴到产品底面。可采用传感器与定位机构，确保贴标位置一致、准确。',
          },
          { type: 'h2', text: '定制选项' },
          {
            type: 'p',
            text: '底部贴标机的定制取决于**产品尺寸、产品形状、标签大小、贴标位置、生产速度及所需自动化程度**。可根据客户的应用集成打码机、条形码或二维码打印机，以及检测或剔除系统等附加设备。',
          },
          {
            type: 'p',
            text: 'Auraplex 提供**底部贴标机及定制贴标方案**。我们可评估您的产品与标签规格，为您的生产需求推荐合适的贴标机方案。查看我们的[底部贴标机](/products/bottom-labelling-machine)与[定制底部贴标机](/products/customized-bottom-labelling-machine)。',
          },
        ],
      },
    },
  },

  // ─────────────────────────────────────────────────────────────────────────
  {
    slug: 'labelling-machine-vs-label-applicator',
    legacyNid: 205811,
    date: '2026-09-17',
    image: '/guides/labelling-machine-vs-label-applicator.webp',
    machines: [
      'flexy-applicator',
      'print-apply-labeller',
      'top-labelling-machine',
      'custom-top-labelling-machine-with-checking-system',
    ],
    text: {
      en: {
        title: "Labelling machine vs label applicator: what's the difference?",
        metaTitle: 'Labelling Machine vs Label Applicator | Auraplex',
        metaDescription:
          'A label applicator is the unit that applies the label; a labelling machine is a complete system that also handles the product. Which does your line need?',
        summary:
          'Both apply self-adhesive labels to products. They differ mainly in their level of automation, configuration and application.',
        imageAlt: 'A label applicator next to a complete labelling machine',
        body: [
          {
            type: 'p',
            text: 'A labelling machine and a label applicator are both used to apply self-adhesive labels to products. They differ mainly in their **level of automation, configuration and application**.',
          },
          { type: 'h2', text: 'What is a label applicator?' },
          {
            type: 'p',
            text: 'A label applicator is generally a system or device that dispenses labels and applies them to products. It can be installed on an existing conveyor, packaging machine or production line. Label applicators often suit customers who already have a product-handling system and only need the label application function. One example is our [Flexy Applicator](/products/flexy-applicator).',
          },
          { type: 'h2', text: 'What is a labelling machine?' },
          {
            type: 'p',
            text: 'A labelling machine is a more complete system. It can include the label applicator, conveyor, product positioning system, sensors and control system. Depending on the application, functions such as product separation, label inspection, printing, barcode or QR-code verification and automatic rejection can also be integrated.',
          },
          { type: 'h2', text: 'The difference in short' },
          {
            type: 'p',
            text: 'In simple terms, a label applicator is the component that applies the label, while a labelling machine can be a complete system designed to handle the product and apply the label accurately. The terms vary between manufacturers, though, and some suppliers use "label applicator" and "labelling machine" interchangeably.',
          },
          {
            type: 'p',
            text: `Auraplex provides automatic and customized labelling machines and labelling solutions. Our team can assess your product, label and existing production line to decide whether a standalone label applicator or a complete labelling machine suits you better. Browse our [labelling machines](${HUB}).`,
          },
        ],
      },
      ms: {
        title: 'Mesin pelabel vs aplikator label: apakah perbezaannya?',
        metaTitle: 'Mesin Pelabel vs Aplikator Label | Auraplex',
        metaDescription:
          'Aplikator label ialah unit yang menampal label; mesin pelabel ialah sistem lengkap yang turut mengendalikan produk. Mana satu yang barisan anda perlukan?',
        summary:
          'Kedua-duanya menampal label pelekat pada produk. Perbezaan utamanya ialah tahap automasi, konfigurasi dan aplikasi.',
        imageAlt: 'Aplikator label di sebelah mesin pelabel lengkap',
        body: [
          {
            type: 'p',
            text: 'Mesin pelabel dan aplikator label kedua-duanya digunakan untuk menampal label pelekat pada produk. Namun, perbezaan utamanya terletak pada **tahap automasi, konfigurasi dan aplikasi**.',
          },
          { type: 'h2', text: 'Apakah aplikator label?' },
          {
            type: 'p',
            text: 'Aplikator label secara amnya ialah sistem atau peranti yang mengeluarkan label dan menampalnya pada produk. Ia boleh dipasang pada konveyor, mesin pembungkusan atau barisan pengeluaran sedia ada. Aplikator label sering sesuai apabila pelanggan sudah mempunyai sistem pengendalian produk dan hanya memerlukan fungsi penampalan label. Contohnya, [Aplikator Flexy](/products/flexy-applicator) kami.',
          },
          { type: 'h2', text: 'Apakah mesin pelabel?' },
          {
            type: 'p',
            text: 'Mesin pelabel ialah sistem yang lebih lengkap yang boleh merangkumi aplikator label, konveyor, sistem penentududukan produk, sensor dan sistem kawalan. Bergantung pada aplikasi, fungsi tambahan seperti pemisahan produk, pemeriksaan label, pencetakan, pengesahan kod bar atau kod QR dan penolakan automatik juga boleh diintegrasikan.',
          },
          { type: 'h2', text: 'Perbezaannya secara ringkas' },
          {
            type: 'p',
            text: 'Secara ringkas, aplikator label ialah komponen yang menampal label, manakala mesin pelabel boleh menjadi sistem lengkap yang direka untuk mengendalikan produk dan menampal label dengan tepat. Walau bagaimanapun, istilah ini boleh berbeza antara pengeluar, dan sesetengah pembekal menggunakan "aplikator label" dan "mesin pelabel" secara bersilih ganti.',
          },
          {
            type: 'p',
            text: `Auraplex menyediakan mesin pelabel automatik dan tersuai serta penyelesaian pelabelan. Pasukan kami boleh menilai produk, label dan barisan pengeluaran sedia ada anda untuk menentukan sama ada aplikator label berasingan atau mesin pelabel lengkap lebih sesuai. Lihat semua [mesin pelabel](${HUB}) kami.`,
          },
        ],
      },
      zh: {
        title: '贴标机与标签施贴器：有什么区别？',
        metaTitle: '贴标机与标签施贴器的区别 | Auraplex',
        metaDescription:
          '标签施贴器是负责贴标的部件；贴标机则是同时处理产品的完整系统。了解两者区别，判断您的生产线需要哪一种。',
        summary: '两者都用于将不干胶标签贴到产品上，主要区别在于自动化程度、配置与应用。',
        imageAlt: '标签施贴器与完整贴标机对比',
        body: [
          {
            type: 'p',
            text: '贴标机与标签施贴器都用于将不干胶标签贴到产品上，但两者的主要区别在于**自动化程度、配置与应用**。',
          },
          { type: 'h2', text: '什么是标签施贴器？' },
          {
            type: 'p',
            text: '标签施贴器通常是一种出标并将标签贴到产品上的系统或装置，可安装在现有的输送带、包装机或生产线上。如果客户已有产品输送处理系统、只需要贴标功能，标签施贴器往往是合适的选择。例如我们的 [Flexy 施贴器](/products/flexy-applicator)。',
          },
          { type: 'h2', text: '什么是贴标机？' },
          {
            type: 'p',
            text: '贴标机是一套更完整的系统，可包括标签施贴器、输送带、产品定位系统、传感器及控制系统。根据应用需要，还可集成分料、标签检测、打印、条形码或二维码校验以及自动剔除等功能。',
          },
          { type: 'h2', text: '简而言之' },
          {
            type: 'p',
            text: '简单来说，标签施贴器是负责贴标的部件，而贴标机可以是一套能够处理产品并准确贴标的完整系统。不过，不同制造商的用语可能有所不同，有些供应商会将“标签施贴器”与“贴标机”混用。',
          },
          {
            type: 'p',
            text: `Auraplex 提供全自动及定制贴标机与贴标方案。我们的团队可评估您的产品、标签及现有生产线，判断独立的标签施贴器还是完整的贴标机更适合您。查看我们全部的[贴标机](${HUB})。`,
          },
        ],
      },
    },
  },
];

/** UI strings for the guides index, detail page and hub-page block. Kept here
 *  rather than in messages/*.json so the section is self-contained. */
export const GUIDE_UI: Record<
  GuideLocale,
  {
    crumb: string;
    eyebrow: string;
    indexTitle: string;
    indexSubtitle: string;
    readGuide: string;
    related: string;
    viewMachine: string;
    allMachines: string;
    talk: string;
    more: string;
    back: string;
    hubBody: string;
  }
> = {
  en: {
    crumb: 'Guides',
    eyebrow: 'Labelling guide',
    indexTitle: 'Labelling machine guides',
    indexSubtitle:
      'Straight answers to the questions buyers ask before choosing a labelling machine: what each type does, how it works and which one suits your product.',
    readGuide: 'Read the guide',
    related: 'Machines in this guide',
    viewMachine: 'View machine',
    allMachines: 'See all labelling machines',
    talk: 'Talk to us',
    more: 'More labelling guides',
    back: 'All guides',
    hubBody: 'New to labelling machines? Start with these short guides.',
  },
  ms: {
    crumb: 'Panduan',
    eyebrow: 'Panduan pelabelan',
    indexTitle: 'Panduan mesin pelabel',
    indexSubtitle:
      'Jawapan ringkas kepada soalan yang biasa ditanya sebelum memilih mesin pelabel: fungsi setiap jenis, cara ia berfungsi dan mana yang sesuai untuk produk anda.',
    readGuide: 'Baca panduan',
    related: 'Mesin dalam panduan ini',
    viewMachine: 'Lihat mesin',
    allMachines: 'Lihat semua mesin pelabel',
    talk: 'Hubungi kami',
    more: 'Lagi panduan pelabelan',
    back: 'Semua panduan',
    hubBody: 'Baru mengenali mesin pelabel? Mulakan dengan panduan ringkas ini.',
  },
  zh: {
    crumb: '指南',
    eyebrow: '贴标指南',
    indexTitle: '贴标机选购指南',
    indexSubtitle: '选购贴标机前常见问题的直接解答：各类贴标机的用途、工作原理，以及哪一种适合您的产品。',
    readGuide: '阅读指南',
    related: '本文提及的机器',
    viewMachine: '查看机型',
    allMachines: '查看全部贴标机',
    talk: '联系我们',
    more: '更多贴标指南',
    back: '全部指南',
    hubBody: '初次了解贴标机？从这些简短指南开始。',
  },
};

export function guideLocale(locale: string): GuideLocale {
  return locale === 'ms' || locale === 'zh' ? locale : 'en';
}

export function getGuide(slug: string): Guide | undefined {
  return GUIDES.find((g) => g.slug === slug);
}

/** A guide's text in `locale`, with its shared fields alongside. */
export function localizeGuide(g: Guide, locale: string) {
  return { ...g, ...g.text[guideLocale(locale)] };
}

export type LocalizedGuide = ReturnType<typeof localizeGuide>;
