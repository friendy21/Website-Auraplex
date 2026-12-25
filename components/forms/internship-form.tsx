'use client';

import { useActionState, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  submitInternship,
  type ActionState,
} from '@/actions/submit-internship';
import { Button } from '@/components/primitives/button';
import { Field, FormError, FormSuccess } from '@/components/primitives/field';

const initial: ActionState = { ok: false };

type FieldKey =
  | 'mechanical'
  | 'electrical'
  | 'controls'
  | 'software'
  | 'industrial-design'
  | 'service'
  | 'other';

const FIELDS: FieldKey[] = [
  'mechanical',
  'electrical',
  'controls',
  'software',
  'industrial-design',
  'service',
  'other',
];

/**
 * Internship application form — replaces the previous mailto: link on
 * the careers page. Captures everything the recruiting team needs to
 * triage without a back-and-forth: field of study, university, current
 * semester, target start date, duration, optional CV + portfolio URLs,
 * and a free-text motivation paragraph.
 *
 * CV upload is intentionally a URL field (Drive / Dropbox / GitHub),
 * not a file input — file uploads require multipart handling on the
 * server action + binary storage. Asking for a hosted link skips that
 * cost and is industry-standard for software/eng applications.
 */
export function InternshipForm({ locale }: { locale: string }) {
  const t = useTranslations('forms.internship');
  const tCommon = useTranslations('forms');
  const [state, action, pending] = useActionState(submitInternship, initial);
  const [field, setField] = useState<FieldKey>('mechanical');

  if (state.ok) {
    return <FormSuccess>{t('thanks')}</FormSuccess>;
  }

  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="locale" value={locale} />

      {/* Field picker — same pill style as ContactForm's intent picker */}
      <fieldset className="pb-4">
        <legend className="font-mono text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-steel)] mb-3">
          {t('fieldLabel')}
        </legend>
        <input type="hidden" name="field" value={field} />
        <div className="flex flex-wrap gap-2">
          {FIELDS.map((key) => {
            const active = field === key;
            return (
              <button
                type="button"
                key={key}
                onClick={() => setField(key)}
                aria-pressed={active}
                className={`px-3 py-2 pointer-coarse:py-3 font-mono text-[11px] uppercase tracking-[0.15em] border transition-colors ${
                  active
                    ? 'border-[color:var(--color-signal)] text-[color:var(--color-signal)] bg-[color:var(--color-signal)]/10'
                    : 'border-[color:var(--color-neutral-700)] text-[color:var(--color-steel)] hover:border-[color:var(--color-signal)] hover:text-[color:var(--color-signal)]'
                }`}
              >
                {t(`fields.${key}`)}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
        <Field
          label={tCommon('name')}
          name="name"
          autoComplete="name"
          enterKeyHint="next"
          required
          error={state.fieldErrors?.name?.[0]}
        />
        <Field
          label={tCommon('email')}
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          enterKeyHint="next"
          required
          error={state.fieldErrors?.email?.[0]}
        />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
        <Field
          label={tCommon('phone')}
          name="phone"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          enterKeyHint="next"
          error={state.fieldErrors?.phone?.[0]}
        />
        <Field
          label={t('university')}
          name="university"
          enterKeyHint="next"
          required
          error={state.fieldErrors?.university?.[0]}
        />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
        <Field
          label={t('semester')}
          name="semester"
          enterKeyHint="next"
          helper={t('semesterHelper')}
          required
          error={state.fieldErrors?.semester?.[0]}
        />
        <Field
          label={t('startDate')}
          name="startDate"
          enterKeyHint="next"
          helper={t('startDateHelper')}
          required
          error={state.fieldErrors?.startDate?.[0]}
        />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
        <Field
          label={t('durationMonths')}
          name="durationMonths"
          type="number"
          inputMode="numeric"
          enterKeyHint="next"
          error={state.fieldErrors?.durationMonths?.[0]}
        />
        <Field
          label={t('cvUrl')}
          name="cvUrl"
          type="url"
          inputMode="url"
          enterKeyHint="next"
          helper={t('cvUrlHelper')}
          error={state.fieldErrors?.cvUrl?.[0]}
        />
      </div>
      <Field
        label={t('portfolioUrl')}
        name="portfolioUrl"
        type="url"
        autoComplete="url"
        inputMode="url"
        enterKeyHint="next"
        helper={t('portfolioUrlHelper')}
        error={state.fieldErrors?.portfolioUrl?.[0]}
      />
      <Field
        label={t('motivation')}
        name="motivation"
        as="textarea"
        rows={6}
        helper={t('motivationHelper')}
        required
        error={state.fieldErrors?.motivation?.[0]}
      />

      <FormError state={state} />

      <div className="pt-6">
        <Button type="submit" disabled={pending} size="lg">
          {pending ? (
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2 w-2 rounded-full bg-current animate-pulse" />
              {tCommon('sending')}
            </span>
          ) : (
            <>{t('submit')} →</>
          )}
        </Button>
      </div>
    </form>
  );
}
