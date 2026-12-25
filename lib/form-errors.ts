import { getTranslations } from 'next-intl/server';
import { z } from 'zod';

type ZodFieldErrors = Record<string, string[] | undefined>;

/** Fields that share another field's message under `forms.errors`. */
const SHARED_MESSAGE: Record<string, string> = { cvUrl: 'cv', portfolioUrl: 'cv' };

/** WhatsApp opens from a URL, and Chinese text grows ninefold when encoded. */
const WHATSAPP_TEXT_MAX = 800;

const formLocale = (input: unknown) =>
  input === 'ms' || input === 'zh' ? input : 'en';

/**
 * A submitted form as a plain object: text trimmed, blank fields left out.
 *
 * Browsers post an empty input as '', which zod does not treat as absent:
 * `.optional()` is skipped and `.min()` or `.url()` then rejects a field the
 * visitor was free to leave empty.
 */
export function readForm(formData: FormData): Record<string, FormDataEntryValue> {
  return Object.fromEntries(
    [...formData]
      .map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value] as const)
      .filter(([, value]) => value !== ''),
  );
}

/**
 * A phone number as people type or paste it: 7 to 20 digits with spaces, dashes,
 * dots, brackets, + or / between them. Full-width characters from a Chinese
 * keyboard become plain ones, and the invisible direction marks that come with a
 * number copied from a phone's contacts are removed, so neither is rejected.
 */
export const phoneField = z
  .string()
  .overwrite((value) => value.normalize('NFKC').replace(/\p{Cf}/gu, ''))
  .max(40)
  .regex(/^[+\d\s()./\p{Pd}]+$/u)
  .refine((value) => {
    const digits = value.replace(/\D/g, '').length;
    return digits >= 7 && digits <= 20;
  });

/**
 * Turn zod's English default field messages into localized, human-toned ones.
 *
 * The server actions run with the submitted `locale`, so validation feedback —
 * the moment of highest friction — can speak the user's language instead of
 * leaking raw zod strings ("String must contain at least 10 character(s)") in
 * English on every locale. One clear message per failed field, keyed by field
 * name under `forms.errors` (falls back to a generic message for unmapped
 * fields), plus a localized summary line.
 */
export async function localizeFormErrors(
  localeInput: unknown,
  zodFieldErrors: ZodFieldErrors,
): Promise<{ error: string; fieldErrors: Record<string, string[]> }> {
  const t = await getTranslations({ locale: formLocale(localeInput), namespace: 'forms.errors' });

  const fieldErrors: Record<string, string[]> = {};
  for (const field of Object.keys(zodFieldErrors)) {
    if (!zodFieldErrors[field]?.length) continue;
    const key = SHARED_MESSAGE[field] ?? field;
    fieldErrors[field] = [t.has(key) ? t(key) : t('generic')];
  }

  return { error: t('summary'), fieldErrors };
}

/**
 * The result when a lead could not reach the team. Nothing is stored, so the
 * form offers the same request as a ready-written WhatsApp message.
 */
export async function sendFailure(
  localeInput: unknown,
  { machine, ask, message }: { machine?: string; ask?: 'quote' | 'specs'; message?: string } = {},
): Promise<{ ok: false; error: string; whatsapp: string }> {
  const t = await getTranslations({ locale: formLocale(localeInput), namespace: 'forms' });
  const text = [
    t('sendFailedWhatsapp.intro'),
    ask && machine && t(`sendFailedWhatsapp.${ask}`, { machine }),
    message,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    ok: false,
    error: t('errors.sendFailed'),
    // Cut by character, not by UTF-16 unit: half an emoji makes
    // encodeURIComponent throw.
    whatsapp: [...text].slice(0, WHATSAPP_TEXT_MAX).join(''),
  };
}
