/**
 * The four lead forms, from posted FormData to the emails that leave.
 * Run: npx tsx --test tests/lead-actions.test.ts
 *
 * Nothing is sent: Resend's HTTP call is answered here. next-intl/server and
 * next/cache need a running Next server, so they are replaced; the message files
 * are the real ones, and a missing key fails the test.
 */
import assert from 'node:assert/strict';
import Module from 'node:module';
import test, { beforeEach, mock } from 'node:test';
import { createTranslator } from 'next-intl';
import en from '../messages/en.json';
import ms from '../messages/ms.json';
import zh from '../messages/zh.json';

const LOCALES = ['en', 'ms', 'zh'] as const;
type Locale = (typeof LOCALES)[number];
const messages: Record<Locale, any> = { en, ms, zh };

const stubs: Record<string, unknown> = {
  'next-intl/server': {
    getTranslations: async ({ locale, namespace }: { locale: Locale; namespace: string }) =>
      createTranslator({
        locale,
        namespace,
        messages: messages[locale],
        onError: (error) => {
          throw error;
        },
      }),
  },
  'next/cache': { cacheLife() {}, cacheTag() {} },
};
const loader = Module as any;
const load = loader._load;
loader._load = (id: string, ...rest: unknown[]) => stubs[id] ?? load(id, ...rest);

process.env.RESEND_API_KEY = 'test';
delete process.env.CMS_URL;

type Mail = { to: string[]; subject: string; html: string; reply_to?: string };
let sent: Mail[] = [];
/** Which of the emails of one submit fail: 1 = to the team, 2 = to the visitor. */
let failing: number[] = [];
let attempts = 0;

mock.method(globalThis, 'fetch', async (_url: unknown, init: { body: string }) => {
  attempts += 1;
  if (failing.includes(attempts)) {
    return Response.json({ name: 'application_error', message: 'down', statusCode: 500 }, { status: 500 });
  }
  sent.push(JSON.parse(init.body));
  return Response.json({ id: 'mail' });
});
mock.method(console, 'error', () => {});

beforeEach(() => {
  sent = [];
  failing = [];
  attempts = 0;
});

type Result = {
  ok: boolean;
  error?: string;
  whatsapp?: string;
  fieldErrors?: Record<string, string[]>;
};
type Action = (prev: { ok: boolean }, data: FormData) => Promise<Result>;
const actions = async (): Promise<Record<'contact' | 'quote' | 'internship' | 'specs', Action>> => ({
  contact: (await import('../actions/submit-contact')).submitContact,
  quote: (await import('../actions/submit-quote')).submitQuote,
  internship: (await import('../actions/submit-internship')).submitInternship,
  specs: (await import('../actions/request-spec-sheet')).requestSpecSheet,
});

/** What each browser form posts with every optional field left blank. */
const MINIMAL = {
  contact: {
    intent: 'quote',
    name: 'Aisyah',
    company: '',
    email: 'aisyah@example.com',
    phone: '',
    message: 'We need to label 500 ml bottles.',
  },
  quote: {
    productSlug: 'flexy-applicator',
    name: 'Aisyah',
    company: 'Kilang Sos',
    email: 'aisyah@example.com',
    phone: '012-345 6789',
    message: '',
  },
  internship: {
    field: 'mechanical',
    name: 'Aisyah',
    email: 'aisyah@example.com',
    phone: '',
    university: 'UPM',
    semester: 'Year 3',
    startDate: 'January 2027',
    durationMonths: '',
    cvUrl: '',
    portfolioUrl: '',
    motivation: 'I want to work on labelling machines.',
  },
  specs: {
    productSlug: 'flexy-applicator',
    name: 'Aisyah',
    company: 'Kilang Sos',
    email: 'aisyah@example.com',
    phone: '012-345 6789',
  },
};
type Form = keyof typeof MINIMAL;
const FORMS = Object.keys(MINIMAL) as Form[];

async function submit(form: Form, locale: Locale, changes: Record<string, string> = {}) {
  sent = [];
  attempts = 0;
  const data = new FormData();
  for (const [key, value] of Object.entries({ locale, ...MINIMAL[form], ...changes })) data.append(key, value);
  return (await actions())[form]({ ok: false }, data);
}

const text = (mail: Mail) =>
  mail.html
    .replace(/<!--.*?-->/gs, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');

test('every form sends with all optional fields blank, in all three languages', async () => {
  for (const form of FORMS) {
    for (const locale of LOCALES) {
      assert.deepEqual(
        { ...(await submit(form, locale)), leadId: undefined },
        { ok: true, leadId: undefined },
        `${form} ${locale}`,
      );
      assert.equal(sent.length, 2, `${form} ${locale}`);
      assert.deepEqual(sent[0].to, ['sales.auraplex@gmail.com']);
      assert.doesNotMatch(text(sent[0]), /undefined/);
    }
  }
});

test('optional fields that are filled in reach the team', async () => {
  await submit('contact', 'en', { company: ' Kilang Sos ', phone: ' 012-345 6789 ' });
  assert.match(sent[0].subject, /Aisyah · Kilang Sos$/);
  assert.match(text(sent[0]), /012-345 6789/);
  const result = await submit('internship', 'en', {
    phone: '0123456789',
    durationMonths: '6',
    cvUrl: 'https://example.com/cv',
    portfolioUrl: 'https://example.com/me',
  });
  assert.equal(result.ok, true);
  assert.match(sent[0].html, /https:\/\/example\.com\/cv/);
});

test('a required field left blank, or filled with spaces, is still refused', async () => {
  for (const blank of ['', '   ']) {
    const result = await submit('contact', 'en', { name: blank, message: blank });
    assert.deepEqual(Object.keys(result.fieldErrors ?? {}).sort(), ['message', 'name']);
  }
  assert.deepEqual(Object.keys((await submit('quote', 'en', { phone: '' })).fieldErrors ?? {}), ['phone']);
  assert.equal(attempts, 0);
});

test('phone accepts how people write numbers and refuses what is not one', async () => {
  const good = [
    '0123456789',
    '+60 12-345 6789',
    '(03) 8940 7709',
    '+60.12.345.6789',
    '012-345 6789 / 03-8940 7709',
    '\u202a+60 12\u2011345 6789\u202c', // copied from a phone's contacts
    '（０３）８９４０７７０９', // full-width keyboard
  ];
  for (const phone of good) assert.equal((await submit('contact', 'en', { phone })).ok, true, phone);
  for (const phone of ['abcdefg', '123456', '-------', '1'.repeat(21), 'call me 0123456789']) {
    const result = await submit('contact', 'en', { phone });
    assert.deepEqual(Object.keys(result.fieldErrors ?? {}), ['phone'], phone);
  }
});

test('each wrong field gets its own message in the language of the form', async () => {
  const wrong: Record<string, string> = {
    name: 'a',
    email: 'a@b',
    phone: 'abc',
    university: 'x',
    semester: '',
    startDate: '',
    durationMonths: '99',
    cvUrl: 'my cv',
    portfolioUrl: 'my site',
    motivation: 'short',
  };
  for (const locale of LOCALES) {
    const { errors } = messages[locale].forms;
    const result = await submit('internship', locale, wrong);
    assert.equal(result.error, errors.summary);
    assert.deepEqual(Object.keys(result.fieldErrors ?? {}).sort(), Object.keys(wrong).sort());
    for (const [field, [message]] of Object.entries(result.fieldErrors ?? {})) {
      assert.notEqual(message, errors.generic, `${locale} ${field}`);
    }
    const specs = await submit('specs', locale, { company: 'x', email: 'a@b' });
    assert.deepEqual(specs.fieldErrors, { company: [errors.company], email: [errors.email] });
  }
});

test('a failed acknowledgement is not an error: the team already has the lead', async () => {
  failing = [2];
  for (const form of FORMS) {
    assert.equal((await submit(form, 'en')).ok, true, form);
    assert.equal(sent.length, 1, form);
    assert.deepEqual(sent[0].to, ['sales.auraplex@gmail.com']);
  }
});

test('when the team cannot be reached, the visitor gets the request as a WhatsApp message', async () => {
  failing = [1];
  for (const locale of LOCALES) {
    const { errors, sendFailedWhatsapp } = messages[locale].forms;
    for (const form of FORMS) {
      const result = await submit(form, locale);
      assert.equal(result.ok, false);
      assert.equal(result.error, errors.sendFailed);
      assert.ok(result.whatsapp?.startsWith(sendFailedWhatsapp.intro), `${form} ${locale}`);
      assert.equal(attempts, 1, 'no acknowledgement for a lead that was lost');
    }
    const contact = await submit('contact', locale);
    assert.ok(contact.whatsapp?.endsWith(MINIMAL.contact.message));
  }
  assert.match((await submit('specs', 'en')).whatsapp ?? '', /Flexy Applicator/);

  const long = await submit('contact', 'en', { message: '😀'.repeat(900) });
  assert.doesNotThrow(() => encodeURIComponent(long.whatsapp ?? ''));
});

test('visitors are answered in their language, and replies reach the sales inbox', async () => {
  for (const form of FORMS) {
    const subjects = new Set<string>();
    for (const locale of LOCALES) {
      await submit(form, locale);
      const ack = sent[1];
      assert.deepEqual(ack.to, ['aisyah@example.com']);
      assert.equal(ack.reply_to, 'sales.auraplex@gmail.com');
      assert.match(ack.html, new RegExp(`<html[^>]*lang="${locale}"`));
      assert.match(ack.html, /https:\/\/wa\.me\/60126675762/);
      assert.match(text(ack), /1700-82-6502/);
      assert.doesNotMatch(text(ack), /undefined|flexy-applicator/);
      if (locale === 'zh') assert.match(ack.subject, /[\u4e00-\u9fff]/);
      subjects.add(ack.subject);
    }
    assert.equal(subjects.size, 3, form);
  }
});

test('the quote email names the machine, the internship email matches the page', async () => {
  await submit('quote', 'en');
  assert.match(text(sent[1]), /Requested machine Flexy Applicator/);
  await submit('quote', 'en', { productSlug: 'not-a-machine' });
  assert.doesNotMatch(text(sent[1]), /not-a-machine/);
  await submit('internship', 'en');
  assert.match(text(sent[1]), /within 5 business days/);
});

test('nothing promises a specification file: page, dialog or email', async () => {
  const file = /\bPDF\b|attached|download|dilampirkan|muat turun|附件|下载/i;
  for (const locale of LOCALES) {
    const { detail } = messages[locale].products;
    const page = [
      detail.specSheetTrigger,
      detail.specSheetTitle,
      detail.specSheetBody,
      detail.specSheetSent,
      detail.specsFallback,
      messages[locale].forms.specSheetCta,
    ];
    for (const line of page) assert.doesNotMatch(line, file);

    await submit('specs', locale);
    assert.doesNotMatch(sent[1].subject + text(sent[1]), file);
    assert.doesNotMatch(sent[1].html, /\/products\//);
  }
});
