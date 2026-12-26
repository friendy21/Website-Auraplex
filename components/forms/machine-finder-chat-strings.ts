/**
 * Strings for the Machine Finder that the shared message files do not have:
 * the "Start over" control, the link to browse every machine, the character
 * counter, the status text and the WhatsApp message that carries the visitor's
 * requirements. Kept next to the component so the message files stay untouched;
 * anything already in `forms.*` is still read from there.
 */

export type FinderLocale = 'en' | 'ms' | 'zh';

export type FinderStrings = {
  startOver: string;
  browseAll: string;
  /** Screen-reader text for the character counter. */
  counterLabel: (used: number, max: number) => string;
  /** Shown once the answer takes longer than usual. */
  stillWorking: string;
  /** The server never answered within the client's patience. */
  timeout: string;
  /** Pre-filled WhatsApp message. `summary` is what the visitor wrote, `machine` the machine suggested (if any). */
  whatsappMessage: (summary: string, machine?: string) => string;
  /** Label of the notice that a rules answer is a first suggestion that the team will confirm. */
  confirmNote: string;
};

const STRINGS: Record<FinderLocale, FinderStrings> = {
  en: {
    startOver: 'Start over',
    browseAll: 'Browse all machines',
    counterLabel: (used, max) => `${used} of ${max} characters`,
    stillWorking: 'Still working on it…',
    timeout: '— This is taking longer than expected. Try again, or WhatsApp us and we will help directly.',
    whatsappMessage: (summary, machine) =>
      machine
        ? `Hi Auraplex, I used the Machine Finder and was shown the ${machine}. My requirements: ${summary}`
        : `Hi Auraplex, I used the Machine Finder. My requirements: ${summary}`,
    confirmNote: 'A first suggestion from your description. Our team confirms the final fit.',
  },
  ms: {
    startOver: 'Mula semula',
    browseAll: 'Lihat semua mesin',
    counterLabel: (used, max) => `${used} daripada ${max} aksara`,
    stillWorking: 'Masih memproses…',
    timeout: '— Ini mengambil masa lebih lama daripada biasa. Cuba lagi, atau WhatsApp kami dan kami akan membantu terus.',
    whatsappMessage: (summary, machine) =>
      machine
        ? `Hai Auraplex, saya menggunakan Pencari Mesin dan dicadangkan ${machine}. Keperluan saya: ${summary}`
        : `Hai Auraplex, saya menggunakan Pencari Mesin. Keperluan saya: ${summary}`,
    confirmNote: 'Cadangan pertama berdasarkan huraian anda. Pasukan kami akan mengesahkan kesesuaian akhir.',
  },
  zh: {
    startOver: '重新开始',
    browseAll: '浏览全部机器',
    counterLabel: (used, max) => `已输入 ${used} 字，上限 ${max} 字`,
    stillWorking: '仍在处理中…',
    timeout: '— 这次花的时间比预期更长。请重试，或通过 WhatsApp 联系我们，我们会直接协助您。',
    whatsappMessage: (summary, machine) =>
      machine
        ? `您好 Auraplex，我使用了机型推荐功能，系统推荐了 ${machine}。我的需求：${summary}`
        : `您好 Auraplex，我使用了机型推荐功能。我的需求：${summary}`,
    confirmNote: '这是根据您的描述给出的初步建议，最终是否合适由我们的团队确认。',
  },
};

export function finderStrings(locale: string): FinderStrings {
  return STRINGS[locale === 'ms' || locale === 'zh' ? locale : 'en'];
}
