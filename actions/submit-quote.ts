'use server';

import { z } from 'zod';
import { storeLead } from '@/lib/kv';
import { localizeMachine } from '@/lib/catalog-i18n';
import { getMachine } from '@/lib/content/machines';
import { localizeFormErrors, phoneField, readForm, sendFailure } from '@/lib/form-errors';
import { sendAck, sendMail, LEADS_INBOX } from '@/lib/mail';
import QuoteAck from '@/emails/quote-ack';
import NewLeadInternal from '@/emails/new-lead-internal';
import { MAIL_STRINGS } from '@/emails/strings';

const QuoteSchema = z.object({
  name: z.string().min(2).max(120),
  company: z.string().min(2).max(200),
  email: z.string().email(),
  phone: phoneField,
  productSlug: z.string().optional(),
  configuration: z.record(z.string(), z.any()).optional(),
  message: z.string().max(2000).optional(),
  locale: z.enum(['en', 'ms', 'zh']).default('en'),
});

export type QuoteInput = z.infer<typeof QuoteSchema>;
export type ActionState = {
  ok: boolean;
  error?: string;
  /** Ready-written WhatsApp message, set when the lead could not be sent. */
  whatsapp?: string;
  leadId?: string;
  fieldErrors?: Record<string, string[]>;
};

export async function submitQuote(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const raw = readForm(formData);

  // The hidden `configuration` field is JSON — parse defensively so a
  // malformed value returns a clean error instead of throwing a raw 500.
  let configuration: unknown;
  if (raw.configuration) {
    try {
      configuration = JSON.parse(String(raw.configuration));
    } catch {
      return { ok: false, error: 'Invalid input' };
    }
  }

  const parsed = QuoteSchema.safeParse({ ...raw, configuration });
  if (!parsed.success) {
    return {
      ok: false,
      ...(await localizeFormErrors(
        raw.locale,
        parsed.error.flatten().fieldErrors,
      )),
    };
  }

  const { locale, productSlug } = parsed.data;
  const machine = productSlug ? await getMachine(productSlug) : null;
  const machineName = machine ? localizeMachine(machine, locale).name : undefined;

  // Persist best-effort — a KV outage must not block the emails.
  let leadId = 'unstored';
  try {
    const lead = await storeLead({
      kind: 'quote',
      locale,
      data: parsed.data,
    });
    leadId = lead.id;
  } catch {
    // continue to email
  }

  try {
    await sendMail({
      to: [LEADS_INBOX],
      replyTo: parsed.data.email,
      subject: `[Quote] ${parsed.data.company} — ${productSlug ?? 'general'}`,
      react: NewLeadInternal({ kind: 'quote', data: parsed.data, leadId }),
    });
  } catch {
    return sendFailure(locale, {
      ask: 'quote',
      machine: machineName,
      message: parsed.data.message,
    });
  }

  await sendAck(parsed.data.email, {
    subject: MAIL_STRINGS[locale].quote.subject,
    react: QuoteAck({ name: parsed.data.name, productName: machineName, locale }),
  });
  return { ok: true, leadId };
}
