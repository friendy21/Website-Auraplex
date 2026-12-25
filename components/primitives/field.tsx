'use client';

import { useEffect, useId, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { whatsappLink } from '@/lib/utils';

/** autoComplete, inputMode and enterKeyHint decide autofill and the phone keyboard. */
type Props = Pick<
  InputHTMLAttributes<HTMLInputElement>,
  'autoComplete' | 'inputMode' | 'enterKeyHint'
> & {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  as?: 'input' | 'textarea';
  rows?: number;
  defaultValue?: string;
  /** Optional helper text under the field. */
  helper?: ReactNode;
  /** Server-side validation error for this field (from zod flatten). */
  error?: string;
};

/**
 * Animated form field with floating label and signal-cerulean focus underline.
 *
 * - Label sits inside the field when empty, rises to a mono micro-label when
 *   focused or filled.
 * - Bottom border draws in from left to right on focus.
 * - Subtle scale on the wrapping label for tactile feedback.
 *
 * Used by quote / contact / spec-sheet forms.
 *
 * MOTION: this component owns the state, `styles/motion/forms.css` owns the
 * movement. `floated` and `focused` are published as data attributes on the
 * wrapper and CSS transitions transform/colour off them — no framer-motion.
 * The float is a `scale()` about the label's top-left corner rather than an
 * animated `fontSize`/`top`, so focusing a field no longer triggers layout.
 */
export function Field({
  label,
  name,
  type = 'text',
  required,
  as = 'input',
  rows = 4,
  defaultValue = '',
  helper,
  error,
  autoComplete,
  inputMode,
  enterKeyHint,
}: Props) {
  const id = useId();
  const [value, setValue] = useState(defaultValue);
  const [focused, setFocused] = useState(false);
  const floated = focused || value.length > 0;

  const errorId = error ? `${id}-error` : undefined;
  const helperId = helper ? `${id}-helper` : undefined;
  const describedBy = errorId ?? helperId;

  const sharedProps = {
    id,
    name,
    required,
    value,
    autoComplete,
    inputMode,
    enterKeyHint,
    'aria-required': required,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
    onChange: (
      e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => setValue(e.target.value),
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
    className:
      'w-full bg-transparent outline-none font-body text-[color:var(--color-paper)] placeholder-transparent caret-[color:var(--color-signal)]',
  };

  return (
    <div
      className="ap-field relative pt-6 pb-3"
      data-floated={floated ? 'true' : 'false'}
      data-focused={focused ? 'true' : 'false'}
    >
      <label
        htmlFor={id}
        className="ap-field-label absolute left-0 top-0 font-mono uppercase pointer-events-none"
      >
        {label}
        {required && (
          <span aria-hidden="true" className="text-[color:var(--color-signal)] ml-1">*</span>
        )}
      </label>

      {as === 'textarea' ? (
        <textarea
          {...sharedProps}
          rows={rows}
          placeholder=" "
          className={`${sharedProps.className} resize-none py-1 pointer-coarse:py-1.5`}
        />
      ) : (
        <input
          {...sharedProps}
          type={type}
          placeholder=" "
          // 44px to tap. The negative margin keeps the added height out of the
          // layout; the padding keeps the text level with the resting label and
          // the focus ring clear of the helper or error line below.
          className={`${sharedProps.className} min-h-11 -my-1 pt-2 pb-2.5`}
        />
      )}

      {/* Static bottom border — always visible at low opacity. Turns alert
          when the field has a validation error. */}
      <div
        className={`absolute left-0 right-0 bottom-2 h-px ${
          error
            ? 'bg-[color:var(--color-alert)]'
            : 'bg-[color:var(--color-neutral-700)]'
        }`}
      />

      {/* Active bottom border — draws in on focus (scaleX, see forms.css) */}
      <div
        className={`ap-field-underline absolute left-0 right-0 bottom-2 h-px ${
          error ? 'bg-[color:var(--color-alert)]' : 'bg-[color:var(--color-signal)]'
        }`}
      />

      {error ? (
        <p
          id={errorId}
          role="alert"
          className="ap-field-error mt-2 font-mono text-[11px] uppercase tracking-widest text-[color:var(--color-alert)]"
        >
          {error}
        </p>
      ) : (
        helper && (
          <p
            id={helperId}
            className="mt-2 font-mono text-[11px] uppercase tracking-widest text-[color:var(--color-steel)]"
          >
            {helper}
          </p>
        )
      )}
    </div>
  );
}

type FormState = { ok: boolean; error?: string; whatsapp?: string };

/** Focus an element and centre it, clear of the fixed header and the keyboard. */
function bringTo(el: HTMLElement) {
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'center' });
}

/**
 * The message under a form after a failed submit. Focus goes to the first field
 * to correct, or to this message when no field is at fault — the submit button
 * loses it while it is disabled. When our own email failed, it offers the same
 * request on WhatsApp.
 */
export function FormError({ state }: { state: FormState }) {
  const t = useTranslations('forms');
  const ref = useRef<HTMLDivElement>(null);
  const handled = useRef(state);

  useEffect(() => {
    // Every submit returns a new state object. Next keeps visited pages mounted
    // and runs their effects again on return; that must not move focus.
    if (handled.current === state) return;
    handled.current = state;
    if (!state.error || !ref.current) return;
    const invalid = ref.current.closest('form')?.querySelector<HTMLElement>('[aria-invalid="true"]');
    bringTo(invalid ?? ref.current);
  }, [state]);

  if (!state.error) return null;
  return (
    <div ref={ref} tabIndex={-1} className="ap-form-error pt-2 font-mono text-sm outline-none!">
      <p role="alert" className="text-[color:var(--color-alert)]">
        {state.error}
      </p>
      {state.whatsapp && (
        <a
          href={whatsappLink(state.whatsapp)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center text-[color:var(--color-signal)] underline underline-offset-4"
        >
          {t('sendFailedWhatsapp.link')} →
        </a>
      )}
    </div>
  );
}

/** Replaces a form once it is sent, and takes the focus the form had. */
export function FormSuccess({ children }: { children: ReactNode }) {
  const t = useTranslations('forms');
  const ref = useRef<HTMLDivElement>(null);
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current || !ref.current) return;
    handled.current = true;
    bringTo(ref.current);
  }, []);

  return (
    <div
      ref={ref}
      role="status"
      tabIndex={-1}
      className="ap-form-success p-12 border border-[color:var(--color-signal)] bg-[color:var(--color-signal)]/5 outline-none!"
    >
      <div className="font-mono text-xs uppercase tracking-widest text-[color:var(--color-signal)] mb-3 flex items-center gap-2">
        <span className="h-1.5 w-1.5 bg-[color:var(--color-signal)] animate-pulse" />
        {t('received')}
      </div>
      <p className="font-display text-2xl">{children}</p>
    </div>
  );
}
