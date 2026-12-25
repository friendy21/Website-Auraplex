import { Heading, Text } from '@react-email/components';
import { EmailShell, ReachUs } from './_layout';
import { MAIL_STRINGS, type MailLocale } from './strings';

const PAL = {
  ink: '#181b20',
  body: '#3e444d',
} as const;

export default function InternshipAck({
  name = 'there',
  locale = 'en',
}: {
  name?: string;
  locale?: MailLocale;
}) {
  const t = MAIL_STRINGS[locale].internship;
  return (
    <EmailShell preview={t.preview} locale={locale}>
      <Heading style={{ fontFamily: 'Georgia, serif', fontSize: 32, lineHeight: 1.1, color: PAL.ink, marginTop: 32, marginBottom: 16 }}>
        {t.heading(name)}
      </Heading>
      <Text style={{ color: PAL.body, lineHeight: 1.7, fontSize: 16 }}>
        {t.body}
      </Text>
      <ReachUs locale={locale} />
    </EmailShell>
  );
}
