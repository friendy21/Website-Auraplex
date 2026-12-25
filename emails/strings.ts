/**
 * Text of the emails visitors receive. They are rendered outside next-intl, so
 * the three languages live here instead of in messages/*.json.
 */
export type MailLocale = 'en' | 'ms' | 'zh';

type MailStrings = {
  contact: { subject: string; preview: string; heading: (name: string) => string; body: string };
  quote: {
    subject: string;
    preview: string;
    heading: (name: string) => string;
    body: string;
    machine: string;
  };
  internship: { subject: string; preview: string; heading: (name: string) => string; body: string };
  specs: {
    subject: (machine: string) => string;
    preview: (machine: string) => string;
    heading: (name: string) => string;
    body: (machine: string) => string;
    more: string;
  };
  /** Last line of every email: WhatsApp <number> · <call> <number> · <reply>. */
  reach: { call: string; reply: string };
};

export const MAIL_STRINGS: Record<MailLocale, MailStrings> = {
  en: {
    contact: {
      subject: 'Thanks — we received your message',
      preview: 'Auraplex received your message.',
      heading: (name) => `Thanks, ${name}.`,
      body: 'We received your message and will reply within one business day. For anything urgent, WhatsApp is fastest.',
    },
    quote: {
      subject: 'Thanks — we received your quote request',
      preview: 'Auraplex received your quote request — engineer reply within one business day.',
      heading: (name) => `Thanks, ${name}. We have it.`,
      body: 'An Auraplex engineer will reply within one business day with a detailed proposal, payment terms, and installation timeline.',
      machine: 'Requested machine',
    },
    internship: {
      subject: 'Thanks — we received your internship application',
      preview: 'Auraplex received your internship application.',
      heading: (name) => `Thanks, ${name}.`,
      body: 'We received your internship application. We review every CV within 5 business days and reply either way.',
    },
    specs: {
      subject: (machine) => `${machine} — we received your specification request`,
      preview: (machine) => `An engineer will follow up with the ${machine} specifications.`,
      heading: (name) => `Thanks, ${name}.`,
      body: (machine) =>
        `We received your request for the ${machine} specifications. An Auraplex engineer will follow up with you and send them.`,
      more: 'Want to talk through dimensions, throughput, or a custom configuration? Here is how to reach us.',
    },
    reach: { call: 'Call', reply: 'Or reply to this email' },
  },
  ms: {
    contact: {
      subject: 'Terima kasih — kami telah menerima mesej anda',
      preview: 'Auraplex telah menerima mesej anda.',
      heading: (name) => `Terima kasih, ${name}.`,
      body: 'Kami telah menerima mesej anda dan akan membalas dalam masa satu hari bekerja. Untuk hal yang mendesak, WhatsApp ialah cara terpantas.',
    },
    quote: {
      subject: 'Terima kasih — kami telah menerima permintaan sebut harga anda',
      preview: 'Auraplex telah menerima permintaan sebut harga anda — jurutera akan membalas dalam masa satu hari bekerja.',
      heading: (name) => `Terima kasih, ${name}. Permintaan anda telah kami terima.`,
      body: 'Jurutera Auraplex akan membalas dalam masa satu hari bekerja dengan cadangan terperinci, terma pembayaran dan jadual pemasangan.',
      machine: 'Mesin yang diminta',
    },
    internship: {
      subject: 'Terima kasih — kami telah menerima permohonan latihan industri anda',
      preview: 'Auraplex telah menerima permohonan latihan industri anda.',
      heading: (name) => `Terima kasih, ${name}.`,
      body: 'Kami telah menerima permohonan latihan industri anda. Kami menyemak setiap CV dalam masa 5 hari bekerja dan akan membalas, sama ada berjaya atau tidak.',
    },
    specs: {
      subject: (machine) => `${machine} — kami telah menerima permintaan spesifikasi anda`,
      preview: (machine) => `Jurutera akan menghubungi anda dengan spesifikasi ${machine}.`,
      heading: (name) => `Terima kasih, ${name}.`,
      body: (machine) =>
        `Kami telah menerima permintaan anda untuk spesifikasi ${machine}. Jurutera Auraplex akan menghubungi anda dan menghantar spesifikasi tersebut.`,
      more: 'Ingin berbincang tentang dimensi, kelajuan atau konfigurasi tersuai? Berikut cara menghubungi kami.',
    },
    reach: { call: 'Telefon', reply: 'Atau balas e-mel ini' },
  },
  zh: {
    contact: {
      subject: '感谢您的留言，我们已收到',
      preview: 'Auraplex 已收到您的留言。',
      heading: (name) => `${name}，感谢您的留言。`,
      body: '我们已收到您的留言，将在一个工作日内回复您。如有急事，通过 WhatsApp 联系最快。',
    },
    quote: {
      subject: '感谢您，我们已收到您的报价请求',
      preview: 'Auraplex 已收到您的报价请求，工程师将在一个工作日内回复。',
      heading: (name) => `${name}，感谢您。我们已收到您的请求。`,
      body: 'Auraplex 工程师将在一个工作日内回复您，并提供详细方案、付款条款和安装时间表。',
      machine: '所需机型',
    },
    internship: {
      subject: '感谢您，我们已收到您的实习申请',
      preview: 'Auraplex 已收到您的实习申请。',
      heading: (name) => `${name}，感谢您的申请。`,
      body: '我们已收到您的实习申请。我们会在 5 个工作日内审阅每份简历，无论结果如何都会回复您。',
    },
    specs: {
      subject: (machine) => `${machine}：我们已收到您的规格资料请求`,
      preview: (machine) => `工程师会与您跟进，并提供${machine}的规格资料。`,
      heading: (name) => `${name}，感谢您。`,
      body: (machine) =>
        `我们已收到您索取${machine}规格资料的请求。Auraplex 工程师会与您跟进，并将资料发送给您。`,
      more: '想进一步了解尺寸、产能或定制配置？可通过以下方式联系我们。',
    },
    reach: { call: '致电', reply: '或直接回复此邮件' },
  },
};
