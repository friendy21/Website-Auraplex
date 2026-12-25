/**
 * Strings for the chat widget's newer states (slow answer, timeout, stop,
 * empty answer, New chat, unread). They live here, not in messages/*.json,
 * because that folder belongs to the content team and this widget must not
 * wait on it. Everything the widget already had (errors, retry, labels, the
 * WhatsApp button, starters) still comes from the `faqChat` messages; where a
 * state has no string here the widget falls back to those keys.
 *
 * Plain TypeScript, no React or next-intl, so a script can import it.
 */

export type ChatLocale = 'en' | 'ms' | 'zh';

export type ChatStrings = {
  /** Accessible name of the message list (role="log"). */
  logLabel: string;
  newChat: string;
  /** Shown after about 6 seconds without an answer. */
  slow: string;
  stop: string;
  stopAria: string;
  /** The 32 second client deadline ran out. */
  timeout: string;
  /** The visitor pressed Stop. */
  stopped: string;
  /** The service answered but with nothing to show. */
  emptyAnswer: string;
  /** Rate limit: when the Retry button works again. */
  retryIn: (seconds: number) => string;
  /** Read out by screen readers when an answer arrives while the panel is closed. */
  unreadStatus: string;
  /** Description of the composer once the counter is showing. */
  charCount: (used: number, max: number) => string;
  limitReached: string;
};

const EN: ChatStrings = {
  logLabel: 'Conversation',
  newChat: 'New chat',
  slow: 'Still working on it. Some questions take up to half a minute.',
  stop: 'Stop',
  stopAria: 'Stop waiting for the answer',
  timeout:
    'This is taking longer than expected, so I stopped waiting. Please try again, or ask our team on WhatsApp.',
  stopped: 'Stopped. You can try again, or ask our team on WhatsApp.',
  emptyAnswer:
    "Sorry, I couldn't put an answer together this time. Please try again, or ask our team on WhatsApp.",
  retryIn: (n) => `You can try again in about ${n} seconds.`,
  unreadStatus: 'The Auraplex assistant has replied. Open the chat to read the answer.',
  charCount: (used, max) => `${used} of ${max} characters`,
  limitReached: 'Character limit reached.',
};

const MS: ChatStrings = {
  logLabel: 'Perbualan',
  newChat: 'Sembang baharu',
  slow: 'Masih memproses. Sesetengah soalan mengambil masa sehingga setengah minit.',
  stop: 'Henti',
  // Starts with the visible word ("Henti") so the accessible name contains the
  // visible label, which speech-control users rely on (WCAG label-in-name).
  stopAria: 'Henti menunggu jawapan',
  timeout:
    'Ini mengambil masa lebih lama daripada dijangka, jadi saya berhenti menunggu. Sila cuba lagi, atau tanya pasukan kami di WhatsApp.',
  stopped: 'Dihentikan. Anda boleh cuba lagi, atau tanya pasukan kami di WhatsApp.',
  emptyAnswer:
    'Maaf, saya tidak dapat menyediakan jawapan kali ini. Sila cuba lagi, atau tanya pasukan kami di WhatsApp.',
  retryIn: (n) => `Anda boleh cuba lagi dalam kira-kira ${n} saat.`,
  unreadStatus: 'Pembantu Auraplex telah membalas. Buka sembang untuk membaca jawapan.',
  charCount: (used, max) => `${used} daripada ${max} aksara`,
  limitReached: 'Had aksara telah dicapai.',
};

const ZH: ChatStrings = {
  logLabel: '对话记录',
  newChat: '新对话',
  slow: '仍在处理中。有些问题最多需要半分钟。',
  stop: '停止',
  stopAria: '停止等待回答',
  timeout: '等待时间比预期更长，已停止等待。请重试，或通过 WhatsApp 联系我们的团队。',
  stopped: '已停止。您可以重试，或通过 WhatsApp 联系我们的团队。',
  emptyAnswer: '抱歉，这次没能整理出答案。请重试，或通过 WhatsApp 联系我们的团队。',
  retryIn: (n) => `约 ${n} 秒后可以再试。`,
  unreadStatus: 'Auraplex 助手已回复。打开聊天窗口查看回答。',
  charCount: (used, max) => `已输入 ${used} 个字符，上限 ${max} 个`,
  limitReached: '已达到字数上限。',
};

const TABLE: Record<ChatLocale, ChatStrings> = { en: EN, ms: MS, zh: ZH };

/** The strings for a page locale; an unknown locale gets English. */
export function chatStrings(locale: string): ChatStrings {
  return TABLE[locale as ChatLocale] ?? EN;
}
