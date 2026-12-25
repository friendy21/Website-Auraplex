'use server';

import { z } from 'zod';
import { storeLead } from '@/lib/kv';
import { localizeMachine } from '@/lib/catalog-i18n';
import { getMachine } from '@/lib/content/machines';
import { localizeFormErrors, phoneField, readForm, sendFailure } from '@/lib/form-errors';
import { sendAck, sendMail, LEADS_INBOX } from '@/lib/mail';
import SpecSheet from '@/emails/spec-sheet';
import NewLeadInternal from '@/emails/new-lead-internal';
import { MAIL_STRINGS } from '@/emails/strings';

const SpecSheetSchema = z.object({
  name: z.string().min(2).max(120),
  company: z.string().min(2).max(200),
  email: z.string().email(),
  phone: phoneField,
  productSlug: z.string(),
  locale: z.enum(['en', 'ms', 'zh']).default('en'),
});

export type ActionState = {
  ok: boolean;
  error?: string;
  /** Ready-written WhatsApp message, set when the request could not be sent. */
  whatsapp?: string;
  fieldErrors?: Record<string, string[]>;
};

export async function requestSpecSheet(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const raw = readForm(formData);
  const parsed = SpecSheetSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      ...(await localizeFormErrors(
        raw.locale,
        parsed.error.flatten().fieldErrors,
      )),
    };
  }

  // The same source as the product page, so a machine added in the content
  // admin can be asked about too. It falls back to the built-in catalogue.
  const { locale, productSlug } = parsed.data;
  const product = await getMachine(productSlug);
  if (!product) return sendFailure(locale);
  const productName = localizeMachine(product, locale).name;

  // Persist the lead, but don't let a KV outage block the emails — store and
  // send are independent concerns.
  let leadId = 'unstored';
  try {
    const lead = await storeLead({ kind: 'spec-sheet', locale, data: parsed.data });
    leadId = lead.id;
  } catch {
    // KV unconfigured / unreachable — non-fatal; continue to email.
  }

  try {
    // KV is a stub, so this notification is the only record of the lead.
    await sendMail({
      to: [LEADS_INBOX],
      replyTo: parsed.data.email,
      subject: `[Spec sheet] ${parsed.data.company} — ${product.name}`,
      react: NewLeadInternal({ kind: 'spec-sheet', data: parsed.data, leadId }),
    });
  } catch {
    return sendFailure(locale, { ask: 'specs', machine: productName });
  }

  await sendAck(parsed.data.email, {
    subject: MAIL_STRINGS[locale].specs.subject(productName),
    react: SpecSheet({ name: parsed.data.name, productName, locale }),
  });
  return { ok: true };
}
