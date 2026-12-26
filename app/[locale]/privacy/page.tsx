import { PlainLink as Link } from '@/lib/navigation';
import { getBusinessDetails, oneLineAddress } from '@/lib/content/settings';
import { setRequestLocale } from 'next-intl/server';
import { Reveal } from '@/components/motion/reveal';
import { LegalLanguageNotice } from '@/components/content/legal-language-notice';
import { Button } from '@/components/primitives/button';
import { buildMetadata, localizedMeta, ogLocale, SITE_HOST } from '@/lib/seo';

const LAST_UPDATED = '26 December 2026';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const meta = localizedMeta('privacy', locale);
  return buildMetadata({
    title: meta.title,
    description: meta.description,
    path: `/${locale}/privacy`,
    locale: ogLocale(locale),
    // The body is English on every locale (only a notice is translated).
    englishOnly: true,
  });
}

export default async function PrivacyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const business = await getBusinessDetails();

  return (
    <article
      // The body is English whatever the page language; say so for screen readers.
      lang="en"
      className="mx-auto max-w-3xl px-6 lg:px-12 pt-40 pb-20 md:pb-32"
    >
      <Reveal variant="up">
        <div className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-6 flex items-center gap-3">
          <span className="h-px w-12 bg-[color:var(--color-signal)]" />
          Privacy Policy
        </div>
        <h1 className="font-display text-[clamp(2.5rem,7vw,6rem)] tracking-[-0.03em] leading-[0.95] mb-6">
          Privacy policy.
        </h1>
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[color:var(--color-steel)] mb-12">
          Last updated · {LAST_UPDATED}
        </p>
      </Reveal>

      <LegalLanguageNotice locale={locale} />

      <Reveal variant="up" delay={100}>
        <div className="border border-[color:var(--color-signal)]/40 bg-[color:var(--color-signal)]/5 p-8 mb-12">
          <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-3">
            In short
          </div>
          <p className="prose-editorial text-[color:var(--color-paper)]">
            We collect what you send us through our forms, WhatsApp or our AI
            assistant (so we can reply), plus basic technical data needed to
            run and protect the site. Form submissions are delivered to our
            sales inbox by email; they are not kept in a website database. We
            don&apos;t sell your data, we don&apos;t use advertising or
            tracking cookies, and you can ask us to show, correct or delete
            what we hold at any time. This policy explains the details, in line
            with Malaysia&apos;s Personal Data Protection Act 2010 (PDPA).
          </p>
        </div>
      </Reveal>

      <Reveal variant="up" delay={150} className="space-y-10">
        <Section title="1. Who we are">
          <p>
            This site, <strong>{SITE_HOST}</strong>, is operated by{' '}
            <strong>Auraplex SDN BHD</strong> (&ldquo;Auraplex&rdquo;,
            &ldquo;we&rdquo;, &ldquo;us&rdquo;), a company registered in
            Malaysia, at {oneLineAddress(business)}. For data-protection matters we are
            the data controller responsible for your personal data, and you can
            reach us at{' '}
            <MailLink to={business.email} />.
          </p>
        </Section>

        <Section title="2. The personal data we collect">
          <p>We collect personal data in the following ways:</p>
          <ul className="space-y-2 list-disc pl-5 mt-3">
            <li>
              <strong>Enquiry, quote and specification forms</strong> — your
              name, company, email, phone number and the message, machine or
              configuration you submit when you ask for a quote, contact us or
              request a machine&apos;s specifications.
            </li>
            <li>
              <strong>Internship applications</strong> — your name, contact
              details, university, field, availability and any CV or portfolio
              link you choose to share.
            </li>
            <li>
              <strong>Machine Finder and chat assistant</strong> — the
              questions you type, so the assistant can answer them. The chat
              assistant keeps a random conversation identifier in your browser
              so a conversation can continue from page to page.
            </li>
            <li>
              <strong>WhatsApp</strong> — if you message us through one of the
              WhatsApp links on the site, we receive your phone number, your
              WhatsApp name and your message.
            </li>
            <li>
              <strong>Technical data</strong> — standard server logs (for
              example IP address, browser type and pages requested) generated
              automatically so we can keep the site secure and working and
              limit abuse of our forms and assistant.
            </li>
            <li>
              <strong>Analytics</strong> — Cloudflare Web Analytics gives us
              aggregate statistics such as page views, referring sites,
              country, browser and page load times. It does not use cookies or
              advertising identifiers.
            </li>
          </ul>
          <p className="mt-3">
            We do not collect bank or payment-card details on this site — we
            don&apos;t take payment online.
          </p>
        </Section>

        <Section title="3. How and why we use it">
          <p>We use your personal data to:</p>
          <ul className="space-y-2 list-disc pl-5 mt-3">
            <li>
              respond to your enquiry and prepare quotes or machine
              specifications;
            </li>
            <li>
              arrange consultations, demonstrations, installation and
              after-sales service;
            </li>
            <li>assess internship applications;</li>
            <li>
              operate, secure, debug and improve the website and our service;
              and
            </li>
            <li>
              comply with our legal and regulatory obligations in Malaysia.
            </li>
          </ul>
          <p className="mt-3">
            We process your data on the basis of your consent (which you give
            by submitting a form or sending us a message), to take steps at
            your request before entering a contract, and for our legitimate
            business interests in running and improving Auraplex.
          </p>
        </Section>

        <Section title="4. Who handles it for us">
          <p>
            We do not sell or rent your personal data. The website and our AI
            assistant run on servers managed by our own team. We share personal
            data only with the service providers below, who process it on our
            behalf or provide a service you choose to use:
          </p>
          <ul className="space-y-2 list-disc pl-5 mt-3">
            <li>
              <strong>Cloudflare</strong> — every visit to the site passes
              through Cloudflare&apos;s network, which delivers and protects
              the site (and so sees your IP address and the pages you request)
              and provides the Web Analytics described in section 2.
            </li>
            <li>
              <strong>Resend</strong> — delivers the contents of the forms you
              submit to our sales inbox by email, and sends you an
              acknowledgement email.
            </li>
            <li>
              <strong>Google (Gmail)</strong> — our sales inbox is a Gmail
              account, so enquiries and applications you send through the site
              are stored there.
            </li>
            <li>
              <strong>YouTube (Google)</strong> — machine videos are embedded
              from youtube-nocookie.com. On product pages and the about page a
              video loads only when you press play; the home page may play a
              muted background video. When a video loads, YouTube receives your
              IP address and may store data in your browser under its own
              privacy policy.
            </li>
            <li>
              <strong>WhatsApp (Meta)</strong> — when you use a WhatsApp link,
              your message is carried by WhatsApp under its own terms and
              privacy policy.
            </li>
          </ul>
          <p className="mt-3">
            The Machine Finder and chat assistant use a language model that runs
            on our own server. Your questions are not sent to an outside AI
            company and are not used to advertise to you.
          </p>
          <p className="mt-3">
            We may also disclose data where required by law, regulation or a
            valid legal request.
          </p>
        </Section>

        <Section title="5. International transfers">
          <p>
            Cloudflare, Resend, Google and WhatsApp operate servers outside
            Malaysia, so data they handle for us may be transferred abroad.
            Where that happens, we take reasonable steps to ensure it remains
            protected to a standard consistent with the PDPA.
          </p>
        </Section>

        <Section title="6. How long we keep it">
          <p>
            Form submissions are not stored in a website database: they arrive
            as emails in our sales inbox. We keep enquiry and application data
            only for as long as needed to handle your request and for a
            reasonable period afterwards for follow-up, record-keeping and
            legal compliance, after which it is deleted. You can ask us to
            delete it sooner (see your rights below).
          </p>
        </Section>

        <Section title="7. How we protect it">
          <p>
            We apply reasonable technical and organisational safeguards —
            including access controls and encryption in transit — to protect
            your data against loss, misuse and unauthorised access. No method
            of transmission or storage is completely secure, but we work to
            keep your data safe and to address any incident promptly.
          </p>
        </Section>

        <Section title="8. Cookies and browser storage">
          <p>
            This site sets one cookie of its own, which remembers the language
            you chose. It also keeps two small items in your browser&apos;s
            local storage: whether you turned the site&apos;s sound on, and the
            chat assistant&apos;s conversation identifier. Cloudflare may set a
            cookie it needs to protect the site from automated traffic, and
            YouTube may store data when a video loads (see section 4). We do
            not use advertising or cross-site tracking cookies. You can clear
            or block cookies and local storage in your browser settings.
          </p>
        </Section>

        <Section title="9. Your rights under the PDPA">
          <p>Subject to the PDPA, you have the right to:</p>
          <ul className="space-y-2 list-disc pl-5 mt-3">
            <li>ask what personal data we hold about you and request a copy;</li>
            <li>ask us to correct data that is inaccurate or incomplete;</li>
            <li>withdraw your consent or ask us to delete your data;</li>
            <li>limit how we process your data; and</li>
            <li>raise a concern about how we handle your data.</li>
          </ul>
          <p className="mt-3">
            To exercise any of these, email{' '}
            <MailLink to={business.email} />. We aim to respond within 21
            days.
          </p>
        </Section>

        <Section title="10. Children">
          <p>
            This site is intended for businesses and adult professionals. We do
            not knowingly collect personal data from children. If you believe a
            child has provided us data, contact us and we will delete it.
          </p>
        </Section>

        <Section title="11. Changes to this policy">
          <p>
            We may update this policy from time to time. The current version,
            with its &ldquo;last updated&rdquo; date, will always be available
            on this page. Material changes will be highlighted here.
          </p>
        </Section>

        <Section title="12. Contact us">
          <p>
            Questions about this policy or your data? Email{' '}
            <MailLink to={business.email} /> or call our hotline at{' '}
            <strong>{business.salesHotline || business.phone}</strong>. You may also write to us at the
            address in section 1.
          </p>
        </Section>
      </Reveal>

      <Reveal variant="up" delay={300}>
        <div className="mt-16 flex flex-wrap gap-4">
          <Button asChild>
            <Link href={`/${locale}/contact`}>Contact us</Link>
          </Button>
          <Button asChild variant="ghost">
            <Link href={`/${locale}/terms`}>Terms of use →</Link>
          </Button>
        </div>
      </Reveal>
    </article>
  );
}

function MailLink({ to }: { to: string }) {
  return (
    <a
      href={`mailto:${to}`}
      className="text-[color:var(--color-signal)] underline underline-offset-4 decoration-1 hover:text-[color:var(--color-signal-bright)]"
    >
      {to}
    </a>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="font-display text-2xl md:text-3xl tracking-[-0.01em] mb-4">
        {title}
      </h2>
      <div className="prose-editorial text-[color:var(--color-steel-soft)]">
        {children}
      </div>
    </section>
  );
}
