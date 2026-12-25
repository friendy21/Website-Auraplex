import { Body, Container, Head, Html, Link, Preview, Section, Tailwind, Text } from '@react-email/components';
import type { ReactNode } from 'react';
import { BUILT_IN_BUSINESS, SALES_CONTACTS, telHref } from '@/lib/content/business';
import { MAIL_STRINGS, type MailLocale } from './strings';

// Email-safe palette literals (clients ignore CSS variables, so we inline).
const PAL = {
  paper: '#f4f6f8',
  surface: '#ffffff',
  border: '#e7eaee',     // neutral-100
  mute: '#8d949d',       // neutral-400
  body: '#3e444d',       // neutral-700
  link: '#1b6fa8',
} as const;

/** How to reach a person — closes every email a visitor receives. */
export function ReachUs({ locale }: { locale: MailLocale }) {
  const t = MAIL_STRINGS[locale].reach;
  const [whatsapp] = SALES_CONTACTS;
  const hotline = BUILT_IN_BUSINESS.salesHotline ?? BUILT_IN_BUSINESS.phone;
  return (
    <Text style={{ fontSize: 14, color: PAL.body, lineHeight: 1.7 }}>
      WhatsApp{' '}
      <Link href={`https://wa.me/${whatsapp.wa}`} style={{ color: PAL.link }}>{whatsapp.phone}</Link>
      {' · '}
      {t.call}{' '}
      <Link href={telHref(hotline)} style={{ color: PAL.link }}>{hotline}</Link>
      {' · '}
      {t.reply}
    </Text>
  );
}

export function EmailShell({
  preview,
  locale = 'en',
  children,
}: {
  preview: string;
  locale?: MailLocale;
  children: ReactNode;
}) {
  return (
    <Html lang={locale}>
      <Head />
      <Preview>{preview}</Preview>
      <Tailwind>
        <Body style={{ backgroundColor: PAL.paper, fontFamily: 'Inter, sans-serif', padding: '32px 0' }}>
          <Container style={{ maxWidth: 560, margin: '0 auto', background: PAL.surface, padding: 40, border: `1px solid ${PAL.border}` }}>
            <Section>
              <Text style={{ fontFamily: 'Berkeley Mono, monospace', fontSize: 11, letterSpacing: 3, textTransform: 'uppercase', color: PAL.mute, margin: 0 }}>
                ▪ Auraplex · Made in Malaysia
              </Text>
            </Section>
            {children}
            <Section style={{ borderTop: `1px solid ${PAL.border}`, marginTop: 40, paddingTop: 24 }}>
              <Text style={{ fontSize: 11, color: PAL.mute, fontFamily: 'Berkeley Mono, monospace', margin: 0 }}>
                Auraplex SDN BHD · Seri Kembangan · Selangor · 1700-82-6502 · sales.auraplex@gmail.com
              </Text>
            </Section>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}
