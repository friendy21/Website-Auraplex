import { Heading, Section, Text, Hr } from '@react-email/components';
import { EmailShell, ReachUs } from './_layout';
import { MAIL_STRINGS, type MailLocale } from './strings';

const PAL = {
  ink: '#181b20',
  body: '#3e444d',       // neutral-700
  mute: '#8d949d',       // neutral-400
  border: '#e7eaee',     // neutral-100
  signal: '#2796df',
} as const;

export default function QuoteAck({
  name = 'there',
  productName,
  monthlyPrice,
  locale = 'en',
}: {
  name?: string;
  productName?: string;
  monthlyPrice?: number;
  locale?: MailLocale;
}) {
  const t = MAIL_STRINGS[locale].quote;
  return (
    <EmailShell preview={t.preview} locale={locale}>
      <Heading style={{ fontFamily: 'Georgia, serif', fontSize: 32, lineHeight: 1.1, letterSpacing: '-0.02em', color: PAL.ink, marginTop: 32, marginBottom: 16 }}>
        {t.heading(name)}
      </Heading>
      <Text style={{ color: PAL.body, lineHeight: 1.7, fontSize: 16 }}>
        {t.body}
      </Text>
      {productName && (
        <>
          <Hr style={{ borderColor: PAL.border, margin: '24px 0' }} />
          <Section>
            <Text style={{ fontFamily: 'Berkeley Mono, monospace', fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', color: PAL.mute, margin: 0 }}>
              {t.machine}
            </Text>
            <Text style={{ fontSize: 18, color: PAL.ink, margin: '4px 0 0' }}>{productName}</Text>
            {monthlyPrice && (
              <Text style={{ fontFamily: 'Berkeley Mono, monospace', color: PAL.signal, fontSize: 14 }}>
                Indicative RM {monthlyPrice.toLocaleString()} — final quote in proposal
              </Text>
            )}
          </Section>
        </>
      )}
      <Hr style={{ borderColor: PAL.border, margin: '24px 0' }} />
      <ReachUs locale={locale} />
    </EmailShell>
  );
}
