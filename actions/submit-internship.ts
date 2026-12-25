'use server';

import { z } from 'zod';
import { storeLead } from '@/lib/kv';
import { localizeFormErrors, phoneField, readForm, sendFailure } from '@/lib/form-errors';
import { sendAck, sendMail, LEADS_INBOX } from '@/lib/mail';
import InternshipAck from '@/emails/internship-ack';
import NewLeadInternal from '@/emails/new-lead-internal';
import { MAIL_STRINGS } from '@/emails/strings';

// Internship application schema — captures everything the recruiting
// team needs to prioritise a CV review without a follow-up email.
const FIELDS = [
  'mechanical',
  'electrical',
  'controls',
  'software',
  'industrial-design',
  'service',
  'other',
] as const;

const InternshipSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  phone: phoneField.optional(),
  university: z.string().min(2).max(200),
  field: z.enum(FIELDS),
  semester: z.string().min(1).max(50),
  startDate: z.string().min(1).max(40), // freeform — "January 2027", "ASAP", etc.
  durationMonths: z.coerce.number().int().min(1).max(24).optional(),
  cvUrl: z.string().url().optional(),
  portfolioUrl: z.string().url().optional(),
  motivation: z.string().min(20).max(2000),
  locale: z.enum(['en', 'ms', 'zh']).default('en'),
});

export type ActionState = {
  ok: boolean;
  error?: string;
  /** Ready-written WhatsApp message, set when the application could not be sent. */
  whatsapp?: string;
  fieldErrors?: Record<string, string[]>;
};

export async function submitInternship(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const raw = readForm(formData);
  const parsed = InternshipSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      ...(await localizeFormErrors(
        raw.locale,
        parsed.error.flatten().fieldErrors,
      )),
    };
  }

  // Persist best-effort — a KV outage must not block the emails.
  let leadId = 'unstored';
  try {
    const lead = await storeLead({
      kind: 'internship',
      locale: parsed.data.locale,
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
      subject: `[INTERN] ${parsed.data.name} · ${parsed.data.university} · ${parsed.data.field}`,
      react: NewLeadInternal({
        kind: 'internship',
        data: parsed.data,
        leadId,
      }),
    });
  } catch {
    return sendFailure(parsed.data.locale, { message: parsed.data.motivation });
  }

  await sendAck(parsed.data.email, {
    subject: MAIL_STRINGS[parsed.data.locale].internship.subject,
    react: InternshipAck({ name: parsed.data.name, locale: parsed.data.locale }),
  });
  return { ok: true };
}
