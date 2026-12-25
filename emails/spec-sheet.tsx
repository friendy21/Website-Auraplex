import { Heading, Hr, Text } from '@react-email/components';
import { EmailShell, ReachUs } from './_layout';
import { MAIL_STRINGS, type MailLocale } from './strings';

const PAL = {
  ink: '#181b20',
  body: '#3e444d',
  border: '#e7eaee',
} as const;

/**
 * Confirms a specification request. There are no spec-sheet files yet, so this
 * must not say one is attached or offer a download: an engineer sends the details.
 */
export default function SpecSheet({
  name = 'there',
  productName,
  locale = 'en',
}: {
  name?: string;
  productName: string;
  locale?: MailLocale;
}) {
  const t = MAIL_STRINGS[locale].specs;
  return (
    <EmailShell preview={t.preview(productName)} locale={locale}>
      <Heading style={{ fontFamily: 'Georgia, serif', fontSize: 30, lineHeight: 1.1, color: PAL.ink, marginTop: 32, marginBottom: 12 }}>
        {t.heading(name)}
      </Heading>
      <Text style={{ color: PAL.body, lineHeight: 1.7, fontSize: 16 }}>
        {t.body(productName)}
      </Text>
      <Hr style={{ borderColor: PAL.border, margin: '24px 0' }} />
      <Text style={{ fontSize: 14, color: PAL.body, lineHeight: 1.7 }}>
        {t.more}
      </Text>
      <ReachUs locale={locale} />
    </EmailShell>
  );
}
