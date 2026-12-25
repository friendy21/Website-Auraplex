'use client';

import { useActionState, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Dialog, DialogContent, DialogDescription, DialogTrigger, DialogTitle } from '@/components/primitives/dialog';
import { Button } from '@/components/primitives/button';
import { Field, FormError, FormSuccess } from '@/components/primitives/field';
import { requestSpecSheet, type ActionState } from '@/actions/request-spec-sheet';
import { FileText } from 'lucide-react';

const initial: ActionState = { ok: false };

/**
 * Asks for a machine's specifications. There are no spec-sheet files yet, so the
 * wording promises a follow-up from an engineer, not a download.
 */
export function SpecSheetGate({ productSlug, locale }: { productSlug: string; locale: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(requestSpecSheet, initial);
  const t = useTranslations('forms');
  const tp = useTranslations('products.detail');

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost">
          <FileText className="h-4 w-4" aria-hidden="true" /> {tp('specSheetTrigger')}
        </Button>
      </DialogTrigger>
      {/* Scrolls inside itself: with the errors showing, the form is taller than a small phone. */}
      <DialogContent className="max-h-dvh overflow-y-auto" data-lenis-prevent>
        <DialogTitle className="font-display text-3xl pr-6">{tp('specSheetTitle')}</DialogTitle>
        <DialogDescription className="text-sm text-[color:var(--color-steel-soft)] mt-2 mb-6 prose-editorial">
          {tp('specSheetBody')}
        </DialogDescription>
        {state.ok ? (
          <FormSuccess>{tp('specSheetSent')}</FormSuccess>
        ) : (
          <form action={action} className="space-y-2">
            <input type="hidden" name="productSlug" value={productSlug} />
            <input type="hidden" name="locale" value={locale} />
            <Field
              label={t('name')}
              name="name"
              autoComplete="name"
              enterKeyHint="next"
              required
              error={state.fieldErrors?.name?.[0]}
            />
            <Field
              label={t('company')}
              name="company"
              autoComplete="organization"
              enterKeyHint="next"
              required
              error={state.fieldErrors?.company?.[0]}
            />
            <Field
              label={t('email')}
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              enterKeyHint="next"
              required
              error={state.fieldErrors?.email?.[0]}
            />
            <Field
              label={t('phone')}
              name="phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              enterKeyHint="send"
              required
              error={state.fieldErrors?.phone?.[0]}
            />
            <FormError state={state} />
            <Button type="submit" disabled={pending} className="mt-4 w-full">
              {pending ? t('sending') : t('specSheetCta')} →
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
