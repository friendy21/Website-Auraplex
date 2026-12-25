import type { AbstractIntlMessages } from 'next-intl';

/**
 * The part of messages/*.json that client components can read, for the
 * NextIntlClientProvider in app/[locale]/layout.tsx. What is passed there is
 * sent with every page, and half of the file is text that only server
 * components print.
 *
 * Listed is what to leave out, so a new group of messages works everywhere
 * until someone decides it is server-only. If a client component starts using
 * one of these, take it off the list: next-intl prints the key instead of the
 * text otherwise.
 */
export function clientMessages(messages: AbstractIntlMessages): AbstractIntlMessages {
  const { meta, footer, page2026, labellingLanding, legal, notFound, pages, ...rest } = messages;
  void [meta, footer, page2026, labellingLanding, legal, notFound];
  // The enquiry router on the contact page is the one client part in `pages`.
  return { ...rest, pages: { contact: (pages as AbstractIntlMessages).contact } };
}
